-- Migration: 011_production_hardening_and_batch_onboarding.sql
-- Optimizes high-volume student onboarding for ~500 students and adds production query performance indexes.

-- 1. High-Performance Bulk Student Onboarding RPC
CREATE OR REPLACE FUNCTION public.bulk_enroll_students(p_students jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item jsonb;
  v_full_name text;
  v_class_id uuid;
  v_year integer;
  v_adm_no text;
  v_student_id uuid;
  v_inserted_count integer := 0;
  v_results jsonb := '[]'::jsonb;
BEGIN
  -- Ensure caller is admin
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can perform bulk student onboarding';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_students)
  LOOP
    v_full_name := trim(COALESCE(v_item->>'full_name', ''));
    v_class_id := (v_item->>'class_id')::uuid;
    v_year := (v_item->>'enrollment_year')::integer;

    IF v_full_name <> '' AND v_class_id IS NOT NULL AND v_year IS NOT NULL THEN
      -- Generate atomic admission number
      v_adm_no := public.generate_admission_number(v_year);

      -- Insert student (this activates trigger_auto_enroll_student)
      INSERT INTO public.students (admission_number, full_name, class_id, enrollment_year)
      VALUES (v_adm_no, v_full_name, v_class_id, v_year)
      RETURNING id INTO v_student_id;

      v_inserted_count := v_inserted_count + 1;
      v_results := v_results || jsonb_build_object(
        'student_id', v_student_id,
        'admission_number', v_adm_no,
        'full_name', v_full_name
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'inserted_count', v_inserted_count,
    'students', v_results
  );
END;
$$;

COMMENT ON FUNCTION public.bulk_enroll_students(jsonb) IS
  'High-throughput atomic bulk onboarding function for batch student enrollment. '
  'Generates sequential immutable admission numbers and triggers subject enrollment automatically.';

-- 2. Production Performance Indexes for Scale (500+ records)
CREATE INDEX IF NOT EXISTS idx_students_class_id ON public.students(class_id);
CREATE INDEX IF NOT EXISTS idx_students_enrollment_year ON public.students(enrollment_year);
CREATE INDEX IF NOT EXISTS idx_parent_students_parent_id ON public.parent_students(parent_id);
CREATE INDEX IF NOT EXISTS idx_parent_students_student_id ON public.parent_students(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_student_term ON public.attendance(student_id, term_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance(date);
CREATE INDEX IF NOT EXISTS idx_subject_scores_student_term ON public.subject_scores(student_id, term_id);
CREATE INDEX IF NOT EXISTS idx_subject_scores_section_subject_term ON public.subject_scores(section_subject_id, term_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_student_term ON public.student_subject_enrollments(student_id, term_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_class_term ON public.student_subject_enrollments(class_id, term_id);
