-- Migration 007: Teacher Workflows, Score Submissions, Remarks, and Attendance
-- Implements score submission locking, automatic status advance to 'scores_complete',
-- reopen capability, and hardened RLS policies for teachers and administrators.

-- ============================================================
-- 1. Alter teacher_subject_assignments table
-- ============================================================

ALTER TABLE public.teacher_subject_assignments
  ADD COLUMN IF NOT EXISTS is_submitted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS submitted_by uuid REFERENCES public.profiles(id);

COMMENT ON COLUMN public.teacher_subject_assignments.is_submitted IS
  'True when the subject teacher has submitted final scores for this assignment.';

-- ============================================================
-- 2. Function submit_subject_scores(p_assignment_id uuid)
-- ============================================================

CREATE OR REPLACE FUNCTION public.submit_subject_scores(
  p_assignment_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_teacher_id uuid;
  v_section_subject_id uuid;
  v_class_id uuid;
  v_term_id uuid;
  v_is_submitted boolean;
  v_term_status public.term_status;
  v_missing_students text;
  v_enrolled_count int;
BEGIN
  -- Look up assignment
  SELECT teacher_id, section_subject_id, class_id, term_id, is_submitted
  INTO v_teacher_id, v_section_subject_id, v_class_id, v_term_id, v_is_submitted
  FROM public.teacher_subject_assignments
  WHERE id = p_assignment_id;

  IF v_teacher_id IS NULL THEN
    RAISE EXCEPTION 'Teacher subject assignment not found.';
  END IF;

  -- Caller must be the assigned teacher or an admin
  IF auth.uid() <> v_teacher_id AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: only the assigned subject teacher or an administrator can submit scores.';
  END IF;

  -- Prevent duplicate submissions
  IF v_is_submitted THEN
    RAISE EXCEPTION 'Scores for this assignment have already been submitted.';
  END IF;

  -- Cannot submit if term is already published
  SELECT status INTO v_term_status
  FROM public.class_term_status
  WHERE class_id = v_class_id AND term_id = v_term_id;

  IF v_term_status = 'published' THEN
    RAISE EXCEPTION 'Cannot submit scores: this class term is already published.';
  END IF;

  -- Verify every actively enrolled student has complete scores (ca1, ca2, exam non-null)
  SELECT count(*) INTO v_enrolled_count
  FROM public.student_subject_enrollments
  WHERE section_subject_id = v_section_subject_id
    AND class_id = v_class_id
    AND term_id = v_term_id
    AND is_active = true;

  -- Collect students with missing scores
  SELECT string_agg(s.full_name || ' (' || s.admission_number || ')', ', ')
  INTO v_missing_students
  FROM public.student_subject_enrollments sse
  JOIN public.students s ON s.id = sse.student_id
  LEFT JOIN public.subject_scores sc
    ON sc.student_id = sse.student_id
   AND sc.section_subject_id = sse.section_subject_id
   AND sc.term_id = sse.term_id
  WHERE sse.section_subject_id = v_section_subject_id
    AND sse.class_id = v_class_id
    AND sse.term_id = v_term_id
    AND sse.is_active = true
    AND (sc.id IS NULL OR sc.ca1 IS NULL OR sc.ca2 IS NULL OR sc.exam IS NULL);

  IF v_missing_students IS NOT NULL THEN
    RAISE EXCEPTION 'Incomplete scores. The following students are missing complete scores (CA1, CA2, and Exam required): %', v_missing_students;
  END IF;

  -- Lock the assignment by marking it submitted
  UPDATE public.teacher_subject_assignments
  SET is_submitted = true,
      submitted_at = now(),
      submitted_by = auth.uid()
  WHERE id = p_assignment_id;

  -- Auto-advance class_term_status to 'scores_complete' if ALL assignments for this (class_id, term_id) are now submitted
  IF NOT EXISTS (
    SELECT 1 FROM public.teacher_subject_assignments
    WHERE class_id = v_class_id
      AND term_id = v_term_id
      AND is_submitted = false
  ) THEN
    INSERT INTO public.class_term_status (class_id, term_id, status)
    VALUES (v_class_id, v_term_id, 'scores_complete')
    ON CONFLICT (class_id, term_id) DO UPDATE
    SET status = 'scores_complete'
    WHERE class_term_status.status <> 'published';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_subject_scores(uuid) TO authenticated;

-- ============================================================
-- 3. Function reopen_subject_assignment(p_assignment_id uuid)
-- ============================================================

CREATE OR REPLACE FUNCTION public.reopen_subject_assignment(
  p_assignment_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_class_id uuid;
  v_term_id uuid;
  v_old_status public.term_status;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: only administrators can reopen a subject assignment.';
  END IF;

  SELECT class_id, term_id INTO v_class_id, v_term_id
  FROM public.teacher_subject_assignments
  WHERE id = p_assignment_id;

  IF v_class_id IS NULL THEN
    RAISE EXCEPTION 'Teacher subject assignment not found.';
  END IF;

  -- Reset assignment submission state
  UPDATE public.teacher_subject_assignments
  SET is_submitted = false,
      submitted_at = null,
      submitted_by = null
  WHERE id = p_assignment_id;

  -- Check existing term status
  SELECT status INTO v_old_status
  FROM public.class_term_status
  WHERE class_id = v_class_id AND term_id = v_term_id;

  IF v_old_status = 'published' THEN
    RAISE WARNING 'Assignment % reopened for a published class term (class_id: %, term_id: %). Reverting class_term_status to scores_pending.', p_assignment_id, v_class_id, v_term_id;
  END IF;

  -- Revert status to scores_pending if it was scores_complete or published
  IF v_old_status IN ('scores_complete', 'published') THEN
    UPDATE public.class_term_status
    SET status = 'scores_pending'
    WHERE class_id = v_class_id AND term_id = v_term_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.reopen_subject_assignment(uuid) TO authenticated;

-- ============================================================
-- 4. Update handle_section_subject_activated trigger function
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_section_subject_activated()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_term_id uuid;
  v_session_id uuid;
BEGIN
  -- Only trigger when offering is active
  IF NEW.is_active = false THEN
    RETURN NEW;
  END IF;

  -- Find current active session and term
  SELECT id, session_id INTO v_term_id, v_session_id FROM public.terms WHERE is_current = true LIMIT 1;
  IF v_term_id IS NULL OR v_session_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Auto-enroll existing students in this academic section for the active term
  INSERT INTO public.student_subject_enrollments (student_id, section_subject_id, class_id, term_id, is_active)
  SELECT
    s.id,
    NEW.id,
    s.class_id,
    v_term_id,
    true
  FROM public.students AS s
  JOIN public.classes AS c ON s.class_id = c.id
  WHERE c.academic_section = NEW.academic_section
    AND c.session_id = v_session_id
  ON CONFLICT (student_id, section_subject_id, term_id) DO NOTHING;

  -- Stale submissions reset: Reset is_submitted to false for all assignments in this section for the active term
  UPDATE public.teacher_subject_assignments AS tsa
  SET is_submitted = false,
      submitted_at = null,
      submitted_by = null
  FROM public.classes AS c
  WHERE tsa.class_id = c.id
    AND c.academic_section = NEW.academic_section
    AND tsa.term_id = v_term_id
    AND tsa.is_submitted = true;

  -- Interaction rule: Revert any class_term_status of 'scores_complete' to 'scores_pending'
  UPDATE public.class_term_status AS cts
  SET status = 'scores_pending'
  FROM public.classes AS c
  WHERE cts.class_id = c.id
    AND c.academic_section = NEW.academic_section
    AND cts.term_id = v_term_id
    AND cts.status = 'scores_complete';

  RETURN NEW;
END;
$$;

-- ============================================================
-- 5. RLS Policy Updates
-- ============================================================

-- A. subject_scores
DROP POLICY IF EXISTS scores_insert_subject_teacher ON public.subject_scores;
DROP POLICY IF EXISTS scores_update_subject_teacher ON public.subject_scores;
DROP POLICY IF EXISTS scores_all_admin ON public.subject_scores;

-- Admin full access respecting section_scope
CREATE POLICY scores_all_admin ON public.subject_scores
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.students AS s
      JOIN public.classes AS c ON c.id = s.class_id
      WHERE s.id = subject_scores.student_id
        AND public.admin_can_access_section(c.academic_section)
    )
  );

-- Subject Teacher INSERT: only active enrolled students, unsubmitted assignment, and class_term_status != 'published'
CREATE POLICY scores_insert_subject_teacher ON public.subject_scores
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments AS tsa
      JOIN public.students AS s ON s.id = subject_scores.student_id
      LEFT JOIN public.class_term_status AS cts
        ON cts.class_id = s.class_id AND cts.term_id = subject_scores.term_id
      WHERE tsa.teacher_id = auth.uid()
        AND tsa.section_subject_id = subject_scores.section_subject_id
        AND tsa.class_id = s.class_id
        AND tsa.term_id = subject_scores.term_id
        AND tsa.is_submitted = false
        AND coalesce(cts.status, 'scores_pending') <> 'published'
    )
    AND EXISTS (
      SELECT 1 FROM public.student_subject_enrollments AS sse
      WHERE sse.student_id = subject_scores.student_id
        AND sse.section_subject_id = subject_scores.section_subject_id
        AND sse.term_id = subject_scores.term_id
        AND sse.is_active = true
    )
  );

-- Subject Teacher UPDATE: only active enrolled students, unsubmitted assignment, and class_term_status != 'published'
CREATE POLICY scores_update_subject_teacher ON public.subject_scores
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments AS tsa
      JOIN public.students AS s ON s.id = subject_scores.student_id
      LEFT JOIN public.class_term_status AS cts
        ON cts.class_id = s.class_id AND cts.term_id = subject_scores.term_id
      WHERE tsa.teacher_id = auth.uid()
        AND tsa.section_subject_id = subject_scores.section_subject_id
        AND tsa.class_id = s.class_id
        AND tsa.term_id = subject_scores.term_id
        AND tsa.is_submitted = false
        AND coalesce(cts.status, 'scores_pending') <> 'published'
    )
    AND EXISTS (
      SELECT 1 FROM public.student_subject_enrollments AS sse
      WHERE sse.student_id = subject_scores.student_id
        AND sse.section_subject_id = subject_scores.section_subject_id
        AND sse.term_id = subject_scores.term_id
        AND sse.is_active = true
    )
  );

-- B. class_term_remarks
DROP POLICY IF EXISTS remarks_insert_form_master ON public.class_term_remarks;
DROP POLICY IF EXISTS remarks_update_form_master ON public.class_term_remarks;
DROP POLICY IF EXISTS remarks_insert_admin ON public.class_term_remarks;
DROP POLICY IF EXISTS remarks_update_admin ON public.class_term_remarks;

-- Form Master INSERT & UPDATE: only their class+term, gated by status != 'published'
CREATE POLICY remarks_insert_form_master ON public.class_term_remarks
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      LEFT JOIN public.class_term_status AS cts
        ON cts.class_id = ct.class_id AND cts.term_id = ct.term_id
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = class_term_remarks.class_id
        AND ct.term_id = class_term_remarks.term_id
        AND coalesce(cts.status, 'scores_pending') <> 'published'
    )
  );

CREATE POLICY remarks_update_form_master ON public.class_term_remarks
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      LEFT JOIN public.class_term_status AS cts
        ON cts.class_id = ct.class_id AND cts.term_id = ct.term_id
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = class_term_remarks.class_id
        AND ct.term_id = class_term_remarks.term_id
        AND coalesce(cts.status, 'scores_pending') <> 'published'
    )
  );

-- Admin INSERT & UPDATE: scoped by section, gated by status != 'published'
CREATE POLICY remarks_insert_admin ON public.class_term_remarks
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.classes AS c
      LEFT JOIN public.class_term_status AS cts
        ON cts.class_id = c.id AND cts.term_id = class_term_remarks.term_id
      WHERE c.id = class_term_remarks.class_id
        AND public.admin_can_access_section(c.academic_section)
        AND coalesce(cts.status, 'scores_pending') <> 'published'
    )
  );

CREATE POLICY remarks_update_admin ON public.class_term_remarks
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.classes AS c
      LEFT JOIN public.class_term_status AS cts
        ON cts.class_id = c.id AND cts.term_id = class_term_remarks.term_id
      WHERE c.id = class_term_remarks.class_id
        AND public.admin_can_access_section(c.academic_section)
        AND coalesce(cts.status, 'scores_pending') <> 'published'
    )
  );

-- C. student_subject_enrollments
DROP POLICY IF EXISTS enrollments_update_form_master ON public.student_subject_enrollments;
DROP POLICY IF EXISTS enrollments_insert_form_master ON public.student_subject_enrollments;

CREATE POLICY enrollments_insert_form_master ON public.student_subject_enrollments
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = student_subject_enrollments.class_id
        AND ct.term_id = student_subject_enrollments.term_id
    )
  );

CREATE POLICY enrollments_update_form_master ON public.student_subject_enrollments
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = student_subject_enrollments.class_id
        AND ct.term_id = student_subject_enrollments.term_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = student_subject_enrollments.class_id
        AND ct.term_id = student_subject_enrollments.term_id
    )
  );
