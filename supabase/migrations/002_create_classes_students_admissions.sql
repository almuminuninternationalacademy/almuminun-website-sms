-- Migration: create_classes_students_admissions
-- Creates classes, students, admission_counters tables and the
-- generate_admission_number function. All with RLS enabled.

-- ============================================================
-- classes
-- ============================================================

CREATE TABLE public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  academic_section public.academic_section NOT NULL,
  session_id uuid NOT NULL REFERENCES public.sessions(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read classes
CREATE POLICY classes_select_authenticated ON public.classes
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Only admins can insert/update classes
CREATE POLICY classes_insert_admin ON public.classes
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY classes_update_admin ON public.classes
  FOR UPDATE USING (public.is_admin());

-- ============================================================
-- Section access helper functions
-- ============================================================

-- Pure evaluation given scope and section
CREATE OR REPLACE FUNCTION public.admin_can_access_section(
  p_section_scope public.admin_section_scope,
  p_academic_section public.academic_section
) RETURNS boolean
LANGUAGE sql IMMUTABLE
AS $$
  SELECT p_section_scope IS NULL
    OR (p_section_scope = 'primary' AND p_academic_section = 'primary')
    OR (p_section_scope = 'secondary' AND p_academic_section IN ('jss', 'sss'));
$$;

-- Contextual evaluation against current user profile
CREATE OR REPLACE FUNCTION public.admin_can_access_section(
  p_academic_section public.academic_section
) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND (
        section_scope IS NULL
        OR (section_scope = 'primary' AND p_academic_section = 'primary')
        OR (section_scope = 'secondary' AND p_academic_section IN ('jss', 'sss'))
      )
  );
$$;

-- ============================================================
-- students
-- ============================================================

CREATE TABLE public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admission_number text NOT NULL UNIQUE,
  full_name text NOT NULL,
  class_id uuid REFERENCES public.classes(id),
  enrollment_year integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN public.students.enrollment_year IS
  'The real historical year the student was admitted (admin-entered), '
  'not the upload date. Used to generate admission_number.';

COMMENT ON COLUMN public.students.class_id IS
  'Session-scoped class assignment. Changes only at promotion (once per session).';

-- Enforce immutability of admission_number once assigned
CREATE OR REPLACE FUNCTION public.prevent_admission_number_update()
RETURNS trigger AS $$
BEGIN
  IF NEW.admission_number <> OLD.admission_number THEN
    RAISE EXCEPTION 'admission_number is immutable once assigned';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_immutable_admission_number
  BEFORE UPDATE ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_admission_number_update();

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

-- Admins can read students, scoped by their section_scope
CREATE POLICY students_select_admin ON public.students
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.classes AS c
      WHERE c.id = students.class_id
        AND public.admin_can_access_section(c.academic_section)
    )
  );

-- Admins can also read students with NULL class_id (not yet assigned)
CREATE POLICY students_select_admin_unassigned ON public.students
  FOR SELECT USING (
    students.class_id IS NULL AND public.is_admin()
  );

-- Admin insert/update students
CREATE POLICY students_insert_admin ON public.students
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY students_update_admin ON public.students
  FOR UPDATE USING (public.is_admin());

-- Note: Teacher read policies for students (Form Master and Subject Teacher)
-- depend on class_teachers and teacher_subject_assignments, which are created
-- in migration 003/004 and added as deferred policies.
-- TODO (Phase 7): Add parent read policy via parent_students join table.

-- ============================================================
-- admission_counters
-- ============================================================

CREATE TABLE public.admission_counters (
  enrollment_year integer PRIMARY KEY,
  last_sequence integer NOT NULL DEFAULT 0
);

ALTER TABLE public.admission_counters ENABLE ROW LEVEL SECURITY;

-- Only admins can read/write admission counters
CREATE POLICY admission_counters_admin ON public.admission_counters
  FOR ALL USING (public.is_admin());

-- ============================================================
-- generate_admission_number function
-- Atomically increments (or inserts) the counter for the given year
-- and returns the formatted admission number.
-- Must be called server-side only.
-- ============================================================

CREATE OR REPLACE FUNCTION public.generate_admission_number(p_year integer)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_seq integer;
BEGIN
  -- Upsert the counter row, atomically incrementing last_sequence
  INSERT INTO public.admission_counters (enrollment_year, last_sequence)
  VALUES (p_year, 1)
  ON CONFLICT (enrollment_year)
  DO UPDATE SET last_sequence = public.admission_counters.last_sequence + 1
  RETURNING last_sequence INTO v_seq;

  RETURN 'ALM/' || p_year::text || '/' || lpad(v_seq::text, 4, '0');
END;
$$;

COMMENT ON FUNCTION public.generate_admission_number IS
  'Atomically generates the next admission number for a given enrollment year. '
  'Format: ALM/<year>/<0001-9999>. Must be called server-side only. '
  'Uses INSERT ... ON CONFLICT to handle concurrent access safely.';
