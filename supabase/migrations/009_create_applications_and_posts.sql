-- Migration 009: Admissions Applications, Public News/Events, and SEO Foundation
-- Enables public unauthenticated admission submissions with atomic reference generation
-- and dynamic posts table for News/Blog (ISR)

-- 1. Applications Table
CREATE TABLE IF NOT EXISTS public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_number text UNIQUE NOT NULL,
  student_full_name text NOT NULL,
  date_of_birth date NOT NULL,
  gender text NOT NULL CHECK (gender IN ('male', 'female')),
  applying_for_section public.academic_section NOT NULL,
  applying_for_grade text NOT NULL,
  parent_full_name text NOT NULL,
  parent_phone text NOT NULL,
  parent_email text,
  residential_address text NOT NULL,
  previous_school text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'admitted', 'rejected')),
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Application Counters Table (Atomic Sequence per Year)
CREATE TABLE IF NOT EXISTS public.application_counters (
  application_year int PRIMARY KEY,
  last_sequence int NOT NULL DEFAULT 0
);

-- 3. Atomic Reference Generator Function: APP/<year>/<0001-9999>
CREATE OR REPLACE FUNCTION public.generate_application_reference(p_year int)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_seq int;
  v_ref text;
BEGIN
  INSERT INTO public.application_counters (application_year, last_sequence)
  VALUES (p_year, 1)
  ON CONFLICT (application_year) DO UPDATE
  SET last_sequence = public.application_counters.last_sequence + 1
  RETURNING last_sequence INTO v_seq;

  v_ref := 'APP/' || p_year::text || '/' || lpad(v_seq::text, 4, '0');
  RETURN v_ref;
END;
$$;

-- 4. Status Lookup Function (Safe Unauthenticated Query)
CREATE OR REPLACE FUNCTION public.get_application_status(
  p_reference_number text,
  p_parent_phone text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result json;
BEGIN
  SELECT json_build_object(
    'reference_number', reference_number,
    'student_full_name', student_full_name,
    'applying_for_grade', applying_for_grade,
    'applying_for_section', applying_for_section,
    'status', status,
    'admin_notes', admin_notes,
    'created_at', created_at
  ) INTO v_result
  FROM public.applications
  WHERE upper(trim(reference_number)) = upper(trim(p_reference_number))
    AND (
      trim(parent_phone) = trim(p_parent_phone)
      OR replace(replace(parent_phone, ' ', ''), '-', '') = replace(replace(p_parent_phone, ' ', ''), '-', '')
    )
  LIMIT 1;

  RETURN v_result;
END;
$$;

-- 5. News / Posts Table (for ISR News, Announcements & Events)
CREATE TABLE IF NOT EXISTS public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text UNIQUE NOT NULL,
  summary text NOT NULL,
  content text NOT NULL,
  category text NOT NULL DEFAULT 'news' CHECK (category IN ('announcement', 'event', 'achievement', 'news')),
  cover_image text,
  published_at timestamptz NOT NULL DEFAULT now(),
  is_published boolean NOT NULL DEFAULT true,
  author_id uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Enable RLS on both tables
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_counters ENABLE ROW LEVEL SECURITY;

-- 7. Applications RLS Policies:
-- Anonymous and authenticated can INSERT their application
CREATE POLICY applications_insert_public ON public.applications
  FOR INSERT
  WITH CHECK (true);

-- Admins can read all applications
CREATE POLICY applications_select_admin ON public.applications
  FOR SELECT
  USING (public.is_admin());

-- Admins can update applications (e.g. status, admin_notes)
CREATE POLICY applications_update_admin ON public.applications
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Admins can delete applications
CREATE POLICY applications_delete_admin ON public.applications
  FOR DELETE
  USING (public.is_admin());

-- 8. Posts RLS Policies:
-- Everyone can read published posts
CREATE POLICY posts_select_public ON public.posts
  FOR SELECT
  USING (is_published = true OR public.is_admin());

-- Admins can manage all posts
CREATE POLICY posts_insert_admin ON public.posts
  FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY posts_update_admin ON public.posts
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY posts_delete_admin ON public.posts
  FOR DELETE
  USING (public.is_admin());

-- 9. Grants
GRANT ALL ON TABLE public.applications TO authenticated, service_role;
GRANT INSERT ON TABLE public.applications TO anon;
GRANT ALL ON TABLE public.posts TO authenticated, service_role;
GRANT SELECT ON TABLE public.posts TO anon;
GRANT EXECUTE ON FUNCTION public.generate_application_reference(int) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_application_status(text, text) TO anon, authenticated, service_role;

-- 10. Seed Initial Marketing News & Milestones (if table is empty)
INSERT INTO public.posts (title, slug, summary, content, category, published_at, is_published)
VALUES
(
  'Al-Mu’minun Celebrates the Graduation of 9 Qur’an Memorizers (Huffaz)',
  'graduation-of-9-quran-memorizers',
  'In a historic milestone for Islamic education in Suleja, Al-Mu’minun International Academy honored nine outstanding students who successfully completed full memorization of the Holy Qur’an.',
  'Praise be to Allah, the Lord of all creation. Al-Mu’minun International Academy proudly hosted its grand Tahfeez graduation ceremony celebrating the milestone achievement of nine young scholars who memorized the complete Qur’an (30 Ajza’).\n\nThe event, held at Markaz Al-Mu’mineen campus, brought together parents, community elders, Islamic scholars, and dignitaries across Niger State and Abuja. Director Alhaji Yusuf Abdussalam Jabratah commended the dedication of both students and instructors, emphasizing that true knowledge is built upon piety (حيث يُبنى العلم على تقوى الله) and adherence to the Sunnah upon the understanding of the righteous predecessors.\n\nOur integrated Tahfeez curriculum pairs daily memorization and Tajweed review with rigorous Western education in mathematics, sciences, and literacy.',
  'achievement',
  now() - interval '14 days',
  true
),
(
  'Admissions Now Open for the 2026/2027 Academic Session',
  'admissions-open-2026-2027',
  'Enrollment is now officially open for Nursery, Primary, Junior Secondary (JSS), and Senior Secondary (SSS) classes. Explore our dual-curriculum advantage.',
  'Al-Mu’minun International Academy announces the commencement of admission intake for the 2026/2027 academic session.\n\nWe provide a balanced educational foundation combining the Nigerian National Curriculum with comprehensive Islamic and Arabic studies. Facilities include dedicated science laboratories, a state-of-the-art computer center, a tranquil Mosque arena, well-equipped sports grounds, and secure hostels for boarding students.\n\nParents may apply online through our digital portal or visit the school campus at Angwan Gwari New Site, Kwamba, Suleja.',
  'announcement',
  now() - interval '5 days',
  true
),
(
  'JET and Press Club Launch Annual Science & Creative Exhibition',
  'jet-press-club-annual-exhibition',
  'Students across JSS and Primary sections demonstrated innovative working models in renewable energy, robotics, and bilingual journalism.',
  'The Junior Engineers, Technicians, and Scientists (JET) Club alongside the Press Club held their annual creative exhibition this week. Highlights included student-built irrigation systems, solar light prototypes, and the launch of the Academy’s bilingual student newsletter written in English and Arabic.',
  'event',
  now() - interval '2 days',
  true
)
ON CONFLICT (slug) DO NOTHING;
