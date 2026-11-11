-- Migration 012: Separate JSS and SSS Default Subject Offerings & Seed Complete Catalog
-- Fixes migration 006 where SSS received the exact same 25 subjects as JSS.
-- Aligned to official Al-Muminun physical report sheet templates:
--   * Master Catalog: 43 unique subjects
--   * Primary: 20 subjects (Total Obtainable: 2000)
--   * JSS: 25 subjects (Total Obtainable: 2500)
--   * SSS: 28 subjects (27-row official SSS sheet + Al-Qira'ah & Tafsir both included; Total Obtainable: 2800)

-- 1. Fix spelling typo from migration 006 ('Uluwul Qur''an' -> 'Ulumul Qur''an')
UPDATE public.subjects
SET name = 'Ulumul Qur''an'
WHERE abbreviation = 'ULQ'
  AND name = 'Uluwul Qur''an';

-- 2. Remove or deactivate JSS-only subjects that were erroneously seeded into SSS
DELETE FROM public.section_subjects AS ss
USING public.subjects AS sub
WHERE ss.subject_id = sub.id
  AND ss.academic_section = 'sss'
  AND sub.abbreviation IN ('AZK', 'TAB', 'BSC', 'BTC', 'CCA', 'SOC', 'BUS')
  AND NOT EXISTS (
    SELECT 1 FROM public.teacher_subject_assignments tsa WHERE tsa.section_subject_id = ss.id
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.student_subject_enrollments sse WHERE sse.section_subject_id = ss.id
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.subject_scores sc WHERE sc.section_subject_id = ss.id
  );

UPDATE public.section_subjects AS ss
SET is_active = false
FROM public.subjects AS sub
WHERE ss.subject_id = sub.id
  AND ss.academic_section = 'sss'
  AND sub.abbreviation IN ('AZK', 'TAB', 'BSC', 'BTC', 'CCA', 'SOC', 'BUS')
  AND ss.is_active = true;

-- 3. Replace seed_default_catalog_and_offerings() with accurate Primary (20), JSS (25), and SSS (28) offerings
CREATE OR REPLACE FUNCTION public.seed_default_catalog_and_offerings()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_sub_id uuid;
  v_inserted_subjects int := 0;
  v_inserted_offerings int := 0;
  v_rec record;
BEGIN
  IF NOT (public.is_admin() OR coalesce((auth.jwt() ->> 'role'), '') = 'service_role') THEN
    RAISE EXCEPTION 'Only administrators can seed catalog subjects.';
  END IF;

  -- Correct historical typo if pre-existing
  UPDATE public.subjects
  SET name = 'Ulumul Qur''an'
  WHERE abbreviation = 'ULQ'
    AND name = 'Uluwul Qur''an';

  -- Master catalog list (43 unique subjects across Primary, JSS, and SSS)
  FOR v_rec IN
    SELECT * FROM (VALUES
      ('Glorious Qur''an', 'QUR'),
      ('Hadith', 'HAD'),
      ('Tawheed', 'TWD'),
      ('Al-Adad', 'ADD'),
      ('Arabic Language', 'ARB'),
      ('Azkaar', 'AZK'),
      ('Al-Khaatu', 'KHT'),
      ('Al-Qira''ah', 'QIR'),
      ('English Language', 'ENG'),
      ('Mathematics', 'MTH'),
      ('Verbal Reasoning', 'VRB'),
      ('Quantitative Reasoning', 'QTR'),
      ('Civic Education', 'CIV'),
      ('Literacy', 'LIT'),
      ('Poem & Rhymes', 'POE'),
      ('Computer Science', 'COM'),
      ('At-Tahbeer', 'TAH'),
      ('Islamic Studies', 'ISL'),
      ('Drawing', 'DRW'),
      ('Social Studies', 'SOC'),
      ('Al-Mahfuzor', 'MAH'),
      ('Fiqh', 'FIQ'),
      ('Al-Imlah', 'IML'),
      ('Tafsir', 'TAF'),
      ('Ta''beer', 'TAB'),
      ('Nahwu', 'NAH'),
      ('Basic Science', 'BSC'),
      ('Basic Technology', 'BTC'),
      ('Ulumul Qur''an', 'ULQ'),
      ('C.C.A', 'CCA'),
      ('Agricultural Science', 'AGR'),
      ('Business Studies', 'BUS'),
      ('Reading', 'RDG'),
      ('Morphology', 'MRP'),
      ('Balaga', 'BAL'),
      ('Government', 'GOV'),
      ('Literature in English', 'LEN'),
      ('Arabic Literature', 'ARL'),
      ('Biology', 'BIO'),
      ('Economics', 'ECO'),
      ('Physics', 'PHY'),
      ('Chemistry', 'CHM'),
      ('Commerce', 'CMR')
    ) AS t(name, abbreviation)
  LOOP
    INSERT INTO public.subjects (name, abbreviation, created_by)
    VALUES (v_rec.name, v_rec.abbreviation, v_admin_id)
    ON CONFLICT (abbreviation) DO NOTHING;
    IF FOUND THEN
      v_inserted_subjects := v_inserted_subjects + 1;
    END IF;
  END LOOP;

  -- Per-section offerings: 20 Primary, 25 JSS, 28 SSS
  FOR v_rec IN
    SELECT s.section::public.academic_section AS academic_section, u.abbr
    FROM (VALUES
      (
        'primary',
        ARRAY[
          'QUR','HAD','TWD','ADD','ARB','AZK','KHT','QIR','ENG','MTH',
          'VRB','QTR','CIV','LIT','POE','COM','TAH','ISL','DRW','SOC'
        ]
      ),
      (
        'jss',
        ARRAY[
          'QUR','HAD','TWD','ADD','MAH','AZK','QIR','FIQ','IML','TAF',
          'TAB','NAH','ENG','MTH','CIV','BSC','BTC','COM','ULQ','ISL',
          'CCA','AGR','SOC','BUS','RDG'
        ]
      ),
      (
        'sss',
        ARRAY[
          'QUR','HAD','TWD','ADD','MAH','FIQ','IML','QIR','TAF','NAH',
          'ENG','MTH','CIV','MRP','BAL','GOV','ULQ','LEN','ARL','BIO',
          'ECO','COM','PHY','CHM','CMR','AGR','RDG','ISL'
        ]
      )
    ) AS s(section, abbrs)
    CROSS JOIN LATERAL unnest(s.abbrs) WITH ORDINALITY AS u(abbr, ord)
    ORDER BY s.section, u.ord
  LOOP
    SELECT id INTO v_sub_id FROM public.subjects WHERE abbreviation = v_rec.abbr;
    IF v_sub_id IS NOT NULL THEN
      INSERT INTO public.section_subjects (academic_section, subject_id, selected_by)
      VALUES (v_rec.academic_section, v_sub_id, v_admin_id)
      ON CONFLICT (academic_section, subject_id) DO NOTHING;
      IF FOUND THEN
        v_inserted_offerings := v_inserted_offerings + 1;
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'subjects_inserted', v_inserted_subjects,
    'offerings_inserted', v_inserted_offerings
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_default_catalog_and_offerings() TO authenticated;

