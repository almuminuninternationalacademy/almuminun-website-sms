-- DESTRUCTIVE: NO
-- Migration 024: Student Status Workflow (`active` | `withdrawn` | `transferred` | `graduated`)
-- Additive & idempotent migration. Safe on populated production tables.
--
-- Summary:
--   1. Adds `status` (default 'active'), `status_changed_at`, `status_changed_by`,
--      and `status_reason` to `public.students`. Existing rows stay 'active'.
--   2. Creates `public.active_students` view (`security_invoker = true`) for shared
--      active-student queries across rosters, attendance, scoresheets, and counts.
--   3. Creates permanent `public.student_status_history` table (no DELETE allowed).
--   4. Adds DB-level enforcement triggers:
--        - `trg_enforce_student_status_change`: only Director / Administration Officer
--          may change `students.status` (and never nulls/changes `class_id`).
--        - `trg_log_student_status_change`: automatically logs every status transition
--          into `public.student_status_history` so it can never be skipped.
--   5. Adds `change_student_status` and `bulk_graduate_students` RPCs.

-- ============================================================================
-- 1. Columns & Constraints on public.students
-- ============================================================================
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS status_changed_at timestamptz,
  ADD COLUMN IF NOT EXISTS status_changed_by uuid REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS status_reason text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'students_status_check'
      AND conrelid = 'public.students'::regclass
  ) THEN
    ALTER TABLE public.students
      ADD CONSTRAINT students_status_check
      CHECK (status IN ('active', 'withdrawn', 'transferred', 'graduated'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'students_status_reason_length_check'
      AND conrelid = 'public.students'::regclass
  ) THEN
    ALTER TABLE public.students
      ADD CONSTRAINT students_status_reason_length_check
      CHECK (status_reason IS NULL OR char_length(status_reason) <= 300);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_students_status
  ON public.students (status);

CREATE INDEX IF NOT EXISTS idx_students_class_status
  ON public.students (class_id, status);

-- ============================================================================
-- 2. Shared Active Students View (RLS-respecting via security_invoker)
-- ============================================================================
CREATE OR REPLACE VIEW public.active_students
  WITH (security_invoker = true)
AS
  SELECT *
  FROM public.students
  WHERE status = 'active';

GRANT SELECT ON public.active_students TO authenticated;

-- ============================================================================
-- 3. Permanent Table: public.student_status_history (No DELETE)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.student_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id),
  old_status text NOT NULL CHECK (old_status IN ('active', 'withdrawn', 'transferred', 'graduated')),
  new_status text NOT NULL CHECK (new_status IN ('active', 'withdrawn', 'transferred', 'graduated')),
  reason text NOT NULL CHECK (char_length(btrim(reason)) >= 3 AND char_length(reason) <= 300),
  changed_by uuid REFERENCES public.profiles(id),
  changed_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.student_status_history IS
  'Permanent audit log of every student status transition. Inserted automatically via trigger; rows can never be deleted.';

CREATE INDEX IF NOT EXISTS idx_student_status_history_student_changed
  ON public.student_status_history (student_id, changed_at DESC);

REVOKE DELETE ON public.student_status_history FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.prevent_student_status_history_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Records in public.student_status_history are permanent and cannot be deleted.';
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_prevent_student_status_history_delete'
      AND tgrelid = 'public.student_status_history'::regclass
  ) THEN
    CREATE TRIGGER trg_prevent_student_status_history_delete
      BEFORE DELETE ON public.student_status_history
      FOR EACH ROW
      EXECUTE FUNCTION public.prevent_student_status_history_delete();
  END IF;
END $$;

ALTER TABLE public.student_status_history ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'student_status_history'
      AND policyname = 'student_status_history_select_admin'
  ) THEN
    CREATE POLICY student_status_history_select_admin
      ON public.student_status_history
      FOR SELECT
      USING (
        public.is_admin()
        AND EXISTS (
          SELECT 1
          FROM public.students s
          LEFT JOIN public.classes c ON c.id = s.class_id
          WHERE s.id = student_status_history.student_id
            AND (
              (c.id IS NOT NULL AND public.admin_can_access_section(c.academic_section))
              OR (
                c.id IS NULL
                AND EXISTS (
                  SELECT 1 FROM public.profiles p
                  WHERE p.id = auth.uid()
                    AND p.role = 'admin'
                    AND p.section_scope IS NULL
                )
              )
            )
        )
      );
  END IF;
END $$;

-- ============================================================================
-- 4. Authorization Helper & Triggers on public.students
-- ============================================================================
CREATE OR REPLACE FUNCTION public.can_manage_student_status()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'admin'
      AND lower(btrim(coalesce(p.job_title, ''))) IN ('director', 'administration officer')
  );
$$;

REVOKE ALL ON FUNCTION public.can_manage_student_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_manage_student_status() TO authenticated;

-- Enforce that only Director / Administration Officer can mutate students.status,
-- that a non-empty reason is provided, and that class_id is never altered during
-- a status transition.
CREATE OR REPLACE FUNCTION public.enforce_student_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    IF auth.uid() IS NOT NULL AND NOT public.can_manage_student_status() THEN
      RAISE EXCEPTION 'Forbidden: only the Director or Administration Officer can change student status.';
    END IF;

    IF NEW.class_id IS DISTINCT FROM OLD.class_id THEN
      RAISE EXCEPTION 'class_id cannot be changed or cleared during a student status change.';
    END IF;

    IF NEW.status_reason IS NULL OR char_length(btrim(NEW.status_reason)) < 3 THEN
      RAISE EXCEPTION 'A reason (at least 3 characters) is required when changing student status.';
    END IF;

    NEW.status_changed_at := coalesce(NEW.status_changed_at, now());
    NEW.status_changed_by := coalesce(NEW.status_changed_by, auth.uid());
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_enforce_student_status_change'
      AND tgrelid = 'public.students'::regclass
  ) THEN
    CREATE TRIGGER trg_enforce_student_status_change
      BEFORE UPDATE OF status ON public.students
      FOR EACH ROW
      EXECUTE FUNCTION public.enforce_student_status_change();
  END IF;
END $$;

-- Automatically append an immutable audit row whenever students.status changes.
CREATE OR REPLACE FUNCTION public.log_student_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.student_status_history (
      student_id,
      old_status,
      new_status,
      reason,
      changed_by,
      changed_at
    ) VALUES (
      NEW.id,
      OLD.status,
      NEW.status,
      btrim(NEW.status_reason),
      coalesce(NEW.status_changed_by, auth.uid()),
      coalesce(NEW.status_changed_at, now())
    );
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_log_student_status_change'
      AND tgrelid = 'public.students'::regclass
  ) THEN
    CREATE TRIGGER trg_log_student_status_change
      AFTER UPDATE OF status ON public.students
      FOR EACH ROW
      EXECUTE FUNCTION public.log_student_status_change();
  END IF;
END $$;

-- ============================================================================
-- 5. Server RPCs: change_student_status & bulk_graduate_students
-- ============================================================================
CREATE OR REPLACE FUNCTION public.change_student_status(
  p_student_id uuid,
  p_new_status text,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_status text;
  v_trimmed_reason text := btrim(coalesce(p_reason, ''));
BEGIN
  IF NOT public.can_manage_student_status() THEN
    RAISE EXCEPTION 'Forbidden: only the Director or Administration Officer can change student status.';
  END IF;

  IF p_new_status NOT IN ('active', 'withdrawn', 'transferred', 'graduated') THEN
    RAISE EXCEPTION 'Invalid student status: %', p_new_status;
  END IF;

  IF char_length(v_trimmed_reason) < 3 OR char_length(v_trimmed_reason) > 300 THEN
    RAISE EXCEPTION 'Reason must be between 3 and 300 characters.';
  END IF;

  SELECT status INTO v_old_status
  FROM public.students
  WHERE id = p_student_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student not found.';
  END IF;

  IF v_old_status = p_new_status THEN
    RAISE EXCEPTION 'Student already has status "%".', p_new_status;
  END IF;

  UPDATE public.students
  SET
    status = p_new_status,
    status_changed_at = now(),
    status_changed_by = auth.uid(),
    status_reason = v_trimmed_reason
  WHERE id = p_student_id;

  RETURN jsonb_build_object(
    'student_id', p_student_id,
    'old_status', v_old_status,
    'new_status', p_new_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.change_student_status(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.change_student_status(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.bulk_graduate_students(
  p_student_ids uuid[],
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trimmed_reason text := btrim(coalesce(p_reason, ''));
  v_graduated_count int := 0;
  v_skipped_count int := 0;
  v_sid uuid;
  v_cur_status text;
BEGIN
  IF NOT public.can_manage_student_status() THEN
    RAISE EXCEPTION 'Forbidden: only the Director or Administration Officer can graduate students.';
  END IF;

  IF char_length(v_trimmed_reason) < 3 OR char_length(v_trimmed_reason) > 300 THEN
    RAISE EXCEPTION 'Reason must be between 3 and 300 characters.';
  END IF;

  FOREACH v_sid IN ARRAY p_student_ids LOOP
    SELECT status INTO v_cur_status
    FROM public.students
    WHERE id = v_sid
    FOR UPDATE;

    IF NOT FOUND OR v_cur_status <> 'active' THEN
      v_skipped_count := v_skipped_count + 1;
      CONTINUE;
    END IF;

    UPDATE public.students
    SET
      status = 'graduated',
      status_changed_at = now(),
      status_changed_by = auth.uid(),
      status_reason = v_trimmed_reason
    WHERE id = v_sid;

    v_graduated_count := v_graduated_count + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'graduated_count', v_graduated_count,
    'skipped_count', v_skipped_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.bulk_graduate_students(uuid[], text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bulk_graduate_students(uuid[], text) TO authenticated;
