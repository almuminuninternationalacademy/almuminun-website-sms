-- DESTRUCTIVE: NO
-- Migration 025: Daarul-Qur'an Hifz Term Records (`hifz_term_records`),
--                Canonical School Settings (`school_settings`),
--                and Daarul-Qur'an `scores_complete` Gate.
-- Additive & idempotent migration. Safe on populated production tables.

-- ============================================================================
-- 1. Canonical School Identity Settings (`public.school_settings`)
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

INSERT INTO public.school_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

REVOKE DELETE ON public.school_settings FROM anon, authenticated;
ALTER TABLE public.school_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'school_settings' AND policyname = 'school_settings_select_all'
  ) THEN
    CREATE POLICY school_settings_select_all
      ON public.school_settings FOR SELECT
      TO anon, authenticated
      USING (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'school_settings' AND policyname = 'school_settings_update_director'
  ) THEN
    CREATE POLICY school_settings_update_director
      ON public.school_settings FOR UPDATE
      TO authenticated
      USING (public.can_manage_result_restrictions())
      WITH CHECK (public.can_manage_result_restrictions());
  END IF;
END $$;

-- ============================================================================
-- 2. Table: public.hifz_term_records (Permanent, No DELETE)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.hifz_term_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id),
  term_id uuid NOT NULL REFERENCES public.terms(id),
  progress_unit text NOT NULL DEFAULT 'hizb',
  -- Hizb mode (quarters / rub': 0..240; 1 Hizb = 4 quarters, 1 Juz = 8 quarters)
  hifz_start_rub smallint,
  hifz_end_rub smallint,
  term_target_rub smallint,
  next_term_target_rub smallint,
  -- Surah mode (complete Surahs memorized: 0..114)
  surah_start_count smallint,
  surah_end_count smallint,
  term_target_surah smallint,
  next_term_target_surah smallint,
  -- Portion & Revision
  portion_from text,
  portion_to text,
  revision_from text,
  revision_to text,
  -- Qualitative ratings (matches school 5-tier remark scale)
  retention text,
  muroja_consistency text,
  fluency text,
  adab text,
  hifz_remark text,
  -- Resumption test (entered next term to feed muroja_consistency review)
  resumption_test_result text,
  resumption_test_rating text,
  -- Submission & audit metadata
  submitted_at timestamptz,
  submitted_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hifz_term_records_student_term_unique UNIQUE (student_id, term_id),
  CONSTRAINT hifz_progress_unit_check CHECK (progress_unit IN ('hizb', 'surah')),
  CONSTRAINT hifz_rub_bounds_check CHECK (
    (progress_unit <> 'hizb') OR (
      hifz_start_rub IS NOT NULL AND hifz_end_rub IS NOT NULL
      AND hifz_start_rub >= 0 AND hifz_start_rub <= 240
      AND hifz_end_rub >= 0 AND hifz_end_rub <= 240
      AND hifz_end_rub >= hifz_start_rub
    )
  ),
  CONSTRAINT hifz_surah_bounds_check CHECK (
    (progress_unit <> 'surah') OR (
      surah_start_count IS NOT NULL AND surah_end_count IS NOT NULL
      AND surah_start_count >= 0 AND surah_start_count <= 114
      AND surah_end_count >= 0 AND surah_end_count <= 114
      AND surah_end_count >= surah_start_count
    )
  ),
  CONSTRAINT hifz_target_rub_check CHECK (
    (term_target_rub IS NULL OR (term_target_rub >= 0 AND term_target_rub <= 240))
    AND (next_term_target_rub IS NULL OR (next_term_target_rub >= 0 AND next_term_target_rub <= 240))
  ),
  CONSTRAINT hifz_target_surah_check CHECK (
    (term_target_surah IS NULL OR (term_target_surah >= 0 AND term_target_surah <= 114))
    AND (next_term_target_surah IS NULL OR (next_term_target_surah >= 0 AND next_term_target_surah <= 114))
  ),
  CONSTRAINT hifz_portion_required_when_progressed_check CHECK (
    (
      (progress_unit = 'hizb' AND coalesce(hifz_end_rub, 0) = coalesce(hifz_start_rub, 0))
      OR (progress_unit = 'surah' AND coalesce(surah_end_count, 0) = coalesce(surah_start_count, 0))
    )
    OR (
      portion_from IS NOT NULL AND btrim(portion_from) <> ''
      AND portion_to IS NOT NULL AND btrim(portion_to) <> ''
    )
  ),
  CONSTRAINT hifz_ratings_scale_check CHECK (
    (retention IS NULL OR retention IN ('EXCELLENT', 'V.GOOD', 'GOOD', 'FAIR', 'POOR'))
    AND (muroja_consistency IS NULL OR muroja_consistency IN ('EXCELLENT', 'V.GOOD', 'GOOD', 'FAIR', 'POOR'))
    AND (fluency IS NULL OR fluency IN ('EXCELLENT', 'V.GOOD', 'GOOD', 'FAIR', 'POOR'))
    AND (adab IS NULL OR adab IN ('EXCELLENT', 'V.GOOD', 'GOOD', 'FAIR', 'POOR'))
    AND (resumption_test_rating IS NULL OR resumption_test_rating IN ('EXCELLENT', 'V.GOOD', 'GOOD', 'FAIR', 'POOR'))
  ),
  CONSTRAINT hifz_remark_length_check CHECK (
    hifz_remark IS NULL OR char_length(hifz_remark) <= 300
  )
);

COMMENT ON TABLE public.hifz_term_records IS
  'Per-student, per-term Daarul-Qur''an memorization progress (Hizb/quarter or Surah mode). Descriptive only; permanent record with no DELETE.';

CREATE INDEX IF NOT EXISTS idx_hifz_term_records_term_student
  ON public.hifz_term_records (term_id, student_id);

CREATE INDEX IF NOT EXISTS idx_hifz_term_records_student_created
  ON public.hifz_term_records (student_id, created_at DESC);

-- Hard no-delete guards
REVOKE DELETE ON public.hifz_term_records FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.prevent_hifz_term_records_delete()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Records in public.hifz_term_records are permanent and cannot be deleted.';
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_prevent_hifz_term_records_delete'
      AND tgrelid = 'public.hifz_term_records'::regclass
  ) THEN
    CREATE TRIGGER trg_prevent_hifz_term_records_delete
      BEFORE DELETE ON public.hifz_term_records
      FOR EACH ROW EXECUTE FUNCTION public.prevent_hifz_term_records_delete();
  END IF;
END $$;

-- ============================================================================
-- 3. RLS Policies on public.hifz_term_records
-- ============================================================================
ALTER TABLE public.hifz_term_records ENABLE ROW LEVEL SECURITY;

-- Admins: read scoped by section
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'hifz_term_records' AND policyname = 'hifz_select_admin'
  ) THEN
    CREATE POLICY hifz_select_admin
      ON public.hifz_term_records FOR SELECT
      USING (
        public.is_admin()
        AND EXISTS (
          SELECT 1 FROM public.students s
          LEFT JOIN public.classes c ON c.id = s.class_id
          WHERE s.id = hifz_term_records.student_id
            AND (c.id IS NULL OR public.admin_can_access_section(c.academic_section))
        )
      );
  END IF;
END $$;

-- Form Master: read records for students in their assigned Daarul-Qur'an class
-- (across terms so previous term opening balance can be read cleanly)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'hifz_term_records' AND policyname = 'hifz_select_form_master'
  ) THEN
    CREATE POLICY hifz_select_form_master
      ON public.hifz_term_records FOR SELECT
      USING (
        EXISTS (
          SELECT 1
          FROM public.students s
          JOIN public.classes c ON c.id = s.class_id
          JOIN public.class_teachers ct ON ct.class_id = c.id
          WHERE s.id = hifz_term_records.student_id
            AND c.academic_section = 'daarul_quran'
            AND ct.teacher_id = auth.uid()
        )
      );
  END IF;
END $$;

-- Parents: read ONLY for linked students, ONLY when published, AND ONLY when NOT fee-restricted
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'hifz_term_records' AND policyname = 'hifz_select_parent'
  ) THEN
    CREATE POLICY hifz_select_parent
      ON public.hifz_term_records FOR SELECT
      USING (
        EXISTS (
          SELECT 1
          FROM public.parent_students ps
          JOIN public.students s ON s.id = ps.student_id
          JOIN public.class_term_status cts
            ON cts.class_id = s.class_id AND cts.term_id = hifz_term_records.term_id
          WHERE ps.student_id = hifz_term_records.student_id
            AND ps.parent_id = auth.uid()
            AND cts.status = 'published'
        )
        AND NOT public.is_result_restricted(student_id, term_id)
      );
  END IF;
END $$;

-- Admins (Director, Administration Officer, or Daarul-Qur'an-scoped admin): insert & update anytime
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'hifz_term_records' AND policyname = 'hifz_insert_admin'
  ) THEN
    CREATE POLICY hifz_insert_admin
      ON public.hifz_term_records FOR INSERT
      WITH CHECK (
        public.is_admin()
        AND EXISTS (
          SELECT 1 FROM public.students s
          JOIN public.classes c ON c.id = s.class_id
          WHERE s.id = hifz_term_records.student_id
            AND c.academic_section = 'daarul_quran'
            AND (
              public.can_manage_result_restrictions()
              OR public.admin_can_access_section(c.academic_section)
            )
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'hifz_term_records' AND policyname = 'hifz_update_admin'
  ) THEN
    CREATE POLICY hifz_update_admin
      ON public.hifz_term_records FOR UPDATE
      USING (
        public.is_admin()
        AND EXISTS (
          SELECT 1 FROM public.students s
          JOIN public.classes c ON c.id = s.class_id
          WHERE s.id = hifz_term_records.student_id
            AND c.academic_section = 'daarul_quran'
            AND (
              public.can_manage_result_restrictions()
              OR public.admin_can_access_section(c.academic_section)
            )
        )
      )
      WITH CHECK (
        public.is_admin()
        AND EXISTS (
          SELECT 1 FROM public.students s
          JOIN public.classes c ON c.id = s.class_id
          WHERE s.id = hifz_term_records.student_id
            AND c.academic_section = 'daarul_quran'
            AND (
              public.can_manage_result_restrictions()
              OR public.admin_can_access_section(c.academic_section)
            )
        )
      );
  END IF;
END $$;

-- Form Master: insert & update for their assigned Daarul-Qur'an class ONLY while unlocked & unpublished
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'hifz_term_records' AND policyname = 'hifz_insert_form_master'
  ) THEN
    CREATE POLICY hifz_insert_form_master
      ON public.hifz_term_records FOR INSERT
      WITH CHECK (
        submitted_at IS NULL
        AND EXISTS (
          SELECT 1
          FROM public.students s
          JOIN public.classes c ON c.id = s.class_id
          JOIN public.class_teachers ct
            ON ct.class_id = c.id AND ct.term_id = hifz_term_records.term_id
          LEFT JOIN public.class_term_status cts
            ON cts.class_id = c.id AND cts.term_id = hifz_term_records.term_id
          WHERE s.id = hifz_term_records.student_id
            AND c.academic_section = 'daarul_quran'
            AND ct.teacher_id = auth.uid()
            AND coalesce(cts.status::text, 'scores_pending') <> 'published'
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'hifz_term_records' AND policyname = 'hifz_update_form_master'
  ) THEN
    CREATE POLICY hifz_update_form_master
      ON public.hifz_term_records FOR UPDATE
      USING (
        submitted_at IS NULL
        AND EXISTS (
          SELECT 1
          FROM public.students s
          JOIN public.classes c ON c.id = s.class_id
          JOIN public.class_teachers ct
            ON ct.class_id = c.id AND ct.term_id = hifz_term_records.term_id
          LEFT JOIN public.class_term_status cts
            ON cts.class_id = c.id AND cts.term_id = hifz_term_records.term_id
          WHERE s.id = hifz_term_records.student_id
            AND c.academic_section = 'daarul_quran'
            AND ct.teacher_id = auth.uid()
            AND coalesce(cts.status::text, 'scores_pending') <> 'published'
        )
      )
      WITH CHECK (
        submitted_at IS NULL
      );
  END IF;
END $$;

-- ============================================================================
-- 4. Daarul-Qur'an `scores_complete` Gate + Hifz Submit / Reopen RPCs
-- ============================================================================

-- Returns TRUE for all non-Daarul-Qur'an classes.
-- For Daarul-Qur'an classes, returns TRUE only when EVERY active student in the
-- class has a submitted hifz_term_records row for p_term_id.
CREATE OR REPLACE FUNCTION public.class_hifz_is_complete(
  p_class_id uuid,
  p_term_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    CASE
      WHEN (SELECT academic_section FROM public.classes WHERE id = p_class_id) <> 'daarul_quran'
        THEN true
      ELSE NOT EXISTS (
        SELECT 1
        FROM public.students s
        WHERE s.class_id = p_class_id
          AND s.status = 'active'
          AND NOT EXISTS (
            SELECT 1
            FROM public.hifz_term_records h
            WHERE h.student_id = s.id
              AND h.term_id = p_term_id
              AND h.submitted_at IS NOT NULL
          )
      )
    END;
$$;

REVOKE ALL ON FUNCTION public.class_hifz_is_complete(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.class_hifz_is_complete(uuid, uuid) TO authenticated;

-- Update submit_subject_scores so Daarul-Qur'an classes only auto-advance to
-- 'scores_complete' once BOTH all subject scores AND all active hifz records
-- are submitted. Primary/JSS/SSS are completely unaffected.
CREATE OR REPLACE FUNCTION public.submit_subject_scores(
  p_assignment_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_assignment record;
  v_missing_count int;
  v_term_status public.term_status;
BEGIN
  SELECT * INTO v_assignment
  FROM public.teacher_subject_assignments
  WHERE id = p_assignment_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subject assignment not found.';
  END IF;

  IF NOT public.is_admin() AND v_assignment.teacher_id <> auth.uid() THEN
    RAISE EXCEPTION 'Unauthorized: only the assigned teacher or an admin can submit scores.';
  END IF;

  IF v_assignment.is_submitted THEN
    RAISE EXCEPTION 'Scores for this subject have already been submitted.';
  END IF;

  SELECT status INTO v_term_status
  FROM public.class_term_status
  WHERE class_id = v_assignment.class_id AND term_id = v_assignment.term_id;

  IF v_term_status = 'published' THEN
    RAISE EXCEPTION 'Cannot submit scores: class results are already published.';
  END IF;

  SELECT count(*) INTO v_missing_count
  FROM public.student_subject_enrollments sse
  JOIN public.students s ON s.id = sse.student_id
  LEFT JOIN public.subject_scores ss
    ON ss.student_id = sse.student_id
    AND ss.section_subject_id = sse.section_subject_id
    AND ss.term_id = sse.term_id
  WHERE sse.section_subject_id = v_assignment.section_subject_id
    AND sse.class_id = v_assignment.class_id
    AND sse.term_id = v_assignment.term_id
    AND sse.is_active = true
    AND s.status = 'active'
    AND (ss.ca1 IS NULL OR ss.ca2 IS NULL OR ss.exam IS NULL);

  IF v_missing_count > 0 THEN
    RAISE EXCEPTION 'Cannot submit: % active student(s) have incomplete CA1, CA2, or Exam scores.', v_missing_count;
  END IF;

  UPDATE public.teacher_subject_assignments
  SET is_submitted = true, submitted_at = now(), submitted_by = auth.uid()
  WHERE id = p_assignment_id;

  IF NOT EXISTS (
    SELECT 1 FROM public.teacher_subject_assignments
    WHERE class_id = v_assignment.class_id
      AND term_id = v_assignment.term_id
      AND is_submitted = false
  ) AND public.class_hifz_is_complete(v_assignment.class_id, v_assignment.term_id) THEN
    INSERT INTO public.class_term_status (class_id, term_id, status)
    VALUES (v_assignment.class_id, v_assignment.term_id, 'scores_complete')
    ON CONFLICT (class_id, term_id) DO UPDATE
    SET status = 'scores_complete'
    WHERE class_term_status.status <> 'published';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_subject_scores(uuid) TO authenticated;

-- Submit & lock all active students' Hifz records for a Daarul-Qur'an class & term.
CREATE OR REPLACE FUNCTION public.submit_class_hifz_records(
  p_class_id uuid,
  p_term_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_section public.academic_section;
  v_term_status public.term_status;
  v_missing_count int;
  v_updated_count int;
BEGIN
  SELECT academic_section INTO v_section
  FROM public.classes
  WHERE id = p_class_id;

  IF NOT FOUND OR v_section <> 'daarul_quran' THEN
    RAISE EXCEPTION 'Hifz submission is only applicable to Daarul-Qur''an classes.';
  END IF;

  IF NOT public.is_admin() AND NOT EXISTS (
    SELECT 1 FROM public.class_teachers
    WHERE class_id = p_class_id AND term_id = p_term_id AND teacher_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Unauthorized: only the assigned Form Master or an admin can submit Hifz records.';
  END IF;

  SELECT status INTO v_term_status
  FROM public.class_term_status
  WHERE class_id = p_class_id AND term_id = p_term_id;

  IF v_term_status = 'published' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Cannot submit Hifz records after class results are published.';
  END IF;

  -- Every active student must have a complete record (ratings + valid progress)
  SELECT count(*) INTO v_missing_count
  FROM public.students s
  LEFT JOIN public.hifz_term_records h
    ON h.student_id = s.id AND h.term_id = p_term_id
  WHERE s.class_id = p_class_id
    AND s.status = 'active'
    AND (
      h.id IS NULL
      OR h.retention IS NULL
      OR h.muroja_consistency IS NULL
      OR h.fluency IS NULL
      OR h.adab IS NULL
    );

  IF v_missing_count > 0 THEN
    RAISE EXCEPTION 'Cannot submit Hifz records: % active student(s) have incomplete memorization data or ratings.', v_missing_count;
  END IF;

  UPDATE public.hifz_term_records h
  SET
    submitted_at = now(),
    submitted_by = auth.uid(),
    updated_at = now(),
    updated_by = auth.uid()
  FROM public.students s
  WHERE h.student_id = s.id
    AND s.class_id = p_class_id
    AND s.status = 'active'
    AND h.term_id = p_term_id;

  GET DIAGNOSTICS v_updated_count = ROW_COUNT;

  -- Auto-advance class_term_status if all subject assignments are already submitted
  IF EXISTS (
    SELECT 1 FROM public.teacher_subject_assignments
    WHERE class_id = p_class_id AND term_id = p_term_id
  ) AND NOT EXISTS (
    SELECT 1 FROM public.teacher_subject_assignments
    WHERE class_id = p_class_id AND term_id = p_term_id AND is_submitted = false
  ) THEN
    INSERT INTO public.class_term_status (class_id, term_id, status)
    VALUES (p_class_id, p_term_id, 'scores_complete')
    ON CONFLICT (class_id, term_id) DO UPDATE
    SET status = 'scores_complete'
    WHERE class_term_status.status <> 'published';
  END IF;

  RETURN jsonb_build_object('submitted_count', v_updated_count);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_class_hifz_records(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_class_hifz_records(uuid, uuid) TO authenticated;

-- Admin reopen of Hifz records for a Daarul-Qur'an class & term
CREATE OR REPLACE FUNCTION public.reopen_class_hifz_records(
  p_class_id uuid,
  p_term_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: only an administrator can reopen Hifz records.';
  END IF;

  UPDATE public.hifz_term_records h
  SET submitted_at = NULL, submitted_by = NULL, updated_at = now(), updated_by = auth.uid()
  FROM public.students s
  WHERE h.student_id = s.id
    AND s.class_id = p_class_id
    AND h.term_id = p_term_id;

  UPDATE public.class_term_status
  SET status = 'scores_pending'
  WHERE class_id = p_class_id
    AND term_id = p_term_id
    AND status IN ('scores_complete', 'published');
END;
$$;

REVOKE ALL ON FUNCTION public.reopen_class_hifz_records(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reopen_class_hifz_records(uuid, uuid) TO authenticated;
