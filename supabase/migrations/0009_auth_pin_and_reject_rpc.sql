-- 0009_auth_pin_and_reject_rpc.sql
-- Column-level protection for pin_hash, reject_change_request RPC, and Realtime publication

-- 1. Ensure pin_hash can NEVER be read directly by browser clients (anon / authenticated).
-- Only service_role (Edge Functions) may read/write pin_hash.
REVOKE SELECT ON profiles FROM anon, authenticated;
GRANT SELECT (
  id, phone, display_name, role, household_id, is_active,
  language, last_login_at, created_at, updated_at, created_by, updated_by, deleted_at
) ON profiles TO authenticated;

-- Also restrict authenticated UPDATE to language only (never role, pin_hash, or household_id)
REVOKE UPDATE ON profiles FROM authenticated;
GRANT UPDATE (language, updated_at) ON profiles TO authenticated;

-- 2. Atomic reject_change_request RPC (mirrors approve_change_request)
CREATE OR REPLACE FUNCTION reject_change_request(req_id uuid, p_review_note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_req change_requests%ROWTYPE;
BEGIN
  IF auth_role() NOT IN ('super_admin', 'committee_admin') THEN
    RAISE EXCEPTION 'Insufficient permissions to reject change requests.';
  END IF;

  SELECT * INTO v_req FROM change_requests WHERE id = req_id FOR UPDATE;
  IF NOT FOUND OR v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'Change request not found or already processed.';
  END IF;

  UPDATE change_requests
  SET status = 'rejected',
      reviewer_id = auth.uid(),
      reviewed_at = now(),
      review_note = p_review_note
  WHERE id = req_id;

  INSERT INTO notifications (profile_id, title_en, title_ml, body_en, body_ml, link)
  VALUES (
    v_req.requested_by,
    'Change request rejected',
    'മാറ്റത്തിനുള്ള അപേക്ഷ നിരസിച്ചു',
    COALESCE(p_review_note, 'Your submitted census update was rejected by the committee.'),
    COALESCE(p_review_note, 'നിങ്ങൾ സമർപ്പിച്ച വിവരങ്ങൾ കമ്മിറ്റി നിരസിച്ചു.'),
    '/my/requests'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION approve_change_request(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION reject_change_request(uuid, text) TO authenticated;

-- 3. Enable Supabase Realtime on live-synced tables
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE change_requests;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE households;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE members;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
