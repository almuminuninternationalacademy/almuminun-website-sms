-- ============================================================
-- Migration 021: Term Dates Defaults & Mon-Sat Attendance Guards
-- ============================================================
-- 1. Default terms.starts_on to creation date in Nigeria time (Africa/Lagos).
--    terms.ends_on remains NULL (Pending) until set by an administrator.
-- 2. Backfill existing terms where starts_on IS NULL from parent session created_at.
-- 3. Enforce ends_on >= starts_on whenever both dates are present.
-- 4. Guard future attendance writes against Sunday dates (school runs Mon-Sat).
--    Uses NOT VALID so legacy historical Sunday rows do not block migration;
--    all new INSERT/UPDATE rows are strictly checked by Postgres.

ALTER TABLE public.terms
  ALTER COLUMN starts_on SET DEFAULT ((now() AT TIME ZONE 'Africa/Lagos')::date);

UPDATE public.terms t
SET starts_on = COALESCE(
  (s.created_at AT TIME ZONE 'Africa/Lagos')::date,
  (now() AT TIME ZONE 'Africa/Lagos')::date
)
FROM public.sessions s
WHERE t.session_id = s.id
  AND t.starts_on IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'terms_date_order_check'
      AND conrelid = 'public.terms'::regclass
  ) THEN
    ALTER TABLE public.terms
      ADD CONSTRAINT terms_date_order_check
      CHECK (ends_on IS NULL OR starts_on IS NULL OR ends_on >= starts_on);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'attendance_no_sunday_check'
      AND conrelid = 'public.attendance'::regclass
  ) THEN
    ALTER TABLE public.attendance
      ADD CONSTRAINT attendance_no_sunday_check
      CHECK (EXTRACT(DOW FROM date) <> 0) NOT VALID;
  END IF;
END $$;
