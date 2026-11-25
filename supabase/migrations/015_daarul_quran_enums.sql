-- Migration 015: Add 'daarul_quran' to academic_section and admin_section_scope enums
-- Kept in its own migration so PostgreSQL commits the new enum values before
-- subsequent functions and seed statements reference them.

ALTER TYPE public.academic_section ADD VALUE IF NOT EXISTS 'daarul_quran';
ALTER TYPE public.admin_section_scope ADD VALUE IF NOT EXISTS 'daarul_quran';
