-- Migration: create_subjects_and_assignments
-- Creates subjects, section_subjects, class_teachers, and
-- teacher_subject_assignments tables with RLS.

-- ============================================================
-- subjects (global catalog)
-- ============================================================

CREATE TABLE public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  abbreviation text NOT NULL UNIQUE,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

-- All authenticated staff can read subjects
CREATE POLICY subjects_select_authenticated ON public.subjects
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Only admins can insert/update subjects
CREATE POLICY subjects_insert_admin ON public.subjects
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY subjects_update_admin ON public.subjects
  FOR UPDATE USING (public.is_admin());

-- ============================================================
-- section_subjects (per-section offerings)
-- ============================================================

CREATE TABLE public.section_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_section public.academic_section NOT NULL,
  subject_id uuid NOT NULL REFERENCES public.subjects(id),
  code text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  selected_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (academic_section, subject_id)
);

COMMENT ON COLUMN public.section_subjects.code IS
  'Auto-generated: upper(academic_section) || ''-'' || abbreviation, e.g. "JSS-MTH"';

-- Auto-generate code from academic_section and catalog abbreviation if not explicitly set
CREATE OR REPLACE FUNCTION public.set_section_subject_code()
RETURNS trigger AS $$
DECLARE
  v_abbr text;
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    SELECT abbreviation INTO v_abbr FROM public.subjects WHERE id = NEW.subject_id;
    IF v_abbr IS NULL THEN
      RAISE EXCEPTION 'Referenced subject does not exist';
    END IF;
    NEW.code := upper(NEW.academic_section::text) || '-' || upper(v_abbr);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_set_section_subject_code
  BEFORE INSERT OR UPDATE ON public.section_subjects
  FOR EACH ROW
  EXECUTE FUNCTION public.set_section_subject_code();

ALTER TABLE public.section_subjects ENABLE ROW LEVEL SECURITY;

-- All authenticated staff can read section_subjects
CREATE POLICY section_subjects_select_authenticated ON public.section_subjects
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Admin can insert/update section_subjects matching their section_scope
CREATE POLICY section_subjects_insert_admin ON public.section_subjects
  FOR INSERT WITH CHECK (public.admin_can_access_section(section_subjects.academic_section));

CREATE POLICY section_subjects_update_admin ON public.section_subjects
  FOR UPDATE USING (public.admin_can_access_section(section_subjects.academic_section));

-- ============================================================
-- class_teachers (Form Master assignment, per-term)
-- ============================================================

CREATE TABLE public.class_teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.profiles(id),
  class_id uuid NOT NULL REFERENCES public.classes(id),
  term_id uuid NOT NULL REFERENCES public.terms(id),
  UNIQUE (class_id, term_id) -- one Form Master per class per term
);

ALTER TABLE public.class_teachers ENABLE ROW LEVEL SECURITY;

-- Admins can read/write all class_teachers (any section_scope per rules)
CREATE POLICY class_teachers_all_admin ON public.class_teachers
  FOR ALL USING (public.is_admin());

-- Teachers can read their own class_teachers rows
CREATE POLICY class_teachers_select_own ON public.class_teachers
  FOR SELECT USING (teacher_id = auth.uid());

-- ============================================================
-- teacher_subject_assignments (Subject Teacher, per-term)
-- ============================================================

CREATE TABLE public.teacher_subject_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.profiles(id),
  section_subject_id uuid NOT NULL REFERENCES public.section_subjects(id),
  class_id uuid NOT NULL REFERENCES public.classes(id),
  term_id uuid NOT NULL REFERENCES public.terms(id),
  UNIQUE (section_subject_id, class_id, term_id) -- one teacher per subject per class per term
);

ALTER TABLE public.teacher_subject_assignments ENABLE ROW LEVEL SECURITY;

-- Admins can read/write all teacher_subject_assignments
CREATE POLICY teacher_subject_assignments_all_admin ON public.teacher_subject_assignments
  FOR ALL USING (public.is_admin());

-- Teachers can read their own assignments
CREATE POLICY teacher_subject_assignments_select_own ON public.teacher_subject_assignments
  FOR SELECT USING (teacher_id = auth.uid());
