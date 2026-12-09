-- DESTRUCTIVE: NO
-- Migration 022: Result Access Restrictions (Fee-Related / Per Student Per Term)
-- Additive & idempotent migration. Safe on populated production tables.
--
-- Summary:
--   1. Creates public.result_restrictions with permanent audit history (no DELETE).
--   2. Enforces at most one 'active' restriction per (student_id, term_id).
--   3. Adds SECURITY DEFINER helpers:
--        - public.is_result_restricted(p_student_id, p_term_id)
--        - public.can_manage_result_restrictions()  (Director & Administration Officer only)
--        - public.get_parent_student_restrictions(p_student_id)  (column-safe parent read)
--   4. Adds RLS policies on result_restrictions (admins read scoped by section;
--      Director & Administration Officer insert/lift; teachers blocked; parents read
--      only reason + restricted_at via get_parent_student_restrictions).
--   5. Adds AS RESTRICTIVE SELECT policies on subject_scores and class_term_remarks
--      blocking restricted parents at the DB layer without dropping existing policies.

-- ============================================================================
-- 1. Table: public.result_restrictions
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.result_restrictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id),
  term_id uuid NOT NULL REFERENCES public.terms(id),
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  source text NOT NULL DEFAULT 'manual',
  restricted_by uuid REFERENCES public.profiles(id),
  restricted_at timestamptz NOT NULL DEFAULT now(),
  lifted_by uuid REFERENCES public.profiles(id),
  lifted_at timestamptz,
  lift_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT result_restrictions_reason_length_check
    CHECK (char_length(btrim(reason)) >= 5 AND char_length(reason) <= 300),
  CONSTRAINT result_restrictions_status_check
    CHECK (status IN ('active', 'lifted')),
  CONSTRAINT result_restrictions_source_check
    CHECK (source IN ('manual', 'payment_automation')),
  CONSTRAINT result_restrictions_lift_note_length_check
    CHECK (lift_note IS NULL OR char_length(lift_note) <= 300),
  CONSTRAINT result_restrictions_lift_state_check
    CHECK (
      (status = 'active' AND lifted_at IS NULL)
      OR (status = 'lifted' AND lifted_at IS NOT NULL)
    )
);

COMMENT ON TABLE public.result_restrictions IS
  'Permanent audit log of per-student, per-term Parent Portal result access restrictions. Rows are never deleted; active restrictions are transitioned to status=''lifted''.';

-- One active restriction per (student_id, term_id)
CREATE UNIQUE INDEX IF NOT EXISTS idx_result_restrictions_one_active_per_student_term
  ON public.result_restrictions (student_id, term_id)
  WHERE status = 'active';

-- Fast lookups for RLS, parent portal, and admin filter page
CREATE INDEX IF NOT EXISTS idx_result_restrictions_student_term_status
  ON public.result_restrictions (student_id, term_id, status);

CREATE INDEX IF NOT EXISTS idx_result_restrictions_term_status_restricted_at
  ON public.result_restrictions (term_id, status, restricted_at DESC);

-- ============================================================================
-- 2. Permanent-Record Guards (No DELETE for anyone)
-- ============================================================================
REVOKE DELETE ON public.result_restrictions FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.prevent_result_restrictions_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Records in public.result_restrictions are permanent and cannot be deleted. Lift the restriction instead.';
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'trg_prevent_result_restrictions_delete'
      AND tgrelid = 'public.result_restrictions'::regclass
  ) THEN
    CREATE TRIGGER trg_prevent_result_restrictions_delete
      BEFORE DELETE ON public.result_restrictions
      FOR EACH ROW
      EXECUTE FUNCTION public.prevent_result_restrictions_delete();
  END IF;
END $$;

-- ============================================================================
-- 3. SECURITY DEFINER Helper Functions
-- ============================================================================

-- Check if a student's results are currently restricted for a specific term.
CREATE OR REPLACE FUNCTION public.is_result_restricted(
  p_student_id uuid,
  p_term_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.result_restrictions rr
    WHERE rr.student_id = p_student_id
      AND rr.term_id = p_term_id
      AND rr.status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION public.is_result_restricted(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_result_restricted(uuid, uuid) TO authenticated;

-- Write-authorization helper: Director and Administration Officer only.
CREATE OR REPLACE FUNCTION public.can_manage_result_restrictions()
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

REVOKE ALL ON FUNCTION public.can_manage_result_restrictions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_manage_result_restrictions() TO authenticated;

-- Column-safe parent read helper: returns ONLY active restriction reason & timestamp
-- for students linked to auth.uid() via parent_students. Never exposes restricted_by,
-- lifted_by, lifted_at, lift_note, or other parents' students.
CREATE OR REPLACE FUNCTION public.get_parent_student_restrictions(
  p_student_id uuid
)
RETURNS TABLE (
  id uuid,
  student_id uuid,
  term_id uuid,
  reason text,
  restricted_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    rr.id,
    rr.student_id,
    rr.term_id,
    rr.reason,
    rr.restricted_at
  FROM public.result_restrictions rr
  WHERE rr.student_id = p_student_id
    AND rr.status = 'active'
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1
        FROM public.parent_students ps
        WHERE ps.student_id = rr.student_id
          AND ps.parent_id = auth.uid()
      )
    );
$$;

REVOKE ALL ON FUNCTION public.get_parent_student_restrictions(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_parent_student_restrictions(uuid) TO authenticated;

-- ============================================================================
-- 4. RLS Policies on public.result_restrictions
-- ============================================================================
ALTER TABLE public.result_restrictions ENABLE ROW LEVEL SECURITY;

-- Admins can read restrictions scoped to their section (Director, Administration
-- Officer, Principal with NULL scope see all; Head Mistress / Head of Primary sees
-- primary only; teachers and parents cannot query this table directly).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'result_restrictions'
      AND policyname = 'result_restrictions_select_admin'
  ) THEN
    CREATE POLICY result_restrictions_select_admin
      ON public.result_restrictions
      FOR SELECT
      USING (
        public.is_admin()
        AND EXISTS (
          SELECT 1
          FROM public.students s
          LEFT JOIN public.classes c ON c.id = s.class_id
          WHERE s.id = result_restrictions.student_id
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

-- Only Director and Administration Officer can insert new active restrictions.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'result_restrictions'
      AND policyname = 'result_restrictions_insert_authorized'
  ) THEN
    CREATE POLICY result_restrictions_insert_authorized
      ON public.result_restrictions
      FOR INSERT
      WITH CHECK (
        public.can_manage_result_restrictions()
        AND status = 'active'
        AND lifted_at IS NULL
        AND lifted_by IS NULL
      );
  END IF;
END $$;

-- Only Director and Administration Officer can lift an active restriction.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'result_restrictions'
      AND policyname = 'result_restrictions_update_lift_authorized'
  ) THEN
    CREATE POLICY result_restrictions_update_lift_authorized
      ON public.result_restrictions
      FOR UPDATE
      USING (
        public.can_manage_result_restrictions()
        AND status = 'active'
      )
      WITH CHECK (
        public.can_manage_result_restrictions()
        AND status = 'lifted'
        AND lifted_at IS NOT NULL
      );
  END IF;
END $$;

-- ============================================================================
-- 5. Additive RESTRICTIVE RLS Policies on Result-Derived Tables
--    Blocks restricted parents from reading subject_scores or class_term_remarks
--    for a restricted (student_id, term_id), while keeping admin and assigned
--    teacher access completely unchanged. Zero DROP POLICY statements.
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'subject_scores'
      AND policyname = 'scores_restrict_parent_result_access'
  ) THEN
    CREATE POLICY scores_restrict_parent_result_access
      ON public.subject_scores
      AS RESTRICTIVE
      FOR SELECT
      USING (
        public.is_admin()
        OR EXISTS (
          SELECT 1
          FROM public.teacher_subject_assignments tsa
          JOIN public.students s ON s.class_id = tsa.class_id
          WHERE tsa.teacher_id = auth.uid()
            AND tsa.term_id = subject_scores.term_id
            AND tsa.section_subject_id = subject_scores.section_subject_id
            AND s.id = subject_scores.student_id
        )
        OR EXISTS (
          SELECT 1
          FROM public.class_teachers ct
          JOIN public.students s ON s.class_id = ct.class_id
          WHERE ct.teacher_id = auth.uid()
            AND ct.term_id = subject_scores.term_id
            AND s.id = subject_scores.student_id
        )
        OR NOT public.is_result_restricted(student_id, term_id)
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'class_term_remarks'
      AND policyname = 'remarks_restrict_parent_result_access'
  ) THEN
    CREATE POLICY remarks_restrict_parent_result_access
      ON public.class_term_remarks
      AS RESTRICTIVE
      FOR SELECT
      USING (
        public.is_admin()
        OR EXISTS (
          SELECT 1
          FROM public.class_teachers ct
          WHERE ct.teacher_id = auth.uid()
            AND ct.class_id = class_term_remarks.class_id
            AND ct.term_id = class_term_remarks.term_id
        )
        OR NOT public.is_result_restricted(student_id, term_id)
      );
  END IF;
END $$;
