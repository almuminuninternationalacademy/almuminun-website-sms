-- Migration 018: Parent Provisioning & Ward Linking for Existing Students
-- 1. Adds profiles.login_email_is_placeholder for phone-only parent accounts
-- 2. Adds parent_students.linked_by audit column (nullable for legacy rows)
-- 3. Tightens parent_students admin write RLS to enforce admin_can_access_section()
--    while keeping parent SELECT policy untouched and not duplicating existing indexes.

-- 1. Placeholder email flag on profiles (phone-only parents)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS login_email_is_placeholder boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.profiles.login_email_is_placeholder IS
  'True when a phone-only parent account uses an internal non-routable placeholder auth email (never shown in UI/PDFs).';

-- 2. Audit column on parent_students
ALTER TABLE public.parent_students
  ADD COLUMN IF NOT EXISTS linked_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.parent_students.linked_by IS
  'Admin profile ID who created this parent-student link (NULL for legacy rows).';

-- 2b. Phone uniqueness across all profiles (pure parents + staff-parents) so
--     phone-based parent login always resolves to at most one account.
--     Verified 0 duplicate phone rows in existing data before adding.
CREATE UNIQUE INDEX IF NOT EXISTS profiles_phone_unique_all_idx
  ON public.profiles(phone)
  WHERE phone IS NOT NULL AND btrim(phone) <> '';

-- 3. Tighten parent_students admin write policies to enforce section scope
--    (parent_students_select_parent remains untouched: parent_id = auth.uid())
DROP POLICY IF EXISTS parent_students_admin_all ON public.parent_students;
DROP POLICY IF EXISTS parent_students_select_admin ON public.parent_students;
DROP POLICY IF EXISTS parent_students_insert_admin ON public.parent_students;
DROP POLICY IF EXISTS parent_students_update_admin ON public.parent_students;
DROP POLICY IF EXISTS parent_students_delete_admin ON public.parent_students;

CREATE POLICY parent_students_select_admin ON public.parent_students
  FOR SELECT USING (public.is_admin());

CREATE POLICY parent_students_insert_admin ON public.parent_students
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.students s
      LEFT JOIN public.classes c ON c.id = s.class_id
      WHERE s.id = parent_students.student_id
        AND (
          (c.id IS NOT NULL AND public.admin_can_access_section(c.academic_section))
          OR (
            c.id IS NULL
            AND EXISTS (
              SELECT 1 FROM public.profiles p
              WHERE p.id = auth.uid()
                AND p.role = 'admin'
                AND p.section_scope IS NULL
            )
          )
        )
    )
  );

CREATE POLICY parent_students_update_admin ON public.parent_students
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.students s
      LEFT JOIN public.classes c ON c.id = s.class_id
      WHERE s.id = parent_students.student_id
        AND (
          (c.id IS NOT NULL AND public.admin_can_access_section(c.academic_section))
          OR (
            c.id IS NULL
            AND EXISTS (
              SELECT 1 FROM public.profiles p
              WHERE p.id = auth.uid()
                AND p.role = 'admin'
                AND p.section_scope IS NULL
            )
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.students s
      LEFT JOIN public.classes c ON c.id = s.class_id
      WHERE s.id = parent_students.student_id
        AND (
          (c.id IS NOT NULL AND public.admin_can_access_section(c.academic_section))
          OR (
            c.id IS NULL
            AND EXISTS (
              SELECT 1 FROM public.profiles p
              WHERE p.id = auth.uid()
                AND p.role = 'admin'
                AND p.section_scope IS NULL
            )
          )
        )
    )
  );

CREATE POLICY parent_students_delete_admin ON public.parent_students
  FOR DELETE USING (
    EXISTS (
      SELECT 1
      FROM public.students s
      LEFT JOIN public.classes c ON c.id = s.class_id
      WHERE s.id = parent_students.student_id
        AND (
          (c.id IS NOT NULL AND public.admin_can_access_section(c.academic_section))
          OR (
            c.id IS NULL
            AND EXISTS (
              SELECT 1 FROM public.profiles p
              WHERE p.id = auth.uid()
                AND p.role = 'admin'
                AND p.section_scope IS NULL
            )
          )
        )
    )
  );
