-- Migration: 017_rls_performance_indexes.sql
-- Adds composite and partial indexes covering columns used inside RLS policy
-- EXISTS / JOIN / WHERE clauses and high-frequency portal queries so per-row
-- RLS checks resolve via index lookups as student & score volume scales.

-- 1. Form Master & Subject Teacher assignment lookups (used in RLS on scores,
--    enrollments, attendance, remarks, students, AND on every portal page via getUserWorkspaces)
CREATE INDEX IF NOT EXISTS idx_class_teachers_teacher_class_term
  ON public.class_teachers(teacher_id, class_id, term_id);

CREATE INDEX IF NOT EXISTS idx_class_teachers_teacher_term
  ON public.class_teachers(teacher_id, term_id);

CREATE INDEX IF NOT EXISTS idx_tsa_teacher_section_class_term
  ON public.teacher_subject_assignments(teacher_id, section_subject_id, class_id, term_id);

CREATE INDEX IF NOT EXISTS idx_tsa_teacher_term
  ON public.teacher_subject_assignments(teacher_id, term_id);

-- 2. Covering index for publish-status checks inside teacher & parent RLS policies
CREATE INDEX IF NOT EXISTS idx_class_term_status_class_term_status
  ON public.class_term_status(class_id, term_id, status);

-- 3. Partial index for active enrollment checks in subject_scores INSERT/UPDATE RLS
CREATE INDEX IF NOT EXISTS idx_enrollments_active_lookup
  ON public.student_subject_enrollments(student_id, section_subject_id, term_id)
  WHERE is_active = true;

-- 4. High-frequency portal read paths
CREATE INDEX IF NOT EXISTS idx_class_term_remarks_class_term
  ON public.class_term_remarks(class_id, term_id);

CREATE INDEX IF NOT EXISTS idx_attendance_class_term_date
  ON public.attendance(class_id, term_id, date);

CREATE INDEX IF NOT EXISTS idx_applications_status_created
  ON public.applications(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_applications_ref_phone
  ON public.applications(reference_number, parent_phone);
