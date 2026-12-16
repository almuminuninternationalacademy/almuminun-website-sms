-- DESTRUCTIVE: NO
-- Migration 023: Add nullable Arabic subject name column (`name_ar`) to public.subjects
-- Additive & idempotent migration. Safe on populated production tables.
--
-- Summary:
--   1. Adds nullable `name_ar text` column to `public.subjects` for authoritative
--      Arabic subject names displayed on report cards (blank when NULL/empty;
--      never falls back to English).
--   2. Backfill UPDATEs will be applied separately in a single transaction only
--      after owner review and approval of the full subject translation table.

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS name_ar text;

COMMENT ON COLUMN public.subjects.name_ar IS
  'Authoritative Arabic subject name displayed in the Arabic column of report cards. When NULL or empty, the report card Arabic column renders blank (never falls back to English).';
