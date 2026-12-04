-- 0012_admin_pin_lockout.sql
-- Lock the admin PIN for 30 minutes after 5 wrong attempts (used by the wa-otp Edge Function)
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS pin_failed_count int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pin_locked_until timestamptz;
-- Not added to the column-level GRANT from 0009: browsers can never read or change these, only the wa-otp Edge Function (service role).
REVOKE SELECT (pin_failed_count, pin_locked_until), UPDATE (pin_failed_count, pin_locked_until) ON profiles FROM anon, authenticated;
