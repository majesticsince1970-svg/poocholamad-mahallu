-- 0008_views_and_rpcs.sql
-- Visibility-safe views, Reporting/Drill-down views, and Atomic RPC functions

-- 1. Public-safe profile view (exposes only public mosque/donation info)
CREATE OR REPLACE VIEW public_mahallu_profile_v AS
SELECT
  id, name_en, name_ml, registration_no, mosque_name_en, mosque_name_ml,
  address_en, address_ml, lat, lng, phone, email, logo_url, mosque_photo_urls,
  bank_name, bank_account_no, bank_ifsc, bank_branch, upi_id, upi_qr_url,
  jumuah_time, prayer_times, about_en, about_ml, privacy_text_ml, privacy_text_en
FROM mahallu_settings
WHERE deleted_at IS NULL
LIMIT 1;

-- 2. Public-safe directory view (private/members phones are strictly masked as NULL)
CREATE OR REPLACE VIEW public_people_v AS
SELECT
  id, committee_id, name, name_ml, category, role_title, role_title_ml,
  CASE WHEN phone_visibility = 'public' THEN phone ELSE NULL END AS phone,
  CASE WHEN phone_visibility = 'public' THEN whatsapp ELSE NULL END AS whatsapp,
  CASE WHEN phone_visibility = 'public' THEN email ELSE NULL END AS email,
  phone_visibility, photo_url, term_start, term_end, is_current, sort_order
FROM people
WHERE deleted_at IS NULL AND is_current = true
ORDER BY sort_order ASC, name ASC;

-- 3. Members-level directory view (public + members phones exposed; private masked)
CREATE OR REPLACE VIEW members_people_v AS
SELECT
  id, member_id, committee_id, name, name_ml, category, role_title, role_title_ml,
  CASE WHEN phone_visibility IN ('public', 'members') THEN phone ELSE NULL END AS phone,
  CASE WHEN phone_visibility IN ('public', 'members') THEN whatsapp ELSE NULL END AS whatsapp,
  CASE WHEN phone_visibility IN ('public', 'members') THEN email ELSE NULL END AS email,
  phone_visibility, photo_url, term_start, term_end, is_current, sort_order
FROM people
WHERE deleted_at IS NULL AND is_current = true
ORDER BY sort_order ASC, name ASC;

-- 4. Public-safe posts view
CREATE OR REPLACE VIEW public_posts_v AS
SELECT
  id, type, title_en, title_ml, body_en, body_ml, media_urls,
  event_at, location, pinned, publish_at, expires_at
FROM posts
WHERE deleted_at IS NULL
  AND visibility = 'public'
  AND publish_at <= now()
  AND (expires_at IS NULL OR expires_at > now())
ORDER BY pinned DESC, publish_at DESC;

-- 5. Household balance & defaulters views
CREATE OR REPLACE VIEW household_balance_v AS
SELECT
  h.id AS household_id,
  h.house_code,
  h.house_name,
  h.area_id,
  COUNT(d.id) FILTER (WHERE d.status IN ('due', 'partial') AND d.deleted_at IS NULL)::int AS months_due,
  COALESCE(SUM(d.amount - d.paid_amount) FILTER (WHERE d.status IN ('due', 'partial') AND d.deleted_at IS NULL), 0)::numeric(12,2) AS total_due,
  (SELECT MAX(p.paid_at) FROM payments p WHERE p.household_id = h.id AND p.status = 'valid' AND p.deleted_at IS NULL) AS last_payment_at,
  COUNT(d.id) FILTER (WHERE d.status IN ('due', 'partial') AND d.period <= date_trunc('month', CURRENT_DATE)::date AND d.deleted_at IS NULL)::int AS months_behind
FROM households h
LEFT JOIN subscription_dues d ON d.household_id = h.id
WHERE h.deleted_at IS NULL
GROUP BY h.id;

CREATE OR REPLACE VIEW defaulters_v AS
SELECT
  hb.*,
  a.name_en AS area_name_en,
  a.name_ml AS area_name_ml,
  m.full_name AS head_name,
  m.phone AS head_phone
FROM household_balance_v hb
JOIN households h ON h.id = hb.household_id
JOIN areas a ON a.id = h.area_id
LEFT JOIN members m ON m.id = h.head_member_id
WHERE hb.months_behind >= 1 AND h.status = 'active';

-- 6. Financial reporting views
CREATE OR REPLACE VIEW fund_balance_v AS
SELECT
  f.id AS fund_id,
  f.name_en,
  f.name_ml,
  f.is_restricted,
  f.opening_balance,
  COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'income' AND t.status = 'approved' AND t.deleted_at IS NULL), 0) AS total_income,
  COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'expense' AND t.status = 'approved' AND t.deleted_at IS NULL), 0) AS total_expense,
  (
    f.opening_balance
    + COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'income' AND t.status = 'approved' AND t.deleted_at IS NULL), 0)
    - COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'expense' AND t.status = 'approved' AND t.deleted_at IS NULL), 0)
  )::numeric(14,2) AS current_balance
FROM funds f
LEFT JOIN transactions t ON t.fund_id = f.id
WHERE f.deleted_at IS NULL
GROUP BY f.id;

CREATE OR REPLACE VIEW account_balance_v AS
SELECT
  ma.id AS account_id,
  ma.name,
  ma.type,
  ma.opening_balance,
  (
    ma.opening_balance
    + COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'income' AND t.status = 'approved' AND t.deleted_at IS NULL), 0)
    - COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'expense' AND t.status = 'approved' AND t.deleted_at IS NULL), 0)
  )::numeric(14,2) AS current_balance
FROM money_accounts ma
LEFT JOIN transactions t ON t.money_account_id = ma.id
WHERE ma.deleted_at IS NULL
GROUP BY ma.id;

CREATE OR REPLACE VIEW monthly_income_expense_v AS
SELECT
  date_trunc('month', t.date)::date AS month,
  t.type,
  t.account_head_id,
  ah.name_en AS head_name_en,
  ah.name_ml AS head_name_ml,
  t.fund_id,
  f.name_en AS fund_name_en,
  SUM(t.amount)::numeric(14,2) AS total_amount
FROM transactions t
JOIN account_heads ah ON ah.id = t.account_head_id
JOIN funds f ON f.id = t.fund_id
WHERE t.deleted_at IS NULL AND t.status = 'approved'
GROUP BY 1, 2, 3, 4, 5, 6, 7;

CREATE OR REPLACE VIEW collection_by_area_v AS
SELECT
  a.id AS area_id,
  a.code AS area_code,
  a.name_en AS area_name_en,
  a.name_ml AS area_name_ml,
  d.period,
  COALESCE(SUM(d.amount), 0)::numeric(12,2) AS expected_amount,
  COALESCE(SUM(d.paid_amount), 0)::numeric(12,2) AS collected_amount,
  COALESCE(SUM(d.amount - d.paid_amount), 0)::numeric(12,2) AS pending_amount,
  CASE WHEN COALESCE(SUM(d.amount), 0) > 0
    THEN ROUND((COALESCE(SUM(d.paid_amount), 0) / SUM(d.amount)) * 100, 1)
    ELSE 0
  END AS collection_pct
FROM areas a
LEFT JOIN households h ON h.area_id = a.id AND h.deleted_at IS NULL AND h.status = 'active'
LEFT JOIN subscription_dues d ON d.household_id = h.id AND d.deleted_at IS NULL AND d.status <> 'waived'
WHERE a.deleted_at IS NULL
GROUP BY a.id, d.period;

CREATE OR REPLACE VIEW census_summary_v AS
SELECT
  h.area_id,
  m.gender,
  m.blood_group,
  m.is_abroad,
  m.abroad_country,
  m.education,
  m.occupation,
  CASE
    WHEN m.dob IS NULL THEN 'unknown'
    WHEN extract(year FROM age(CURRENT_DATE, m.dob)) <= 5 THEN '0-5'
    WHEN extract(year FROM age(CURRENT_DATE, m.dob)) <= 12 THEN '6-12'
    WHEN extract(year FROM age(CURRENT_DATE, m.dob)) <= 17 THEN '13-17'
    WHEN extract(year FROM age(CURRENT_DATE, m.dob)) <= 30 THEN '18-30'
    WHEN extract(year FROM age(CURRENT_DATE, m.dob)) <= 45 THEN '31-45'
    WHEN extract(year FROM age(CURRENT_DATE, m.dob)) <= 60 THEN '46-60'
    ELSE '60+'
  END AS age_band,
  COUNT(*)::int AS member_count
FROM members m
JOIN households h ON h.id = m.household_id
WHERE m.deleted_at IS NULL AND m.is_alive = true AND h.deleted_at IS NULL
GROUP BY 1, 2, 3, 4, 5, 6, 7, 8;

-- Grants for views so anon/authenticated can query visibility-safe views
GRANT SELECT ON public_mahallu_profile_v, public_people_v, public_posts_v TO anon, authenticated;
GRANT SELECT ON members_people_v TO authenticated;

-- 7. Safe financial-year sequence generator
CREATE OR REPLACE FUNCTION next_sequence_code(p_kind text, p_fy text DEFAULT 'GLOBAL')
RETURNS int LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_next int;
BEGIN
  INSERT INTO number_sequences (kind, fy, last_value)
  VALUES (p_kind, p_fy, 1)
  ON CONFLICT (kind, fy) DO UPDATE SET last_value = number_sequences.last_value + 1
  RETURNING last_value INTO v_next;
  RETURN v_next;
END;
$$;

-- 8. Global Search RPC (bilingual Malayalam + English, role-aware)
CREATE OR REPLACE FUNCTION global_search(q text)
RETURNS TABLE (
  entity_type text,
  entity_id uuid,
  title text,
  subtitle text,
  url text
) LANGUAGE plpgsql STABLE SECURITY INVOKER AS $$
DECLARE
  v_q text := trim(COALESCE(q, ''));
BEGIN
  IF length(v_q) < 2 THEN
    RETURN;
  END IF;

  -- Households
  RETURN QUERY
  SELECT
    'household'::text,
    h.id,
    h.house_code || ' — ' || h.house_name,
    COALESCE(h.house_name_ml, '') || ' · ' || a.name_en,
    '/admin/households/' || h.id::text
  FROM households h
  JOIN areas a ON a.id = h.area_id
  WHERE h.deleted_at IS NULL
    AND (
      h.house_code ILIKE '%' || v_q || '%'
      OR h.house_name ILIKE '%' || v_q || '%'
      OR COALESCE(h.house_name_ml, '') ILIKE '%' || v_q || '%'
    )
  LIMIT 8;

  -- Members
  RETURN QUERY
  SELECT
    'member'::text,
    m.id,
    m.full_name || CASE WHEN m.full_name_ml IS NOT NULL THEN ' (' || m.full_name_ml || ')' ELSE '' END,
    h.house_code || ' · ' || COALESCE(m.phone, ''),
    '/admin/members/' || m.id::text
  FROM members m
  JOIN households h ON h.id = m.household_id
  WHERE m.deleted_at IS NULL
    AND (
      m.full_name ILIKE '%' || v_q || '%'
      OR COALESCE(m.full_name_ml, '') ILIKE '%' || v_q || '%'
      OR COALESCE(m.phone, '') ILIKE '%' || v_q || '%'
    )
  LIMIT 8;

  -- Receipts
  RETURN QUERY
  SELECT
    'payment'::text,
    p.id,
    p.receipt_no,
    p.payer_name || ' · ₹' || p.amount::text,
    '/admin/payments/' || p.id::text
  FROM payments p
  WHERE p.deleted_at IS NULL
    AND (p.receipt_no ILIKE '%' || v_q || '%' OR p.payer_name ILIKE '%' || v_q || '%')
  LIMIT 5;

  -- Vouchers
  RETURN QUERY
  SELECT
    'transaction'::text,
    t.id,
    t.voucher_no,
    COALESCE(t.party_name, t.description, '') || ' · ₹' || t.amount::text,
    '/admin/accounts/transactions/' || t.id::text
  FROM transactions t
  WHERE t.deleted_at IS NULL
    AND (t.voucher_no ILIKE '%' || v_q || '%' OR COALESCE(t.party_name, '') ILIKE '%' || v_q || '%')
  LIMIT 5;

  -- People directory
  RETURN QUERY
  SELECT
    'person'::text,
    pe.id,
    pe.name,
    pe.role_title || ' (' || pe.category::text || ')',
    '/admin/people/' || pe.id::text
  FROM people pe
  WHERE pe.deleted_at IS NULL
    AND (pe.name ILIKE '%' || v_q || '%' OR COALESCE(pe.name_ml, '') ILIKE '%' || v_q || '%' OR pe.role_title ILIKE '%' || v_q || '%')
  LIMIT 5;

  -- Posts
  RETURN QUERY
  SELECT
    'post'::text,
    po.id,
    po.title_en,
    po.title_ml,
    '/admin/posts/' || po.id::text
  FROM posts po
  WHERE po.deleted_at IS NULL
    AND (po.title_en ILIKE '%' || v_q || '%' OR po.title_ml ILIKE '%' || v_q || '%')
  LIMIT 5;
END;
$$;

-- 9. Approve Change Request RPC (transactional application + audit + notification)
CREATE OR REPLACE FUNCTION approve_change_request(req_id uuid, p_review_note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_req change_requests%ROWTYPE;
BEGIN
  IF auth_role() NOT IN ('super_admin', 'committee_admin') THEN
    RAISE EXCEPTION 'Insufficient permissions to approve change requests.';
  END IF;

  SELECT * INTO v_req FROM change_requests WHERE id = req_id FOR UPDATE;
  IF NOT FOUND OR v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'Change request not found or already processed.';
  END IF;

  IF v_req.entity = 'household' AND v_req.action = 'update' THEN
    UPDATE households
    SET
      house_name = COALESCE(v_req.new_data->>'house_name', house_name),
      house_name_ml = COALESCE(v_req.new_data->>'house_name_ml', house_name_ml),
      address_line = COALESCE(v_req.new_data->>'address_line', address_line),
      landmark = COALESCE(v_req.new_data->>'landmark', landmark),
      ration_card_type = COALESCE((v_req.new_data->>'ration_card_type')::ration_card_type, ration_card_type),
      ownership = COALESCE((v_req.new_data->>'ownership')::ownership_type, ownership)
    WHERE id = v_req.household_id;
  ELSIF v_req.entity = 'member' AND v_req.action = 'create' THEN
    INSERT INTO members (
      household_id, full_name, full_name_ml, relation_to_head, gender, dob,
      blood_group, phone, education, occupation, is_abroad, abroad_country, marital_status
    ) VALUES (
      v_req.household_id,
      v_req.new_data->>'full_name',
      v_req.new_data->>'full_name_ml',
      COALESCE(v_req.new_data->>'relation_to_head', 'member'),
      COALESCE((v_req.new_data->>'gender')::gender_type, 'male'),
      NULLIF(v_req.new_data->>'dob', '')::date,
      NULLIF(v_req.new_data->>'blood_group', ''),
      NULLIF(v_req.new_data->>'phone', ''),
      NULLIF(v_req.new_data->>'education', ''),
      NULLIF(v_req.new_data->>'occupation', ''),
      COALESCE((v_req.new_data->>'is_abroad')::boolean, false),
      NULLIF(v_req.new_data->>'abroad_country', ''),
      COALESCE((v_req.new_data->>'marital_status')::marital_status, 'single')
    );
  ELSIF v_req.entity = 'member' AND v_req.action = 'update' AND v_req.entity_id IS NOT NULL THEN
    UPDATE members
    SET
      full_name = COALESCE(v_req.new_data->>'full_name', full_name),
      full_name_ml = COALESCE(v_req.new_data->>'full_name_ml', full_name_ml),
      phone = COALESCE(v_req.new_data->>'phone', phone),
      education = COALESCE(v_req.new_data->>'education', education),
      occupation = COALESCE(v_req.new_data->>'occupation', occupation),
      blood_group = COALESCE(v_req.new_data->>'blood_group', blood_group),
      is_abroad = COALESCE((v_req.new_data->>'is_abroad')::boolean, is_abroad),
      abroad_country = COALESCE(v_req.new_data->>'abroad_country', abroad_country),
      marital_status = COALESCE((v_req.new_data->>'marital_status')::marital_status, marital_status)
    WHERE id = v_req.entity_id;
  END IF;

  UPDATE change_requests
  SET status = 'approved', reviewer_id = auth.uid(), reviewed_at = now(), review_note = p_review_note
  WHERE id = req_id;

  INSERT INTO notifications (profile_id, title_en, title_ml, body_en, body_ml, link)
  VALUES (
    v_req.requested_by,
    'Change request approved',
    'മാറ്റത്തിനുള്ള അപേക്ഷ അംഗീകരിച്ചു',
    COALESCE(p_review_note, 'Your submitted census update has been approved.'),
    COALESCE(p_review_note, 'നിങ്ങൾ സമർപ്പിച്ച വിവരങ്ങൾ കമ്മിറ്റി അംഗീകരിച്ചു.'),
    '/my/requests'
  );
END;
$$;

-- 10. Public QR token verification RPC (returns minimal non-sensitive fields only)
CREATE OR REPLACE FUNCTION verify_public_token(p_token uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER AS $$
DECLARE
  v_pay record;
  v_cert record;
BEGIN
  SELECT receipt_no, payer_name, amount, paid_at, status INTO v_pay
  FROM payments WHERE verify_token = p_token AND deleted_at IS NULL;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'valid', v_pay.status = 'valid',
      'kind', 'receipt',
      'number', v_pay.receipt_no,
      'name', v_pay.payer_name,
      'amount', v_pay.amount,
      'date', v_pay.paid_at,
      'status', v_pay.status
    );
  END IF;

  SELECT c.certificate_no, c.type, c.status, c.approved_at, COALESCE(m.full_name, h.house_name) AS holder_name
  INTO v_cert
  FROM certificate_requests c
  JOIN households h ON h.id = c.household_id
  LEFT JOIN members m ON m.id = c.member_id
  WHERE c.verify_token = p_token AND c.deleted_at IS NULL;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'valid', v_cert.status = 'approved',
      'kind', 'certificate',
      'number', v_cert.certificate_no,
      'name', v_cert.holder_name,
      'type', v_cert.type,
      'date', v_cert.approved_at,
      'status', v_cert.status
    );
  END IF;

  RETURN jsonb_build_object('valid', false);
END;
$$;

GRANT EXECUTE ON FUNCTION verify_public_token(uuid) TO anon, authenticated;

-- 11. Monthly dues generation RPC (idempotent, used in Phase 2 & pg_cron)
CREATE OR REPLACE FUNCTION generate_monthly_dues(p_period date)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_month date := date_trunc('month', p_period)::date;
  v_inserted int := 0;
BEGIN
  INSERT INTO subscription_dues (household_id, period, amount, status)
  SELECT
    h.id,
    v_month,
    COALESCE(h.custom_monthly_fee, fc.monthly_amount),
    'due'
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
