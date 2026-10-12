-- Migration 005: Auth & Profiles Provisioning
-- Handles automatic profile creation upon user creation in auth.users,
-- syncing role to JWT app_metadata for fast RLS checks, and checking initial setup.

-- 1. Helper to check if the school system needs initial admin provisioning
CREATE OR REPLACE FUNCTION public.is_initial_setup_required()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT NOT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'admin');
$$;

GRANT EXECUTE ON FUNCTION public.is_initial_setup_required() TO anon, authenticated, service_role;

-- 2. Trigger function to handle new auth.users insertion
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

  -- Determine role:
  -- If no admin exists in the system, this user is provisioned as the initial Director/Admin
  IF v_admin_count = 0 THEN
    v_role := 'admin';
    v_full_name := coalesce(new.raw_user_meta_data->>'full_name', 'Initial Administrator');
    v_job_title := coalesce(new.raw_user_meta_data->>'job_title', 'Director');
    v_section_scope := NULL;
  ELSE
    -- Subsequent users: respect metadata passed during provisioning, default to teacher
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
      WHEN new.raw_user_meta_data->>'section_scope' IN ('primary', 'secondary') 
      THEN (new.raw_user_meta_data->>'section_scope')::public.admin_section_scope 
      ELSE NULL 
    END;
  END IF;

  -- Insert or update profile
  INSERT INTO public.profiles (id, role, full_name, job_title, section_scope)
  VALUES (new.id, v_role, v_full_name, v_job_title, v_section_scope)
  ON CONFLICT (id) DO UPDATE SET
    role = EXCLUDED.role,
    full_name = EXCLUDED.full_name,
    job_title = EXCLUDED.job_title,
    section_scope = EXCLUDED.section_scope;

  -- Sync role to raw_app_meta_data so it appears in the JWT claims (app_metadata.role)
  UPDATE auth.users
  SET raw_app_meta_data = jsonb_set(
    coalesce(raw_app_meta_data, '{}'::jsonb),
    '{role}',
    to_jsonb(v_role::text)
  )
  WHERE id = new.id;

  RETURN new;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Trigger to sync app_metadata if a profile's role is updated
CREATE OR REPLACE FUNCTION public.handle_profile_role_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    UPDATE auth.users
    SET raw_app_meta_data = jsonb_set(
      coalesce(raw_app_meta_data, '{}'::jsonb),
      '{role}',
      to_jsonb(NEW.role::text)
    )
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_profile_role_updated
  AFTER UPDATE OF role ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_profile_role_update();
