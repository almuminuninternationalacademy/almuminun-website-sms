-- Migration 013: Add must_change_password flag to profiles for forced first-login password change
-- Supports switching Parent accounts from OTP-only to email + temporary password.

alter table public.profiles
  add column if not exists must_change_password boolean not null default false;
