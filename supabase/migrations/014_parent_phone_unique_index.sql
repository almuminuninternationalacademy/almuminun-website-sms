-- Migration 014: Parent phone uniqueness & Nigerian phone format constraint
-- Scoped strictly to parent profiles (staff phone numbers are unaffected).
-- Canonical format: 11-digit Nigerian mobile format `0[789][01]XXXXXXXX`.

CREATE UNIQUE INDEX IF NOT EXISTS profiles_parent_phone_unique_idx
  ON public.profiles (phone)
  WHERE role = 'parent' AND phone IS NOT NULL;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_parent_phone_format_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_parent_phone_format_check
  CHECK (
    role <> 'parent'
    OR phone IS NULL
    OR phone ~ '^0[789][01][0-9]{8}$'
  );
