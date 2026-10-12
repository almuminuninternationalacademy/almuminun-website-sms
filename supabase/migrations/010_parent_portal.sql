-- Migration 010: Parent Portal Foundation, Student Linkage, and Granular RLS Policies
-- Enables parent accounts linked to students via parent_students,
-- with publication-gated scores/remarks and ungated attendance.

-- 1. Create parent_students junction table
CREATE TABLE IF NOT EXISTS public.parent_students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  relationship text DEFAULT 'Parent/Guardian',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parent_id, student_id)
);

COMMENT ON TABLE public.parent_students IS
  'Links parent profiles to their children/wards. Populated exclusively via conversion actions or admin management.';

ALTER TABLE public.parent_students ENABLE ROW LEVEL SECURITY;

-- Parents can SELECT only their own rows
CREATE POLICY parent_students_select_parent ON public.parent_students
  FOR SELECT USING (
    parent_id = auth.uid()
  );

-- Admins have full access to parent_students
CREATE POLICY parent_students_admin_all ON public.parent_students
  FOR ALL USING (
    public.is_admin()
  );

-- 2. Alter applications table: add converted_student_id
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS converted_student_id uuid REFERENCES public.students(id);

COMMENT ON COLUMN public.applications.converted_student_id IS
  'Foreign key to students table once the application has been approved and converted by an administrator.';

-- 3. RLS Policy Additions for Parent Role

-- A. Students table: Parents can SELECT only students linked via parent_students
CREATE POLICY students_select_parent ON public.students
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.parent_students ps
      WHERE ps.student_id = students.id
        AND ps.parent_id = auth.uid()
    )
  );

-- B. Attendance table: Parents can SELECT attendance records for their linked children (ungated)
CREATE POLICY attendance_select_parent ON public.attendance
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.parent_students ps
      WHERE ps.student_id = attendance.student_id
        AND ps.parent_id = auth.uid()
    )
  );

-- C. Class Term Status table: Parents can SELECT status for classes their linked children belong to
CREATE POLICY class_term_status_select_parent ON public.class_term_status
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.parent_students ps
      JOIN public.students s ON s.id = ps.student_id
      WHERE s.class_id = class_term_status.class_id
        AND ps.parent_id = auth.uid()
    )
  );

-- D. Subject Scores table: Parents can SELECT scores ONLY for linked students AND ONLY when published
CREATE POLICY scores_select_parent ON public.subject_scores
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.parent_students ps
      JOIN public.students s ON s.id = ps.student_id
      JOIN public.class_term_status cts ON cts.class_id = s.class_id AND cts.term_id = subject_scores.term_id
      WHERE ps.student_id = subject_scores.student_id
        AND ps.parent_id = auth.uid()
        AND cts.status = 'published'
    )
  );

-- E. Class Term Remarks table: Parents can SELECT remarks ONLY for linked students AND ONLY when published
CREATE POLICY remarks_select_parent ON public.class_term_remarks
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.parent_students ps
      JOIN public.students s ON s.id = ps.student_id
      JOIN public.class_term_status cts ON cts.class_id = s.class_id AND cts.term_id = class_term_remarks.term_id
      WHERE ps.student_id = class_term_remarks.student_id
        AND ps.parent_id = auth.uid()
        AND cts.status = 'published'
    )
  );

-- F. Student Subject Enrollments table: Parents can SELECT enrollments for linked students
CREATE POLICY enrollments_select_parent ON public.student_subject_enrollments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.parent_students ps
      WHERE ps.student_id = student_subject_enrollments.student_id
        AND ps.parent_id = auth.uid()
    )
  );

-- 4. Supabase Storage Buckets for Shared PDF Utility
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('report-cards', 'report-cards', false),
  ('admission-vouchers', 'admission-vouchers', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: Service role and authenticated users can manage/read per policies
CREATE POLICY "report_cards_authenticated_select" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'report-cards');

CREATE POLICY "admission_vouchers_public_select" ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'admission-vouchers');

CREATE POLICY "storage_service_role_insert" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id IN ('report-cards', 'admission-vouchers'));

CREATE POLICY "storage_service_role_update" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id IN ('report-cards', 'admission-vouchers'));
