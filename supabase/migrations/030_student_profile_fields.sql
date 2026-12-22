-- DESTRUCTIVE: NO
-- Migration 030: Additive Student Profile Fields (DOB, Gender, Program, Contact/Address)
--
-- Adds nullable profile columns to public.students so admins can record and edit
-- demographic and program information (date_of_birth, gender, boarding/day program,
-- guardian phone, address, legacy admission number, and notes).
--
-- Safety:
--   - Additive only (ADD COLUMN IF NOT EXISTS). Zero DROP, TRUNCATE, or DELETE.
--   - Idempotent and safe on populated tables (all new columns are nullable).
--   - Existing RLS policies on public.students remain unchanged and continue to
--     govern read/write access (admins write; teachers/parents read-only per scope).

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS date_of_birth date NULL,
  ADD COLUMN IF NOT EXISTS gender text NULL,
  ADD COLUMN IF NOT EXISTS program text NULL,
  ADD COLUMN IF NOT EXISTS address text NULL,
  ADD COLUMN IF NOT EXISTS guardian_phone text NULL,
  ADD COLUMN IF NOT EXISTS legacy_admission_number text NULL,
  ADD COLUMN IF NOT EXISTS notes text NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'students_gender_check'
      AND conrelid = 'public.students'::regclass
  ) THEN
    ALTER TABLE public.students
      ADD CONSTRAINT students_gender_check
      CHECK (gender IS NULL OR gender IN ('male', 'female'));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'students_program_check'
      AND conrelid = 'public.students'::regclass
  ) THEN
    ALTER TABLE public.students
      ADD CONSTRAINT students_program_check
      CHECK (program IS NULL OR program IN ('boarding', 'day'));
  END IF;
END $$;

COMMENT ON COLUMN public.students.date_of_birth IS 'Student date of birth (YYYY-MM-DD). Age is computed dynamically on display.';
COMMENT ON COLUMN public.students.gender IS 'Student gender: male or female (nullable until filled by admin).';
COMMENT ON COLUMN public.students.program IS 'Enrollment program: boarding or day (nullable until filled by admin).';
COMMENT ON COLUMN public.students.address IS 'Primary residential / parent address.';
COMMENT ON COLUMN public.students.guardian_phone IS 'Primary parent/guardian phone number on file.';
COMMENT ON COLUMN public.students.legacy_admission_number IS 'Optional pre-SMS admission reference (e.g. A001-A109).';
COMMENT ON COLUMN public.students.notes IS 'Optional admin notes about the student (editable by admin only).';
