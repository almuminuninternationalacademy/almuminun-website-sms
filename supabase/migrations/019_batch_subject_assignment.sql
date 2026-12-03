-- ============================================================
-- Migration 019: Atomic Multi-Subject Assignment & Overwrite Guard
-- ============================================================
-- 1. Confirms the UNIQUE(section_subject_id, class_id, term_id) constraint
--    on teacher_subject_assignments (originally created in 003).
-- 2. Adds public.batch_assign_subject_teachers(...) RPC so multi-subject
--    assignments execute in ONE atomic Postgres transaction:
--    - Enforces is_admin() and admin_can_access_section()
--    - Blocks published class-terms
--    - Rejects cross-section or inactive section_subject_ids
--    - Blocks overwriting submitted/locked assignments (reopen first)
--    - Preserves assignment row ID & draft scores on draft overwrite (UPDATE teacher_id)
-- ============================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.teacher_subject_assignments'::regclass
      AND contype = 'u'
      AND conkey = (
        SELECT array_agg(attnum ORDER BY attnum)
        FROM pg_attribute
        WHERE attrelid = 'public.teacher_subject_assignments'::regclass
          AND attname IN ('section_subject_id', 'class_id', 'term_id')
      )
  ) THEN
    ALTER TABLE public.teacher_subject_assignments
      ADD CONSTRAINT teacher_subject_assignments_section_subject_class_term_key
      UNIQUE (section_subject_id, class_id, term_id);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.batch_assign_subject_teachers(
  p_teacher_id uuid,
  p_class_id uuid,
  p_term_id uuid,
  p_section_subject_ids uuid[],
  p_mode text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_class_section public.academic_section;
  v_term_status public.term_status;
  v_teacher_role public.user_role;
  v_sub_id uuid;
  v_sub_section public.academic_section;
  v_sub_active boolean;
  v_sub_code text;
  v_existing record;
  v_assigned_count int := 0;
  v_reassigned_count int := 0;
  v_skipped_same_count int := 0;
  v_skipped_conflict_count int := 0;
  v_reassigned_from_ids uuid[] := '{}';
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: only administrators can assign subject teachers.';
  END IF;

  IF p_mode NOT IN ('overwrite', 'unassigned_only') THEN
    RAISE EXCEPTION 'Invalid assignment mode: %. Expected overwrite or unassigned_only.', p_mode;
  END IF;

  IF p_section_subject_ids IS NULL OR array_length(p_section_subject_ids, 1) IS NULL THEN
    RAISE EXCEPTION 'At least one subject must be selected.';
  END IF;

  -- Verify target staff member exists and is teacher or admin
  SELECT role INTO v_teacher_role
  FROM public.profiles
  WHERE id = p_teacher_id;

  IF v_teacher_role IS NULL OR v_teacher_role NOT IN ('teacher', 'admin') THEN
    RAISE EXCEPTION 'Target teacher profile not found or is not a staff account.';
  END IF;

  -- Verify class exists and caller has section scope access
  SELECT academic_section INTO v_class_section
  FROM public.classes
  WHERE id = p_class_id;

  IF v_class_section IS NULL THEN
    RAISE EXCEPTION 'Selected class not found.';
  END IF;

  IF NOT public.admin_can_access_section(v_class_section) THEN
    RAISE EXCEPTION 'Forbidden: this class is outside your administrative section scope.';
  END IF;

  -- Block any assignment/reassignment once class-term results are published
  SELECT status INTO v_term_status
  FROM public.class_term_status
  WHERE class_id = p_class_id
    AND term_id = p_term_id;

  IF v_term_status = 'published' THEN
    RAISE EXCEPTION 'Results published — unpublish first to assign or reassign subjects.';
  END IF;

  -- Validate every section_subject_id BEFORE mutating anything
  FOREACH v_sub_id IN ARRAY (
    SELECT array_agg(DISTINCT x) FROM unnest(p_section_subject_ids) AS x
  )
  LOOP
    SELECT academic_section, is_active, code
      INTO v_sub_section, v_sub_active, v_sub_code
    FROM public.section_subjects
    WHERE id = v_sub_id;

    IF v_sub_section IS NULL THEN
      RAISE EXCEPTION 'Section subject % not found.', v_sub_id;
    END IF;

    IF NOT v_sub_active THEN
      RAISE EXCEPTION 'Subject % is inactive and cannot be assigned.', v_sub_code;
    END IF;

    IF v_sub_section <> v_class_section THEN
      RAISE EXCEPTION 'Cross-section assignment rejected: subject % belongs to %, not %.',
        v_sub_code, v_sub_section, v_class_section;
    END IF;
  END LOOP;

  -- Execute batch atomically (all-or-nothing inside this transaction)
  FOREACH v_sub_id IN ARRAY (
    SELECT array_agg(DISTINCT x) FROM unnest(p_section_subject_ids) AS x
  )
  LOOP
    SELECT id, teacher_id, is_submitted
      INTO v_existing
    FROM public.teacher_subject_assignments
    WHERE class_id = p_class_id
      AND term_id = p_term_id
      AND section_subject_id = v_sub_id
    FOR UPDATE;

    IF NOT FOUND THEN
      INSERT INTO public.teacher_subject_assignments (
        teacher_id,
        section_subject_id,
        class_id,
        term_id
      )
      VALUES (
        p_teacher_id,
        v_sub_id,
        p_class_id,
        p_term_id
      );
      v_assigned_count := v_assigned_count + 1;

    ELSIF v_existing.teacher_id = p_teacher_id THEN
      -- Already assigned to this same teacher -> skip silently
      v_skipped_same_count := v_skipped_same_count + 1;

    ELSIF v_existing.is_submitted THEN
      -- Submitted & Locked -> BLOCKED for overwrite (reopen first)
      IF p_mode = 'overwrite' THEN
        SELECT code INTO v_sub_code FROM public.section_subjects WHERE id = v_sub_id;
        RAISE EXCEPTION 'Scores already submitted for % — cannot reassign. Ask the Section Head to reopen it first.', v_sub_code;
      ELSE
        v_skipped_conflict_count := v_skipped_conflict_count + 1;
      END IF;

    ELSE
      -- Draft / Not Started conflict with another teacher
      IF p_mode = 'overwrite' THEN
        -- UPDATE teacher_id in place to preserve assignment row ID & draft scores
        UPDATE public.teacher_subject_assignments
        SET teacher_id = p_teacher_id
        WHERE id = v_existing.id;

        v_reassigned_count := v_reassigned_count + 1;
        IF NOT (v_existing.teacher_id = ANY(v_reassigned_from_ids)) THEN
          v_reassigned_from_ids := array_append(v_reassigned_from_ids, v_existing.teacher_id);
        END IF;
      ELSE
        v_skipped_conflict_count := v_skipped_conflict_count + 1;
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'assignedCount', v_assigned_count,
    'reassignedCount', v_reassigned_count,
    'skippedSameTeacherCount', v_skipped_same_count,
    'skippedConflictCount', v_skipped_conflict_count,
    'reassignedFromIds', to_jsonb(v_reassigned_from_ids)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.batch_assign_subject_teachers(uuid, uuid, uuid, uuid[], text) TO authenticated;
