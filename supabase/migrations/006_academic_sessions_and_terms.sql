-- Migration 006: Academic Sessions, Active Terms, and Subject Auto-Enrollment
-- Adds active term tracking, atomic session/term switching, catalog seeding helper,
-- and automated student subject enrollment triggers.

-- 1. Add active term indicator to terms table
ALTER TABLE public.terms
  ADD COLUMN is_current boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX terms_single_current
  ON public.terms (is_current) WHERE is_current = true;

-- 2. Helper function to atomically set the active session and active term
CREATE OR REPLACE FUNCTION public.set_active_session_and_term(
  p_session_id uuid,
  p_term_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can change the active session and term.';
  END IF;

  -- Ensure term belongs to the given session
  IF NOT EXISTS (SELECT 1 FROM public.terms WHERE id = p_term_id AND session_id = p_session_id) THEN
    RAISE EXCEPTION 'The selected term does not belong to the specified academic session.';
  END IF;

  -- Deactivate other terms and activate chosen term
  UPDATE public.terms SET is_current = false WHERE is_current = true AND id <> p_term_id;
  UPDATE public.terms SET is_current = true WHERE id = p_term_id;

  -- Deactivate other sessions and activate chosen session
  UPDATE public.sessions SET is_current = false WHERE is_current = true AND id <> p_session_id;
  UPDATE public.sessions SET is_current = true WHERE id = p_session_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_active_session_and_term(uuid, uuid) TO authenticated;

-- 3. Auto-enrollment logic: when a student is assigned to a class, auto-enroll into all active section subjects
CREATE OR REPLACE FUNCTION public.auto_enroll_student_subjects()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_term_id uuid;
  v_section public.academic_section;
BEGIN
  IF NEW.class_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Find current active term
  SELECT id INTO v_term_id FROM public.terms WHERE is_current = true LIMIT 1;
  IF v_term_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Find class academic section
  SELECT academic_section INTO v_section FROM public.classes WHERE id = NEW.class_id;
  IF v_section IS NULL THEN
    RETURN NEW;
  END IF;

  -- Enroll student into all active section_subjects for this section and term
  INSERT INTO public.student_subject_enrollments (student_id, section_subject_id, class_id, term_id, is_active)
  SELECT
    NEW.id,
    ss.id,
    NEW.class_id,
    v_term_id,
    true
  FROM public.section_subjects AS ss
  WHERE ss.academic_section = v_section
    AND ss.is_active = true
  ON CONFLICT (student_id, section_subject_id, term_id) DO UPDATE SET
    class_id = EXCLUDED.class_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_auto_enroll_student ON public.students;
CREATE TRIGGER trigger_auto_enroll_student
  AFTER INSERT OR UPDATE OF class_id ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_enroll_student_subjects();

-- 4. When a section subject is activated, auto-enroll existing section students and revert scores_complete status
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

DROP TRIGGER IF EXISTS trigger_section_subject_activated ON public.section_subjects;
CREATE TRIGGER trigger_section_subject_activated
  AFTER INSERT OR UPDATE OF is_active ON public.section_subjects
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_section_subject_activated();

-- 5. Seed procedure for Al-Muminun Default Catalog and Offerings
CREATE OR REPLACE FUNCTION public.seed_default_catalog_and_offerings()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_sub_id uuid;
  v_inserted_subjects int := 0;
  v_inserted_offerings int := 0;
  v_rec record;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can seed catalog subjects.';
  END IF;

  -- Master catalog list (20 Primary + 25 Secondary subjects combined uniquely by abbreviation)
  FOR v_rec IN
    SELECT * FROM (VALUES
      ('Glorious Qur''an', 'QUR'),
      ('Hadith', 'HAD'),
      ('Tawheed', 'TWD'),
      ('Al-Adad', 'ADD'),
      ('Arabic Language', 'ARB'),
      ('Azkaar', 'AZK'),
      ('Al-Khaatu', 'KHT'),
      ('Al-Qira''ah', 'QIR'),
      ('English Language', 'ENG'),
      ('Mathematics', 'MTH'),
      ('Verbal Reasoning', 'VRB'),
      ('Quantitative Reasoning', 'QTR'),
      ('Civic Education', 'CIV'),
      ('Literacy', 'LIT'),
      ('Poem & Rhymes', 'POE'),
      ('Computer Science', 'COM'),
      ('At-Tahbeer', 'TAH'),
      ('Islamic Studies', 'ISL'),
      ('Drawing', 'DRW'),
      ('Social Studies', 'SOC'),
      ('Al-Mahfuzor', 'MAH'),
      ('Fiqh', 'FIQ'),
      ('Al-Imlah', 'IML'),
      ('Tafsir', 'TAF'),
      ('Ta''beer', 'TAB'),
      ('Nahwu', 'NAH'),
      ('Basic Science', 'BSC'),
      ('Basic Technology', 'BTC'),
      ('Uluwul Qur''an', 'ULQ'),
      ('C.C.A', 'CCA'),
      ('Agricultural Science', 'AGR'),
      ('Business Studies', 'BUS'),
      ('Reading', 'RDG')
    ) AS t(name, abbreviation)
  LOOP
    INSERT INTO public.subjects (name, abbreviation, created_by)
    VALUES (v_rec.name, v_rec.abbreviation, v_admin_id)
    ON CONFLICT (abbreviation) DO NOTHING;
    IF FOUND THEN
      v_inserted_subjects := v_inserted_subjects + 1;
    END IF;
  END LOOP;

  -- 20 Primary Offerings
  FOR v_rec IN
    SELECT unnest(ARRAY['QUR','HAD','TWD','ADD','ARB','AZK','KHT','QIR','ENG','MTH','VRB','QTR','CIV','LIT','POE','COM','TAH','ISL','DRW','SOC']) AS abbr
  LOOP
    SELECT id INTO v_sub_id FROM public.subjects WHERE abbreviation = v_rec.abbr;
    IF v_sub_id IS NOT NULL THEN
      INSERT INTO public.section_subjects (academic_section, subject_id, selected_by)
      VALUES ('primary', v_sub_id, v_admin_id)
      ON CONFLICT (academic_section, subject_id) DO NOTHING;
      IF FOUND THEN v_inserted_offerings := v_inserted_offerings + 1; END IF;
    END IF;
  END LOOP;

  -- 25 JSS Offerings
  FOR v_rec IN
    SELECT unnest(ARRAY['QUR','HAD','TWD','ADD','MAH','AZK','QIR','FIQ','IML','TAF','TAB','NAH','ENG','MTH','CIV','BSC','BTC','COM','ULQ','ISL','CCA','AGR','SOC','BUS','RDG']) AS abbr
  LOOP
    SELECT id INTO v_sub_id FROM public.subjects WHERE abbreviation = v_rec.abbr;
    IF v_sub_id IS NOT NULL THEN
      INSERT INTO public.section_subjects (academic_section, subject_id, selected_by)
      VALUES ('jss', v_sub_id, v_admin_id)
      ON CONFLICT (academic_section, subject_id) DO NOTHING;
      IF FOUND THEN v_inserted_offerings := v_inserted_offerings + 1; END IF;
    END IF;
  END LOOP;

  -- 25 SSS Offerings
  FOR v_rec IN
    SELECT unnest(ARRAY['QUR','HAD','TWD','ADD','MAH','AZK','QIR','FIQ','IML','TAF','TAB','NAH','ENG','MTH','CIV','BSC','BTC','COM','ULQ','ISL','CCA','AGR','SOC','BUS','RDG']) AS abbr
  LOOP
    SELECT id INTO v_sub_id FROM public.subjects WHERE abbreviation = v_rec.abbr;
    IF v_sub_id IS NOT NULL THEN
      INSERT INTO public.section_subjects (academic_section, subject_id, selected_by)
      VALUES ('sss', v_sub_id, v_admin_id)
      ON CONFLICT (academic_section, subject_id) DO NOTHING;
      IF FOUND THEN v_inserted_offerings := v_inserted_offerings + 1; END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'subjects_inserted', v_inserted_subjects,
    'offerings_inserted', v_inserted_offerings
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_default_catalog_and_offerings() TO authenticated;
