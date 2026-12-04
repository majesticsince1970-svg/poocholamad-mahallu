-- 0014_test_logins.sql
-- Temporary test logins (used before the WhatsApp number is connected).
-- Only the wa-otp Edge Function (service role) can read this table. The code is stored as a hash, never in plain text.
-- Remove rows (or let them expire) once WhatsApp OTP is live.
CREATE TABLE IF NOT EXISTS dev_test_logins (
  phone text PRIMARY KEY,
  otp_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE dev_test_logins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON dev_test_logins FROM anon, authenticated;
