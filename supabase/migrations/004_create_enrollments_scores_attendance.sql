-- Migration: create_enrollments_scores_attendance
-- Creates student_subject_enrollments, subject_scores, class_term_remarks,
-- attendance, and class_term_status tables with full RLS policies.
-- Also adds the deferred teacher read policies for students table.

-- ============================================================
-- student_subject_enrollments
-- ============================================================

CREATE TABLE public.student_subject_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id),
  section_subject_id uuid NOT NULL REFERENCES public.section_subjects(id),
  class_id uuid NOT NULL REFERENCES public.classes(id),
  term_id uuid NOT NULL REFERENCES public.terms(id),
  is_active boolean NOT NULL DEFAULT true,
  UNIQUE (student_id, section_subject_id, term_id)
);

COMMENT ON COLUMN public.student_subject_enrollments.is_active IS
  'Form Master "drops" a subject by setting this to false, not deleting the row.';

ALTER TABLE public.student_subject_enrollments ENABLE ROW LEVEL SECURITY;

-- Admin full access (respecting section_scope)
CREATE POLICY enrollments_all_admin ON public.student_subject_enrollments
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.classes AS c
      WHERE c.id = student_subject_enrollments.class_id
        AND public.admin_can_access_section(c.academic_section)
    )
  );

-- Subject teacher can read enrollments for their assigned (section_subject_id, class_id, term_id)
CREATE POLICY enrollments_select_subject_teacher ON public.student_subject_enrollments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments AS tsa
      WHERE tsa.teacher_id = auth.uid()
        AND tsa.section_subject_id = student_subject_enrollments.section_subject_id
        AND tsa.class_id = student_subject_enrollments.class_id
        AND tsa.term_id = student_subject_enrollments.term_id
    )
  );

-- Form Master can read and update (is_active toggle) enrollments for their class
CREATE POLICY enrollments_select_form_master ON public.student_subject_enrollments
  FOR SELECT USING (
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
  );

-- ============================================================
-- subject_scores
-- ============================================================

CREATE TABLE public.subject_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id),
  section_subject_id uuid NOT NULL REFERENCES public.section_subjects(id),
  term_id uuid NOT NULL REFERENCES public.terms(id),
  ca1 numeric(4,1) CHECK (ca1 >= 0 AND ca1 <= 20),
  ca2 numeric(4,1) CHECK (ca2 >= 0 AND ca2 <= 20),
  exam numeric(4,1) CHECK (exam >= 0 AND exam <= 60),
  total numeric(5,1) GENERATED ALWAYS AS (coalesce(ca1, 0) + coalesce(ca2, 0) + coalesce(exam, 0)) STORED,
  remark text,
  recorded_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, section_subject_id, term_id)
);

COMMENT ON COLUMN public.subject_scores.total IS
  'Auto-computed: coalesce(ca1,0) + coalesce(ca2,0) + coalesce(exam,0). Max 100.';

ALTER TABLE public.subject_scores ENABLE ROW LEVEL SECURITY;

-- Admin full access (respecting section_scope via the student's class)
CREATE POLICY scores_all_admin ON public.subject_scores
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.students AS s
      JOIN public.classes AS c ON c.id = s.class_id
      WHERE s.id = subject_scores.student_id
        AND public.admin_can_access_section(c.academic_section)
    )
  );

-- Subject teacher can write scores ONLY if they have a matching assignment
-- AND the student has an active enrollment for that subject+term
CREATE POLICY scores_insert_subject_teacher ON public.subject_scores
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments AS tsa
      JOIN public.students AS s ON s.id = subject_scores.student_id
      WHERE tsa.teacher_id = auth.uid()
        AND tsa.section_subject_id = subject_scores.section_subject_id
        AND tsa.class_id = s.class_id
        AND tsa.term_id = subject_scores.term_id
    )
    AND EXISTS (
      SELECT 1 FROM public.student_subject_enrollments AS sse
      WHERE sse.student_id = subject_scores.student_id
        AND sse.section_subject_id = subject_scores.section_subject_id
        AND sse.term_id = subject_scores.term_id
        AND sse.is_active = true
    )
  );

CREATE POLICY scores_update_subject_teacher ON public.subject_scores
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments AS tsa
      JOIN public.students AS s ON s.id = subject_scores.student_id
      WHERE tsa.teacher_id = auth.uid()
        AND tsa.section_subject_id = subject_scores.section_subject_id
        AND tsa.class_id = s.class_id
        AND tsa.term_id = subject_scores.term_id
    )
    AND EXISTS (
      SELECT 1 FROM public.student_subject_enrollments AS sse
      WHERE sse.student_id = subject_scores.student_id
        AND sse.section_subject_id = subject_scores.section_subject_id
        AND sse.term_id = subject_scores.term_id
        AND sse.is_active = true
    )
  );

-- Subject teacher can read their assigned subject scores
CREATE POLICY scores_select_subject_teacher ON public.subject_scores
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments AS tsa
      JOIN public.students AS s ON s.id = subject_scores.student_id
      WHERE tsa.teacher_id = auth.uid()
        AND tsa.section_subject_id = subject_scores.section_subject_id
        AND tsa.class_id = s.class_id
        AND tsa.term_id = subject_scores.term_id
    )
  );

-- Form Master can READ scores for their class (read-only, not write)
CREATE POLICY scores_select_form_master ON public.subject_scores
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      JOIN public.students AS s ON s.id = subject_scores.student_id
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = s.class_id
        AND ct.term_id = subject_scores.term_id
    )
  );

-- ============================================================
-- class_term_remarks
-- ============================================================

CREATE TABLE public.class_term_remarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id),
  class_id uuid NOT NULL REFERENCES public.classes(id),
  term_id uuid NOT NULL REFERENCES public.terms(id),
  form_teacher_remark text,
  admin_comment text,
  UNIQUE (student_id, term_id)
);

COMMENT ON COLUMN public.class_term_remarks.admin_comment IS
  'Principal''s comment (for jss/sss classes) or Headmaster/Headmistress''s comment (for primary classes).';

ALTER TABLE public.class_term_remarks ENABLE ROW LEVEL SECURITY;

-- Admin full access (scoped)
CREATE POLICY remarks_select_admin ON public.class_term_remarks
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.classes AS c
      WHERE c.id = class_term_remarks.class_id
        AND public.admin_can_access_section(c.academic_section)
    )
  );

CREATE POLICY remarks_insert_admin ON public.class_term_remarks
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.classes AS c
      WHERE c.id = class_term_remarks.class_id
        AND public.admin_can_access_section(c.academic_section)
    )
  );

CREATE POLICY remarks_update_admin ON public.class_term_remarks
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.classes AS c
      WHERE c.id = class_term_remarks.class_id
        AND public.admin_can_access_section(c.academic_section)
    )
  );

-- Form Master can read and write their own class remarks
CREATE POLICY remarks_select_form_master ON public.class_term_remarks
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = class_term_remarks.class_id
        AND ct.term_id = class_term_remarks.term_id
    )
  );

CREATE POLICY remarks_insert_form_master ON public.class_term_remarks
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = class_term_remarks.class_id
        AND ct.term_id = class_term_remarks.term_id
    )
  );

CREATE POLICY remarks_update_form_master ON public.class_term_remarks
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = class_term_remarks.class_id
        AND ct.term_id = class_term_remarks.term_id
    )
  );

-- ============================================================
-- attendance (daily, class-level only)
-- ============================================================

CREATE TABLE public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id),
  class_id uuid NOT NULL REFERENCES public.classes(id),
  term_id uuid NOT NULL REFERENCES public.terms(id),
  date date NOT NULL,
  status public.attendance_status NOT NULL,
  recorded_by uuid REFERENCES public.profiles(id),
  UNIQUE (student_id, date)
);

ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

-- Admin read access (scoped)
CREATE POLICY attendance_select_admin ON public.attendance
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.classes AS c
      WHERE c.id = attendance.class_id
        AND public.admin_can_access_section(c.academic_section)
    )
  );

-- Form Master can read and write attendance for their class+term
CREATE POLICY attendance_select_form_master ON public.attendance
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = attendance.class_id
        AND ct.term_id = attendance.term_id
    )
  );

CREATE POLICY attendance_insert_form_master ON public.attendance
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = attendance.class_id
        AND ct.term_id = attendance.term_id
    )
  );

CREATE POLICY attendance_update_form_master ON public.attendance
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = attendance.class_id
        AND ct.term_id = attendance.term_id
    )
  );

-- ============================================================
-- class_term_status
-- ============================================================

CREATE TABLE public.class_term_status (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id),
  term_id uuid NOT NULL REFERENCES public.terms(id),
  status public.term_status NOT NULL DEFAULT 'scores_pending',
  published_at timestamptz,
  published_by uuid REFERENCES public.profiles(id),
  UNIQUE (class_id, term_id)
);

ALTER TABLE public.class_term_status ENABLE ROW LEVEL SECURITY;

-- Admin can read and write (status transitions, publish)
CREATE POLICY class_term_status_all_admin ON public.class_term_status
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.classes AS c
      WHERE c.id = class_term_status.class_id
        AND public.admin_can_access_section(c.academic_section)
    )
  );

-- Form Master can read status for their own class
CREATE POLICY class_term_status_select_form_master ON public.class_term_status
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = class_term_status.class_id
        AND ct.term_id = class_term_status.term_id
    )
  );

-- ============================================================
-- Deferred teacher policies on students table
-- Now that class_teachers and teacher_subject_assignments exist,
-- add the teacher read policies for students.
-- ============================================================

-- Form Master can read students in their assigned class
CREATE POLICY students_select_form_master ON public.students
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.class_teachers AS ct
      WHERE ct.teacher_id = auth.uid()
        AND ct.class_id = students.class_id
    )
  );

-- Subject Teacher can read students who are enrolled in their assigned subject+class
CREATE POLICY students_select_subject_teacher ON public.students
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments AS tsa
      JOIN public.student_subject_enrollments AS sse
        ON sse.section_subject_id = tsa.section_subject_id
        AND sse.class_id = tsa.class_id
        AND sse.term_id = tsa.term_id
        AND sse.student_id = students.id
      WHERE tsa.teacher_id = auth.uid()
    )
  );
