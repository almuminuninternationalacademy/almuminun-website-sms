-- DESTRUCTIVE: NO
-- Migration 027:
--   1. Fix `subject_scores` / `class_term_remarks` RLS statement timeout (57014)
--      caused by nested RLS re-entry across `students`, `teacher_subject_assignments`,
--      `class_teachers`, `parent_students`, and `class_term_status` by replacing
--      inline subqueries with `SECURITY DEFINER STABLE` helpers via `ALTER POLICY`
--      (zero DROP POLICY, identical security semantics).
--   2. Add school-wide `next_term_begins date` column to `public.terms` so
--      admins set the resumption date once in Sessions & Terms for all report
--      cards and Holiday Muroja'ah Planners school-wide.

-- ============================================================================
-- 1. SECURITY DEFINER STABLE RLS Helpers (No Nested RLS Explosion)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.admin_can_access_student(
  p_student_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.students s
    JOIN public.classes c ON c.id = s.class_id
    WHERE s.id = p_student_id
      AND public.admin_can_access_section(c.academic_section)
  );
$$;

REVOKE ALL ON FUNCTION public.admin_can_access_student(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_can_access_student(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_subject_teacher_of_score(
  p_student_id uuid,
  p_section_subject_id uuid,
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
    FROM public.students s
    JOIN public.teacher_subject_assignments tsa
      ON tsa.class_id = s.class_id
      AND tsa.section_subject_id = p_section_subject_id
      AND tsa.term_id = p_term_id
    WHERE s.id = p_student_id
      AND tsa.teacher_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_subject_teacher_of_score(uuid, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_subject_teacher_of_score(uuid, uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_form_master_of_student_term(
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
    FROM public.students s
    JOIN public.class_teachers ct
      ON ct.class_id = s.class_id
      AND ct.term_id = p_term_id
    WHERE s.id = p_student_id
      AND ct.teacher_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_form_master_of_student_term(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_form_master_of_student_term(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_parent_of_published_student_term(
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
    FROM public.parent_students ps
    JOIN public.students s ON s.id = ps.student_id
    JOIN public.class_term_status cts
      ON cts.class_id = s.class_id
      AND cts.term_id = p_term_id
    WHERE ps.student_id = p_student_id
      AND ps.parent_id = auth.uid()
      AND cts.status = 'published'
  );
$$;

REVOKE ALL ON FUNCTION public.is_parent_of_published_student_term(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_parent_of_published_student_term(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.can_bypass_result_restriction(
  p_student_id uuid,
  p_term_id uuid,
  p_section_subject_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_admin()
    OR public.is_form_master_of_student_term(p_student_id, p_term_id)
    OR (
      p_section_subject_id IS NOT NULL
      AND public.is_subject_teacher_of_score(p_student_id, p_section_subject_id, p_term_id)
    )
    OR NOT public.is_result_restricted(p_student_id, p_term_id);
$$;

REVOKE ALL ON FUNCTION public.can_bypass_result_restriction(uuid, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_bypass_result_restriction(uuid, uuid, uuid) TO authenticated;

-- ============================================================================
-- 2. In-Place ALTER POLICY on subject_scores & class_term_remarks
--    (Zero DROP POLICY; preserves exact security semantics without timeout)
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'subject_scores' AND policyname = 'scores_all_admin'
  ) THEN
    ALTER POLICY scores_all_admin ON public.subject_scores
      USING (public.admin_can_access_student(student_id));
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'subject_scores' AND policyname = 'scores_select_subject_teacher'
  ) THEN
    ALTER POLICY scores_select_subject_teacher ON public.subject_scores
      USING (public.is_subject_teacher_of_score(student_id, section_subject_id, term_id));
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'subject_scores' AND policyname = 'scores_select_form_master'
  ) THEN
    ALTER POLICY scores_select_form_master ON public.subject_scores
      USING (public.is_form_master_of_student_term(student_id, term_id));
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'subject_scores' AND policyname = 'scores_select_parent'
  ) THEN
    ALTER POLICY scores_select_parent ON public.subject_scores
      USING (public.is_parent_of_published_student_term(student_id, term_id));
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'subject_scores' AND policyname = 'scores_restrict_parent_result_access'
  ) THEN
    ALTER POLICY scores_restrict_parent_result_access ON public.subject_scores
      USING (public.can_bypass_result_restriction(student_id, term_id, section_subject_id));
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'class_term_remarks' AND policyname = 'remarks_restrict_parent_result_access'
  ) THEN
    ALTER POLICY remarks_restrict_parent_result_access ON public.class_term_remarks
      USING (public.can_bypass_result_restriction(student_id, term_id, NULL));
  END IF;
END $$;

-- ============================================================================
-- 3. School-Wide Next Term Resumption Date on public.terms
-- ============================================================================

ALTER TABLE public.terms
  ADD COLUMN IF NOT EXISTS next_term_begins date NULL;

COMMENT ON COLUMN public.terms.next_term_begins IS
  'School-wide Next Term Resumption Date (NEXT TERM BEGINS) configured in Sessions & Terms; reflected on all report cards and Holiday Muroja''ah Planners for this term.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'terms_next_term_begins_check'
      AND conrelid = 'public.terms'::regclass
  ) THEN
    ALTER TABLE public.terms
      ADD CONSTRAINT terms_next_term_begins_check
      CHECK (
        next_term_begins IS NULL
        OR (
          (starts_on IS NULL OR next_term_begins >= starts_on)
          AND (ends_on IS NULL OR next_term_begins >= ends_on)
        )
      ) NOT VALID;
  END IF;
END $$;
