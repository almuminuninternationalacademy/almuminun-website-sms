-- DESTRUCTIVE: NO
-- Migration 026: Allow Form Masters to read all subject assignments (and the
--                assigned Subject Teachers' names) for their own homeroom
--                class & term.
--
-- Fixes silent RLS filtering on `/portal/teacher/enrollments`,
-- `toggleStudentEnrollmentAction`, and Form Master report-card PDF previews
-- whenever a subject in the Form Master's class is taught by another teacher
-- (e.g. Primary 1 Form Master viewing `PRIMARY-PHO` taught by another teacher).
--
-- Strictly additive, idempotent, and SELECT-only (no INSERT/UPDATE/DELETE
-- privileges are granted to Form Masters on teacher_subject_assignments or
-- profiles).

-- ============================================================================
-- 1. SECURITY DEFINER STABLE helper: is_form_master_of(class_id, term_id)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_form_master_of(
  p_class_id uuid,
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
    FROM public.class_teachers ct
    WHERE ct.class_id = p_class_id
      AND ct.term_id = p_term_id
      AND ct.teacher_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_form_master_of(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_form_master_of(uuid, uuid) TO authenticated;

COMMENT ON FUNCTION public.is_form_master_of(uuid, uuid) IS
  'Returns TRUE when the authenticated user is assigned as Form Master of (p_class_id, p_term_id) in public.class_teachers.';

-- ============================================================================
-- 2. SELECT-only RLS policy on public.teacher_subject_assignments
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'teacher_subject_assignments'
      AND policyname = 'teacher_subject_assignments_select_form_master'
  ) THEN
    CREATE POLICY teacher_subject_assignments_select_form_master
      ON public.teacher_subject_assignments
      FOR SELECT
      USING (public.is_form_master_of(class_id, term_id));
  END IF;
END $$;

-- ============================================================================
-- 3. SECURITY DEFINER STABLE helper & SELECT-only policy on public.profiles
--    so Form Masters can read the full_name of Subject Teachers teaching in
--    their own homeroom class & term (e.g. Enrollment Matrix teacher tooltip).
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_teacher_in_form_masters_class(
  p_teacher_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.teacher_subject_assignments tsa
    JOIN public.class_teachers ct
      ON ct.class_id = tsa.class_id
      AND ct.term_id = tsa.term_id
    WHERE tsa.teacher_id = p_teacher_id
      AND ct.teacher_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_teacher_in_form_masters_class(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_teacher_in_form_masters_class(uuid) TO authenticated;

COMMENT ON FUNCTION public.is_teacher_in_form_masters_class(uuid) IS
  'Returns TRUE when p_teacher_id is assigned to teach a subject in a (class_id, term_id) where auth.uid() is the Form Master.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'profiles'
      AND policyname = 'profiles_select_form_master_class_teachers'
  ) THEN
    CREATE POLICY profiles_select_form_master_class_teachers
      ON public.profiles
      FOR SELECT
      USING (public.is_teacher_in_form_masters_class(id));
  END IF;
END $$;
