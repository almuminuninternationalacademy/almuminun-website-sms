-- ============================================================
-- Migration 020: Teacher-Assigned Subject Auto-Enrollment
-- ============================================================
-- Supersedes the 2026-10-05 "all section subjects are automatically enrolled"
-- rule. A student is now automatically enrolled in a subject for a class and
-- term ONLY when a Subject Teacher is assigned to that (class_id,
-- section_subject_id, term_id) in public.teacher_subject_assignments.
--
-- A subject without an assigned teacher for that class & term CANNOT be
-- actively enrolled for a student.
-- ============================================================

-- 1. Replace auto_enroll_student_subjects() on public.students
--    Enrolls a newly admitted or class-transferred student ONLY into subjects
--    that already have a teacher_subject_assignments row for (NEW.class_id, active_term_id).
CREATE OR REPLACE FUNCTION public.auto_enroll_student_subjects()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_term_id uuid;
BEGIN
  IF NEW.class_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Find current active term
  SELECT id INTO v_term_id FROM public.terms WHERE is_current = true LIMIT 1;
  IF v_term_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- If student moved classes mid-term, remove active-term enrollments from their
  -- old class that are NOT assigned in the new class (subject_scores untouched).
  IF TG_OP = 'UPDATE' AND OLD.class_id IS DISTINCT FROM NEW.class_id THEN
    DELETE FROM public.student_subject_enrollments AS sse
    WHERE sse.student_id = NEW.id
      AND sse.term_id = v_term_id
      AND NOT EXISTS (
        SELECT 1
        FROM public.teacher_subject_assignments AS tsa
        WHERE tsa.class_id = NEW.class_id
          AND tsa.term_id = v_term_id
          AND tsa.section_subject_id = sse.section_subject_id
      );
  END IF;

  -- Enroll student ONLY into subjects currently assigned to a teacher in NEW.class_id
  INSERT INTO public.student_subject_enrollments (
    student_id,
    section_subject_id,
    class_id,
    term_id,
    is_active
  )
  SELECT
    NEW.id,
    tsa.section_subject_id,
    NEW.class_id,
    v_term_id,
    true
  FROM public.teacher_subject_assignments AS tsa
  WHERE tsa.class_id = NEW.class_id
    AND tsa.term_id = v_term_id
  ON CONFLICT (student_id, section_subject_id, term_id) DO UPDATE SET
    class_id = EXCLUDED.class_id,
    is_active = true;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_auto_enroll_student ON public.students;
CREATE TRIGGER trigger_auto_enroll_student
  AFTER INSERT OR UPDATE OF class_id ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_enroll_student_subjects();

-- 2. Neutralize section-wide auto-enrollment on public.section_subjects
--    Activating an offering in the catalog no longer enrolls students or resets
--    submissions/status until a Subject Teacher is actually assigned to a class.
CREATE OR REPLACE FUNCTION public.handle_section_subject_activated()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN NEW;
END;
$$;

-- 3. Auto-enroll class students when a Subject Teacher is assigned (INSERT only).
--    Note: Overwriting a teacher updates teacher_id in place (UPDATE, not INSERT),
--    preserving individual Form Master drops (is_active = false) and draft scores.
CREATE OR REPLACE FUNCTION public.handle_teacher_assignment_inserted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Enroll every student currently in NEW.class_id for NEW.term_id
  INSERT INTO public.student_subject_enrollments (
    student_id,
    section_subject_id,
    class_id,
    term_id,
    is_active
  )
  SELECT
    s.id,
    NEW.section_subject_id,
    NEW.class_id,
    NEW.term_id,
    true
  FROM public.students AS s
  WHERE s.class_id = NEW.class_id
  ON CONFLICT (student_id, section_subject_id, term_id) DO UPDATE SET
    class_id = EXCLUDED.class_id,
    is_active = true;

  -- Interaction rule: if a new subject is assigned mid-term to an already
  -- scores_complete class-term, revert class_term_status to scores_pending.
  UPDATE public.class_term_status
  SET status = 'scores_pending'
  WHERE class_id = NEW.class_id
    AND term_id = NEW.term_id
    AND status = 'scores_complete';

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_auto_enroll_on_teacher_assignment ON public.teacher_subject_assignments;
CREATE TRIGGER trigger_auto_enroll_on_teacher_assignment
  AFTER INSERT ON public.teacher_subject_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_teacher_assignment_inserted();

-- 4. Clean up class enrollments when a Subject Teacher assignment is removed (DELETE).
--    subject_scores rows are intentionally preserved so marks are never lost if
--    a teacher is assigned to that class & subject later.
CREATE OR REPLACE FUNCTION public.handle_teacher_assignment_deleted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.student_subject_enrollments
  WHERE class_id = OLD.class_id
    AND section_subject_id = OLD.section_subject_id
    AND term_id = OLD.term_id;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trigger_cleanup_enrollments_on_assignment_delete ON public.teacher_subject_assignments;
CREATE TRIGGER trigger_cleanup_enrollments_on_assignment_delete
  AFTER DELETE ON public.teacher_subject_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_teacher_assignment_deleted();

-- 5. Enforce the invariant at the DB level: no row in student_subject_enrollments
--    can be inserted or updated with is_active = true unless a matching
--    teacher_subject_assignments row exists for (class_id, section_subject_id, term_id).
CREATE OR REPLACE FUNCTION public.enforce_enrollment_has_teacher_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_active = true THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.teacher_subject_assignments AS tsa
      WHERE tsa.class_id = NEW.class_id
        AND tsa.section_subject_id = NEW.section_subject_id
        AND tsa.term_id = NEW.term_id
    ) THEN
      RAISE EXCEPTION 'Cannot enroll student: no Subject Teacher is assigned to this subject for this class and term.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_enforce_enrollment_has_teacher_assignment ON public.student_subject_enrollments;
CREATE TRIGGER trigger_enforce_enrollment_has_teacher_assignment
  BEFORE INSERT OR UPDATE OF is_active, class_id, section_subject_id, term_id
  ON public.student_subject_enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_enrollment_has_teacher_assignment();

-- 6. One-time active-term data sync:
--    (a) Remove unassigned active-term enrollments (subject_scores untouched).
--    (b) Backfill any missing active-term enrollments for existing teacher assignments
--        (preserving any existing is_active = false Form Master exemptions).
DO $$
DECLARE
  v_active_term_id uuid;
BEGIN
  SELECT id INTO v_active_term_id
  FROM public.terms
  WHERE is_current = true
  LIMIT 1;

  IF v_active_term_id IS NOT NULL THEN
    -- (a) Delete enrollments in the active term that have NO assigned teacher
    DELETE FROM public.student_subject_enrollments AS sse
    WHERE sse.term_id = v_active_term_id
      AND NOT EXISTS (
        SELECT 1
        FROM public.teacher_subject_assignments AS tsa
        WHERE tsa.class_id = sse.class_id
          AND tsa.section_subject_id = sse.section_subject_id
          AND tsa.term_id = sse.term_id
      );

    -- (b) Backfill missing enrollments for every active-term teacher assignment
    INSERT INTO public.student_subject_enrollments (
      student_id,
      section_subject_id,
      class_id,
      term_id,
      is_active
    )
    SELECT
      s.id,
      tsa.section_subject_id,
      tsa.class_id,
      tsa.term_id,
      true
    FROM public.teacher_subject_assignments AS tsa
    JOIN public.students AS s ON s.class_id = tsa.class_id
    WHERE tsa.term_id = v_active_term_id
    ON CONFLICT (student_id, section_subject_id, term_id) DO NOTHING;
  END IF;
END;
$$;
