-- Migration 008: Report Cards, Resumption Dates, and Publishing Engine
-- Adds next_term_begins to class_term_status and creates atomic publish/unpublish RPCs

-- 1. Add next_term_begins column to class_term_status
ALTER TABLE public.class_term_status
  ADD COLUMN IF NOT EXISTS next_term_begins date;

-- 2. Update admin_can_access_section to explicitly recognize service_role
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
        )
    )
  );
$$;

-- 3. Function: publish_class_term_results
-- Verifies caller is admin (within section scope), confirms class scores are complete,
-- sets status to 'published', updates published_at, published_by, and next_term_begins.
CREATE OR REPLACE FUNCTION public.publish_class_term_results(
  p_class_id uuid,
  p_term_id uuid,
  p_next_term_begins date DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_class_section public.academic_section;
  v_unsubmitted_count int;
  v_publisher_id uuid;
BEGIN
  -- 1. Authorization: caller must be an admin
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: only administrators can publish report cards.';
  END IF;

  -- 2. Verify section scope authorization
  SELECT academic_section INTO v_class_section
  FROM public.classes
  WHERE id = p_class_id;

  IF v_class_section IS NULL THEN
    RAISE EXCEPTION 'Class not found.';
  END IF;

  IF NOT public.admin_can_access_section(v_class_section) THEN
    RAISE EXCEPTION 'Unauthorized: administrator does not have permission for this academic section.';
  END IF;

  -- 3. Verify all teacher assignments for this class and term are submitted
  SELECT count(*) INTO v_unsubmitted_count
  FROM public.teacher_subject_assignments
  WHERE class_id = p_class_id
    AND term_id = p_term_id
    AND is_submitted = false;

  IF v_unsubmitted_count > 0 THEN
    RAISE EXCEPTION 'Cannot publish: % subject assignment(s) have not yet been submitted by teachers.', v_unsubmitted_count;
  END IF;

  -- 4. Publisher id
  v_publisher_id := auth.uid();
  IF v_publisher_id IS NULL THEN
    SELECT id INTO v_publisher_id FROM public.profiles WHERE role = 'admin' LIMIT 1;
  END IF;

  -- 5. Transition status to published
  INSERT INTO public.class_term_status (
    class_id,
    term_id,
    status,
    published_at,
    published_by,
    next_term_begins
  )
  VALUES (
    p_class_id,
    p_term_id,
    'published',
    now(),
    v_publisher_id,
    p_next_term_begins
  )
  ON CONFLICT (class_id, term_id) DO UPDATE
  SET
    status = 'published',
    published_at = now(),
    published_by = v_publisher_id,
    next_term_begins = COALESCE(EXCLUDED.next_term_begins, class_term_status.next_term_begins);
END;
$$;

-- 4. Function: unpublish_class_term_results
-- Reverts class status back to 'scores_complete' and clears published timestamp.
CREATE OR REPLACE FUNCTION public.unpublish_class_term_results(
  p_class_id uuid,
  p_term_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_class_section public.academic_section;
BEGIN
  -- 1. Authorization: caller must be an admin
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: only administrators can unpublish report cards.';
  END IF;

  -- 2. Verify section scope authorization
  SELECT academic_section INTO v_class_section
  FROM public.classes
  WHERE id = p_class_id;

  IF v_class_section IS NULL THEN
    RAISE EXCEPTION 'Class not found.';
  END IF;

  IF NOT public.admin_can_access_section(v_class_section) THEN
    RAISE EXCEPTION 'Unauthorized: administrator does not have permission for this academic section.';
  END IF;

  -- 3. Transition status back to scores_complete
  UPDATE public.class_term_status
  SET
    status = 'scores_complete',
    published_at = NULL,
    published_by = NULL
  WHERE class_id = p_class_id
    AND term_id = p_term_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.publish_class_term_results(uuid, uuid, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unpublish_class_term_results(uuid, uuid) TO authenticated;
