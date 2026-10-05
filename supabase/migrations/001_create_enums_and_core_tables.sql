-- Migration: create_enums_and_core_tables
-- Creates all enum types, then profiles, sessions, and terms tables with RLS.

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE public.academic_section AS ENUM ('primary', 'jss', 'sss');

CREATE TYPE public.admin_section_scope AS ENUM ('primary', 'secondary');

CREATE TYPE public.user_role AS ENUM ('admin', 'teacher', 'parent');

CREATE TYPE public.attendance_status AS ENUM ('present', 'absent', 'late', 'excused');

CREATE TYPE public.term_status AS ENUM ('scores_pending', 'scores_complete', 'published');

CREATE TYPE public.term_name AS ENUM ('first', 'second', 'third');

-- ============================================================
-- profiles
-- ============================================================

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.user_role NOT NULL,
  job_title text,
  section_scope public.admin_section_scope, -- nullable; NULL = full access for admins
  full_name text NOT NULL,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN public.profiles.section_scope IS
  'Only meaningful for role=admin. NULL means full access across all sections. '
  '''primary'' restricts to primary-section data. '
  '''secondary'' restricts to jss+sss data.';

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Helper function to check if user is admin without triggering RLS recursion
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Users can read their own profile
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (auth.uid() = id);

-- Admins can read all profiles
CREATE POLICY profiles_select_admin ON public.profiles
  FOR SELECT USING (public.is_admin());

-- Admins can update all profiles
CREATE POLICY profiles_update_admin ON public.profiles
  FOR UPDATE USING (public.is_admin());

-- Admins can insert profiles (for provisioning users)
CREATE POLICY profiles_insert_admin ON public.profiles
  FOR INSERT WITH CHECK (public.is_admin());

-- ============================================================
-- sessions (academic sessions like "2026/2027")
-- ============================================================

CREATE TABLE public.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL UNIQUE,
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Ensure at most one session is marked current
CREATE UNIQUE INDEX sessions_single_current
  ON public.sessions (is_current) WHERE is_current = true;

ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read sessions
CREATE POLICY sessions_select_authenticated ON public.sessions
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Only admins can insert/update sessions
CREATE POLICY sessions_insert_admin ON public.sessions
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY sessions_update_admin ON public.sessions
  FOR UPDATE USING (public.is_admin());

-- ============================================================
-- terms
-- ============================================================

CREATE TABLE public.terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id),
  name public.term_name NOT NULL,
  starts_on date,
  ends_on date,
  UNIQUE (session_id, name)
);

ALTER TABLE public.terms ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read terms
CREATE POLICY terms_select_authenticated ON public.terms
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Only admins can insert/update terms
CREATE POLICY terms_insert_admin ON public.terms
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY terms_update_admin ON public.terms
  FOR UPDATE USING (public.is_admin());

-- Default schema grants for Supabase roles
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO postgres, anon, authenticated, service_role;

