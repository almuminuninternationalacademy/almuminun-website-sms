-- DESTRUCTIVE: NO
-- Migration 029: Report Card Section-Specific Signatures, School Stamp &
--                Private Storage Bucket (`report-signatures`).
--
-- Strictly additive & idempotent. Zero DROP/DELETE/TRUNCATE statements.
-- Records in `report_signatories` and `report_signature_layout` are permanent
-- (no DELETE paths; replacing a signature inserts a new versioned row and
-- closes the previous row's `effective_to` date).

-- ============================================================================
-- 1. Private Storage Bucket: `report-signatures` (NEVER public)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('report-signatures', 'report-signatures', false)
ON CONFLICT (id) DO UPDATE SET public = false;

-- ============================================================================
-- 2. Director-Only Helper (`public.is_director()`)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_director()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'admin'
      AND lower(btrim(coalesce(p.job_title, ''))) = 'director'
  );
$$;

REVOKE ALL ON FUNCTION public.is_director() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_director() TO authenticated;

-- Storage RLS for `report-signatures`:
-- ONLY Director and Administration Officer can read/insert/update objects;
-- anonymous users, parents, teachers, and other roles are denied.
-- Zero DELETE policy on storage objects.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'report_signatures_storage_select_authorized'
  ) THEN
    CREATE POLICY report_signatures_storage_select_authorized
      ON storage.objects FOR SELECT
      TO authenticated
      USING (
        bucket_id = 'report-signatures'
        AND public.can_manage_result_restrictions()
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'report_signatures_storage_insert_authorized'
  ) THEN
    CREATE POLICY report_signatures_storage_insert_authorized
      ON storage.objects FOR INSERT
      TO authenticated
      WITH CHECK (
        bucket_id = 'report-signatures'
        AND public.can_manage_result_restrictions()
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'report_signatures_storage_update_authorized'
  ) THEN
    CREATE POLICY report_signatures_storage_update_authorized
      ON storage.objects FOR UPDATE
      TO authenticated
      USING (
        bucket_id = 'report-signatures'
        AND public.can_manage_result_restrictions()
      )
      WITH CHECK (
        bucket_id = 'report-signatures'
        AND public.can_manage_result_restrictions()
      );
  END IF;
END $$;

-- ============================================================================
-- 3. Signature & Stamp Settings on `public.school_settings`
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.school_settings (
  id text PRIMARY KEY CHECK (id = 'default'),
  school_name_en text NOT NULL DEFAULT 'Al-Mu''minun International Academy',
  school_name_ar text NOT NULL DEFAULT 'مدرسة المؤمنين العالمية الأكاديمية',
  subtitle_en text NOT NULL DEFAULT 'NURSERY, PRIMARY AND SECONDARY SCHOOL',
  address text NOT NULL DEFAULT 'Angwan Gwari New Site Kwamba, Suleja, Niger State.',
  phone_primary text NOT NULL DEFAULT '08062613710, 07031625392, 08057762675',
  phone_secondary text NOT NULL DEFAULT '07066650238, 08035553148, 08057762675',
  email_primary text NOT NULL DEFAULT 'almuminuminternationalacademy@gmail.com',
  email_secondary text NOT NULL DEFAULT 'almuminuminternational@gmail.com',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.profiles(id)
);

ALTER TABLE public.school_settings
  ADD COLUMN IF NOT EXISTS stamp_fill_sign_and_date boolean NOT NULL DEFAULT true;

ALTER TABLE public.school_settings
  ADD COLUMN IF NOT EXISTS signatures_require_published boolean NOT NULL DEFAULT true;

INSERT INTO public.school_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 4. Table: `public.report_signatories` (Permanent, Versioned, No DELETE)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.report_signatories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_key text NOT NULL CHECK (role_key IN ('principal', 'headmistress', 'hod_quran', 'school_stamp')),
  label_en text NOT NULL,
  label_ar text NOT NULL,
  storage_path text NOT NULL,
  effective_from date NOT NULL DEFAULT (now() AT TIME ZONE 'Africa/Lagos')::date,
  effective_to date NULL,
  is_active boolean NOT NULL DEFAULT true,
  uploaded_by uuid REFERENCES public.profiles(id),
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT report_signatories_date_order_check CHECK (
    effective_to IS NULL OR effective_to >= effective_from
  )
);

COMMENT ON TABLE public.report_signatories IS
  'Versioned report card signature and school stamp assets stored in private bucket report-signatures. Permanent record (no DELETE); replace by inserting a new version and closing effective_to on the prior row.';

CREATE INDEX IF NOT EXISTS idx_report_signatories_role_effective
  ON public.report_signatories (role_key, is_active, effective_from DESC);

REVOKE DELETE ON public.report_signatories FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.prevent_report_signatories_delete()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Records in public.report_signatories are permanent and cannot be deleted. Close effective_to and insert a new version instead.';
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_prevent_report_signatories_delete'
      AND tgrelid = 'public.report_signatories'::regclass
  ) THEN
    CREATE TRIGGER trg_prevent_report_signatories_delete
      BEFORE DELETE ON public.report_signatories
      FOR EACH ROW EXECUTE FUNCTION public.prevent_report_signatories_delete();
  END IF;
END $$;

ALTER TABLE public.report_signatories ENABLE ROW LEVEL SECURITY;

-- ONLY Director and Administration Officer can read/insert/update report_signatories.
-- Nobody else (including teachers, parents, other admins, anon) gets read access.
-- Server-side PDF & report-card rendering reads via trusted server context.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'report_signatories'
      AND policyname = 'report_signatories_select_authorized'
  ) THEN
    CREATE POLICY report_signatories_select_authorized
      ON public.report_signatories FOR SELECT
      TO authenticated
      USING (public.can_manage_result_restrictions());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'report_signatories'
      AND policyname = 'report_signatories_insert_authorized'
  ) THEN
    CREATE POLICY report_signatories_insert_authorized
      ON public.report_signatories FOR INSERT
      TO authenticated
      WITH CHECK (public.can_manage_result_restrictions());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'report_signatories'
      AND policyname = 'report_signatories_update_authorized'
  ) THEN
    CREATE POLICY report_signatories_update_authorized
      ON public.report_signatories FOR UPDATE
      TO authenticated
      USING (public.can_manage_result_restrictions())
      WITH CHECK (public.can_manage_result_restrictions());
  END IF;
END $$;

-- Seed initial 4 signatory metadata rows (idempotent: only if role_key has no rows yet)
INSERT INTO public.report_signatories (role_key, label_en, label_ar, storage_path, effective_from, is_active)
SELECT v.role_key, v.label_en, v.label_ar, v.storage_path, DATE '2026-01-01', true
FROM (
  VALUES
    ('principal',    'PRINCIPAL''S SIGNATURE',       'توقيع العميد',               'v1/signature_principal.png'),
    ('headmistress', 'HEADMISTRESS''S SIGNATURE',    'توقيع المديرة',              'v1/signature_headmistress.png'),
    ('hod_quran',    'HOD DAARUL-QUR''AN SIGNATURE', 'توقيع رئيس قسم دار القرآن',  'v1/signature_hod_quran.png'),
    ('school_stamp', 'OFFICIAL SCHOOL STAMP',        'الختم الرسمي للمدرسة',       'v1/stamp_school.png')
) AS v(role_key, label_en, label_ar, storage_path)
WHERE NOT EXISTS (
  SELECT 1 FROM public.report_signatories rs WHERE rs.role_key = v.role_key
);

-- ============================================================================
-- 5. Table: `public.report_signature_layout` (Section Mapping, Director Edit)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.report_signature_layout (
  section_key text PRIMARY KEY CHECK (section_key IN ('primary_nursery', 'secondary', 'daarul_quran')),
  left_role_key text NULL CHECK (left_role_key IS NULL OR left_role_key IN ('principal', 'headmistress', 'hod_quran')),
  right_role_key text NOT NULL DEFAULT 'principal' CHECK (right_role_key IN ('principal', 'headmistress', 'hod_quran')),
  show_stamp boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.report_signature_layout IS
  'Maps each report section (primary_nursery, secondary, daarul_quran) to its left/right signatory roles and school stamp visibility. Editable by Director only.';

REVOKE DELETE ON public.report_signature_layout FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.prevent_report_signature_layout_delete()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Records in public.report_signature_layout are permanent and cannot be deleted.';
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_prevent_report_signature_layout_delete'
      AND tgrelid = 'public.report_signature_layout'::regclass
  ) THEN
    CREATE TRIGGER trg_prevent_report_signature_layout_delete
      BEFORE DELETE ON public.report_signature_layout
      FOR EACH ROW EXECUTE FUNCTION public.prevent_report_signature_layout_delete();
  END IF;
END $$;

ALTER TABLE public.report_signature_layout ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'report_signature_layout'
      AND policyname = 'report_signature_layout_select_authorized'
  ) THEN
    CREATE POLICY report_signature_layout_select_authorized
      ON public.report_signature_layout FOR SELECT
      TO authenticated
      USING (public.can_manage_result_restrictions());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'report_signature_layout'
      AND policyname = 'report_signature_layout_insert_director'
  ) THEN
    CREATE POLICY report_signature_layout_insert_director
      ON public.report_signature_layout FOR INSERT
      TO authenticated
      WITH CHECK (public.is_director());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'report_signature_layout'
      AND policyname = 'report_signature_layout_update_director'
  ) THEN
    CREATE POLICY report_signature_layout_update_director
      ON public.report_signature_layout FOR UPDATE
      TO authenticated
      USING (public.is_director())
      WITH CHECK (public.is_director());
  END IF;
END $$;

INSERT INTO public.report_signature_layout (section_key, left_role_key, right_role_key, show_stamp)
VALUES
  ('primary_nursery', 'headmistress', 'principal', true),
  ('secondary',       NULL,           'principal', true),
  ('daarul_quran',    'hod_quran',    'principal', true)
ON CONFLICT (section_key) DO NOTHING;
