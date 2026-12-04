-- 0010_security_hardening.sql
-- Fixes found in the live Supabase security review (4 Dec 2026):
-- 1. Reporting views ran as the table owner, so they bypassed RLS and were readable by anyone (even not logged in).
-- 2. SECURITY DEFINER functions were executable by anon (e.g. anyone could generate dues or bump receipt numbers).
-- 3. pin_hash was being copied into audit_log on every profile change.
-- 4. Any household could read every file in the private-docs bucket.

-- 1. Reporting views respect RLS of the caller, and are closed to anonymous users
ALTER VIEW household_balance_v      SET (security_invoker = true);
ALTER VIEW defaulters_v             SET (security_invoker = true);
ALTER VIEW fund_balance_v           SET (security_invoker = true);
ALTER VIEW account_balance_v        SET (security_invoker = true);
ALTER VIEW monthly_income_expense_v SET (security_invoker = true);
ALTER VIEW collection_by_area_v     SET (security_invoker = true);
ALTER VIEW census_summary_v         SET (security_invoker = true);

REVOKE ALL ON household_balance_v, defaulters_v, fund_balance_v, account_balance_v,
  monthly_income_expense_v, collection_by_area_v, census_summary_v FROM anon;
GRANT SELECT ON household_balance_v, defaulters_v, fund_balance_v, account_balance_v,
  monthly_income_expense_v, collection_by_area_v, census_summary_v TO authenticated;

-- members-level directory is for logged-in families only
REVOKE ALL ON members_people_v FROM anon;
GRANT SELECT ON members_people_v TO authenticated;

-- public views stay public but read-only
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public_mahallu_profile_v, public_people_v, public_posts_v FROM anon, authenticated;

-- 2. Lock down SECURITY DEFINER functions
ALTER FUNCTION next_sequence_code(text, text)            SET search_path = public;
ALTER FUNCTION approve_change_request(uuid, text)        SET search_path = public;
ALTER FUNCTION reject_change_request(uuid, text)         SET search_path = public;
ALTER FUNCTION verify_public_token(uuid)                 SET search_path = public;
ALTER FUNCTION generate_monthly_dues(date)               SET search_path = public;
ALTER FUNCTION sync_payment_to_transaction()             SET search_path = public;
ALTER FUNCTION write_audit_log()                         SET search_path = public;

REVOKE EXECUTE ON FUNCTION next_sequence_code(text, text)     FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION generate_monthly_dues(date)        FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION approve_change_request(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION reject_change_request(uuid, text)  FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION sync_payment_to_transaction()      FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION write_audit_log()                  FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION next_sequence_code(text, text)     TO service_role;
GRANT  EXECUTE ON FUNCTION generate_monthly_dues(date)        TO authenticated, service_role;

-- generate_monthly_dues: only super_admin / treasurer (or server jobs with no user, e.g. pg_cron)
CREATE OR REPLACE FUNCTION generate_monthly_dues(p_period date)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_month date := date_trunc('month', p_period)::date;
  v_inserted int := 0;
BEGIN
  IF auth.uid() IS NOT NULL AND auth_role() NOT IN ('super_admin', 'treasurer') THEN
    RAISE EXCEPTION 'Only the President or Treasurer can generate monthly dues.';
  END IF;

  INSERT INTO subscription_dues (household_id, period, amount, status)
  SELECT h.id, v_month, COALESCE(h.custom_monthly_fee, fc.monthly_amount), 'due'
  FROM households h
  JOIN fee_categories fc ON fc.id = h.fee_category_id
  WHERE h.deleted_at IS NULL
    AND h.status = 'active'
    AND fc.is_exempt = false
    AND COALESCE(h.custom_monthly_fee, fc.monthly_amount) > 0
  ON CONFLICT (household_id, period) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted;
END;
$$;

-- 3. Never copy pin_hash into the audit log; remove any already copied
CREATE OR REPLACE FUNCTION write_audit_log()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_record_id uuid;
  v_before jsonb;
  v_after jsonb;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_record_id := NEW.id; v_before := NULL; v_after := to_jsonb(NEW);
  ELSIF TG_OP = 'UPDATE' THEN
    v_record_id := NEW.id; v_before := to_jsonb(OLD); v_after := to_jsonb(NEW);
  ELSIF TG_OP = 'DELETE' THEN
    v_record_id := OLD.id; v_before := to_jsonb(OLD); v_after := NULL;
  END IF;

  v_before := v_before - 'pin_hash';
  v_after  := v_after  - 'pin_hash';

  INSERT INTO audit_log (user_id, action, table_name, record_id, before, after)
  VALUES (auth.uid(), TG_OP, TG_TABLE_NAME, v_record_id, v_before, v_after);

  RETURN COALESCE(NEW, OLD);
END;
$$;

UPDATE audit_log SET before = before - 'pin_hash', after = after - 'pin_hash'
WHERE table_name = 'profiles';

-- 4. Private files: staff see all; a household sees only files under a folder named with its household id
--    (upload household files as private-docs/<household_id>/...)
DROP POLICY IF EXISTS storage_private_read ON storage.objects;
CREATE POLICY storage_private_read ON storage.objects FOR SELECT
  USING (
    bucket_id = 'private-docs' AND (
      auth_role() IN ('super_admin', 'committee_admin', 'treasurer')
      OR (auth_role() = 'coordinator' AND EXISTS (
            SELECT 1 FROM households h
            WHERE h.id::text = (storage.foldername(name))[1] AND can_access_household(h.id)))
      OR (auth_role() = 'household' AND (storage.foldername(name))[1] = auth_household_id()::text)
    )
  );

-- OTP challenges are only ever touched by the wa-otp Edge Function (service role)
REVOKE ALL ON otp_challenges FROM anon, authenticated;
