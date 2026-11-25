-- Migration 016: Daarul-Qur'an Section Support, Admin Scope, DQ- Subject Prefix,
-- 6 Subjects (4 reused + 2 new), and 4 Circle Classes.

-- 1. Update admin_can_access_section(p_section_scope, p_academic_section)
CREATE OR REPLACE FUNCTION public.admin_can_access_section(
  p_section_scope public.admin_section_scope,
  p_academic_section public.academic_section
) RETURNS boolean
LANGUAGE sql IMMUTABLE
AS $$
  SELECT p_section_scope IS NULL
    OR (p_section_scope = 'primary' AND p_academic_section = 'primary')
    OR (p_section_scope = 'secondary' AND p_academic_section IN ('jss', 'sss'))
    OR (p_section_scope = 'daarul_quran' AND p_academic_section = 'daarul_quran');
$$;

-- 2. Update admin_can_access_section(p_academic_section)
CREATE OR REPLACE FUNCTION public.admin_can_access_section(
  p_academic_section public.academic_section
) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    coalesce((auth.jwt() ->> 'role'), '') = 'service_role'
    OR
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid()
        AND role = 'admin'
        AND (
          section_scope IS NULL
          OR (section_scope = 'primary' AND p_academic_section = 'primary')
          OR (section_scope = 'secondary' AND p_academic_section IN ('jss', 'sss'))
          OR (section_scope = 'daarul_quran' AND p_academic_section = 'daarul_quran')
        )
    )
  );
$$;

-- 3. Update handle_new_user() trigger to accept 'daarul_quran' section_scope
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_count int;
  v_role public.user_role;
  v_full_name text;
  v_job_title text;
  v_section_scope public.admin_section_scope;
BEGIN
  SELECT count(*) INTO v_admin_count FROM public.profiles WHERE role = 'admin';

  IF v_admin_count = 0 THEN
    v_role := 'admin';
    v_full_name := coalesce(new.raw_user_meta_data->>'full_name', 'Director');
    v_job_title := coalesce(new.raw_user_meta_data->>'job_title', 'Director');
    v_section_scope := NULL;
  ELSE
    v_role := coalesce(
      CASE
        WHEN new.raw_user_meta_data->>'role' IN ('admin', 'teacher', 'parent')
        THEN (new.raw_user_meta_data->>'role')::public.user_role
        ELSE NULL
      END,
      'teacher'
    );
    v_full_name := coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'User'), '@', 1));
    v_job_title := new.raw_user_meta_data->>'job_title';
    v_section_scope := CASE
      WHEN new.raw_user_meta_data->>'section_scope' IN ('primary', 'secondary', 'daarul_quran')
      THEN (new.raw_user_meta_data->>'section_scope')::public.admin_section_scope
      ELSE NULL
    END;
  END IF;

  INSERT INTO public.profiles (id, role, full_name, job_title, section_scope)
  VALUES (new.id, v_role, v_full_name, v_job_title, v_section_scope)
  ON CONFLICT (id) DO UPDATE SET
    role = EXCLUDED.role,
    full_name = EXCLUDED.full_name,
    job_title = EXCLUDED.job_title,
    section_scope = EXCLUDED.section_scope;

  RETURN new;
END;
$$;

-- 4. Update set_section_subject_code() so daarul_quran uses 'DQ-' prefix
CREATE OR REPLACE FUNCTION public.set_section_subject_code()
RETURNS trigger AS $$
DECLARE
  v_abbr text;
  v_prefix text;
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    SELECT abbreviation INTO v_abbr FROM public.subjects WHERE id = NEW.subject_id;
    IF v_abbr IS NULL THEN
      RAISE EXCEPTION 'Referenced subject does not exist';
    END IF;
    v_prefix := CASE
      WHEN NEW.academic_section = 'daarul_quran' THEN 'DQ'
      ELSE upper(NEW.academic_section::text)
    END;
    NEW.code := v_prefix || '-' || upper(v_abbr);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. Add new global subject catalog entries for Daarul-Qur'an (Tajweed & Huroof)
-- Reuses existing global codes: QUR (Glorious Qur'an), HAD (Hadith), TWD (Tawheed), ARB (Arabic Language)
INSERT INTO public.subjects (name, abbreviation)
VALUES
  ('Tajweed', 'TJW'),
  ('Huroof', 'HUR')
ON CONFLICT (abbreviation) DO NOTHING;

-- 6. Seed section_subjects offerings for daarul_quran (DQ-QUR, DQ-HAD, DQ-TJW, DQ-TWD, DQ-HUR, DQ-ARB)
INSERT INTO public.section_subjects (academic_section, subject_id, code, is_active)
SELECT
  'daarul_quran'::public.academic_section,
  sub.id,
  'DQ-' || upper(sub.abbreviation),
  true
FROM public.subjects AS sub
WHERE sub.abbreviation IN ('QUR', 'HAD', 'TJW', 'TWD', 'HUR', 'ARB')
ON CONFLICT (academic_section, subject_id) DO NOTHING;

-- 7. Seed the 4 Daarul-Qur'an Circle classes for the active session (if any)
DO $$
DECLARE
  v_session_id uuid;
  v_class_name text;
BEGIN
  SELECT id INTO v_session_id FROM public.sessions WHERE is_current = true LIMIT 1;
  IF v_session_id IS NOT NULL THEN
    FOREACH v_class_name IN ARRAY ARRAY[
      'الحلقة الأولى (Circle 1)',
      'الحلقة الثانية (Circle 2)',
      'الحلقة الثالثة (Circle 3)',
      'الحلقة الرابعة (Circle 4)'
    ]
    LOOP
      IF NOT EXISTS (
        SELECT 1 FROM public.classes
        WHERE session_id = v_session_id
          AND academic_section = 'daarul_quran'
          AND name = v_class_name
      ) THEN
        INSERT INTO public.classes (session_id, academic_section, name)
        VALUES (v_session_id, 'daarul_quran', v_class_name);
      END IF;
    END LOOP;
  END IF;
END $$;
