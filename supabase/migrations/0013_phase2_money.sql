-- 0013_phase2_money.sql
-- Phase 2: subscriptions (varisankhya) and mosque accounts
-- RPCs: record_payment, cancel_payment, waive_dues, create_transaction, approve_transaction,
--       reject_transaction, create_fund_transfer
-- Views: fund_balance_v (now with transfers), money_book_v (cash/bank book with running balance)
-- Seeds (only when empty): settings row, fee categories, funds, account heads, money accounts
-- Cron: generate monthly dues on the configured due day

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Financial-year label for a date, e.g. 2026-27 (FY start month from settings, default April)
CREATE OR REPLACE FUNCTION fy_label(p_date date)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH s AS (SELECT COALESCE((SELECT fy_start_month FROM mahallu_settings LIMIT 1), 4) AS m)
  SELECT CASE
    WHEN extract(month FROM p_date) >= (SELECT m FROM s)
      THEN extract(year FROM p_date)::int::text || '-' || lpad(((extract(year FROM p_date)::int + 1) % 100)::text, 2, '0')
    ELSE (extract(year FROM p_date)::int - 1)::text || '-' || lpad((extract(year FROM p_date)::int % 100)::text, 2, '0')
  END;
$$;

-- Format a number from a pattern like 'PMC/{FY}/{0000}'
CREATE OR REPLACE FUNCTION format_doc_number(p_pattern text, p_fy text, p_n int)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE
  v text := COALESCE(p_pattern, '{FY}/{0000}');
  v_zeros text;
BEGIN
  v := replace(v, '{FY}', p_fy);
  v_zeros := substring(v FROM '\{(0+)\}');
  IF v_zeros IS NOT NULL THEN
    v := replace(v, '{' || v_zeros || '}', lpad(p_n::text, length(v_zeros), '0'));
  ELSE
    v := v || p_n::text;
  END IF;
  RETURN v;
END;
$$;

-- Monthly fee for a household (custom fee beats category fee; exempt = 0)
CREATE OR REPLACE FUNCTION household_monthly_fee(p_household_id uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN fc.is_exempt THEN 0 ELSE COALESCE(h.custom_monthly_fee, fc.monthly_amount) END
  FROM households h JOIN fee_categories fc ON fc.id = h.fee_category_id
  WHERE h.id = p_household_id;
$$;

-- ---------------------------------------------------------------------------
-- record_payment: one atomic call for a subscription / donation receipt
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION record_payment(
  p_household_id uuid,
  p_due_ids uuid[] DEFAULT '{}',
  p_amount numeric DEFAULT NULL,
  p_method payment_method DEFAULT 'cash',
  p_money_account_id uuid DEFAULT NULL,
  p_fund_id uuid DEFAULT NULL,
  p_reference text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_purpose payment_purpose DEFAULT 'subscription',
  p_payer_name text DEFAULT NULL,
  p_advance_periods date[] DEFAULT '{}'
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role app_role := auth_role();
  v_settings mahallu_settings%ROWTYPE;
  v_fee numeric;
  v_period date;
  v_due record;
  v_due_ids uuid[] := COALESCE(p_due_ids, '{}');
  v_total_selected numeric := 0;
  v_amount numeric;
  v_remaining numeric;
  v_alloc numeric;
  v_fy text;
  v_receipt text;
  v_payment_id uuid;
  v_verify uuid;
  v_payer text;
  v_account uuid := p_money_account_id;
  v_fund uuid := p_fund_id;
  v_months text[] := '{}';
BEGIN
  -- Who may record
  IF v_role IN ('super_admin', 'treasurer') THEN
    NULL;
  ELSIF v_role = 'coordinator' THEN
    IF p_method <> 'cash' THEN
      RAISE EXCEPTION 'Coordinators can only record cash payments.';
    END IF;
    IF p_household_id IS NULL OR NOT can_access_household(p_household_id) THEN
      RAISE EXCEPTION 'This household is not in your area.';
    END IF;
  ELSE
    RAISE EXCEPTION 'You are not allowed to record payments.';
  END IF;

  IF p_purpose = 'subscription' AND p_household_id IS NULL THEN
    RAISE EXCEPTION 'A household is required for a subscription payment.';
  END IF;

  SELECT * INTO v_settings FROM mahallu_settings LIMIT 1;

  -- Advance months: create dues for future periods first
  IF p_household_id IS NOT NULL AND array_length(p_advance_periods, 1) > 0 THEN
    IF v_settings.id IS NOT NULL AND v_settings.allow_advance_payment = false THEN
      RAISE EXCEPTION 'Advance payment is turned off in settings.';
    END IF;
    v_fee := household_monthly_fee(p_household_id);
    IF COALESCE(v_fee, 0) <= 0 THEN
      RAISE EXCEPTION 'This household has no monthly fee (exempt or not set).';
    END IF;
    FOREACH v_period IN ARRAY p_advance_periods LOOP
      INSERT INTO subscription_dues (household_id, period, amount, status)
      VALUES (p_household_id, date_trunc('month', v_period)::date, v_fee, 'due')
      ON CONFLICT (household_id, period) DO NOTHING;
      SELECT array_append(v_due_ids, id) INTO v_due_ids
      FROM subscription_dues
      WHERE household_id = p_household_id AND period = date_trunc('month', v_period)::date;
    END LOOP;
  END IF;

  -- Lock selected dues and total them
  IF array_length(v_due_ids, 1) > 0 THEN
    SELECT COALESCE(SUM(amount - paid_amount), 0) INTO v_total_selected
    FROM (
      SELECT amount, paid_amount FROM subscription_dues
      WHERE id = ANY(v_due_ids) AND household_id = p_household_id
        AND status IN ('due', 'partial') AND deleted_at IS NULL
      FOR UPDATE
    ) d;
    IF v_total_selected <= 0 THEN
      RAISE EXCEPTION 'The selected months are already paid.';
    END IF;
  END IF;

  v_amount := COALESCE(p_amount, v_total_selected);
  IF v_amount IS NULL OR v_amount <= 0 THEN
    RAISE EXCEPTION 'Amount must be more than zero.';
  END IF;
  IF p_purpose = 'subscription' AND v_amount > v_total_selected THEN
    RAISE EXCEPTION 'Amount (%) is more than the selected months (%). Select more months or use advance months.', v_amount, v_total_selected;
  END IF;

  -- Default money account and fund
  IF v_account IS NULL THEN
    SELECT id INTO v_account FROM money_accounts
    WHERE deleted_at IS NULL AND is_active
      AND type = (CASE WHEN p_method = 'cash' THEN 'cash' ELSE 'bank' END)::money_account_type
    ORDER BY created_at LIMIT 1;
    IF v_account IS NULL THEN
      SELECT id INTO v_account FROM money_accounts WHERE deleted_at IS NULL AND is_active ORDER BY created_at LIMIT 1;
    END IF;
  END IF;
  IF v_account IS NULL THEN
    RAISE EXCEPTION 'Add a cash or bank account in Settings first.';
  END IF;

  IF v_fund IS NULL THEN
    IF p_purpose = 'zakat' THEN
      SELECT id INTO v_fund FROM funds WHERE deleted_at IS NULL AND lower(name_en) LIKE '%zakat%' ORDER BY created_at LIMIT 1;
    END IF;
    IF v_fund IS NULL THEN
      SELECT id INTO v_fund FROM funds WHERE deleted_at IS NULL AND is_active AND NOT is_restricted ORDER BY created_at LIMIT 1;
    END IF;
  END IF;
  IF v_fund IS NULL THEN
    RAISE EXCEPTION 'Add a fund in Settings first.';
  END IF;

  -- Payer name
  v_payer := NULLIF(trim(COALESCE(p_payer_name, '')), '');
  IF v_payer IS NULL AND p_household_id IS NOT NULL THEN
    SELECT COALESCE(m.full_name, h.house_name) INTO v_payer
    FROM households h LEFT JOIN members m ON m.id = h.head_member_id
    WHERE h.id = p_household_id;
  END IF;
  v_payer := COALESCE(v_payer, 'Well-wisher');

  -- Receipt number
  v_fy := fy_label((now() AT TIME ZONE 'Asia/Kolkata')::date);
  v_receipt := format_doc_number(COALESCE(v_settings.receipt_format, 'PMC/{FY}/{0000}'), v_fy, next_sequence_code('receipt', v_fy));

  INSERT INTO payments (
    receipt_no, household_id, payer_name, amount, method, money_account_id, fund_id,
    purpose, reference_no, collected_by, notes, status
  ) VALUES (
    v_receipt, p_household_id, v_payer, v_amount, p_method, v_account, v_fund,
    p_purpose, NULLIF(p_reference, ''), auth.uid(), NULLIF(p_notes, ''), 'valid'
  ) RETURNING id, verify_token INTO v_payment_id, v_verify;

  -- Allocate oldest month first
  v_remaining := v_amount;
  IF array_length(v_due_ids, 1) > 0 THEN
    FOR v_due IN
      SELECT id, period, amount, paid_amount FROM subscription_dues
      WHERE id = ANY(v_due_ids) AND household_id = p_household_id
        AND status IN ('due', 'partial') AND deleted_at IS NULL
      ORDER BY period
    LOOP
      EXIT WHEN v_remaining <= 0;
      v_alloc := LEAST(v_remaining, v_due.amount - v_due.paid_amount);
      IF v_alloc > 0 THEN
        INSERT INTO payment_allocations (payment_id, due_id, amount) VALUES (v_payment_id, v_due.id, v_alloc);
        UPDATE subscription_dues
        SET paid_amount = paid_amount + v_alloc,
            status = CASE WHEN paid_amount + v_alloc >= amount THEN 'paid'::due_status ELSE 'partial'::due_status END
        WHERE id = v_due.id;
        v_months := array_append(v_months, to_char(v_due.period, 'Mon YYYY'));
        v_remaining := v_remaining - v_alloc;
      END IF;
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'payment_id', v_payment_id,
    'receipt_no', v_receipt,
    'verify_token', v_verify,
    'amount', v_amount,
    'months', to_jsonb(v_months)
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- cancel_payment: reverses allocations; the payment trigger reverses the ledger entry
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION cancel_payment(p_payment_id uuid, p_reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_alloc record;
BEGIN
  IF auth_role() NOT IN ('super_admin', 'treasurer') THEN
    RAISE EXCEPTION 'Only the President or Treasurer can cancel a receipt.';
  END IF;
  IF NULLIF(trim(COALESCE(p_reason, '')), '') IS NULL THEN
    RAISE EXCEPTION 'A reason is required to cancel a receipt.';
  END IF;

  PERFORM 1 FROM payments WHERE id = p_payment_id AND status = 'valid' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Receipt not found or already cancelled.';
  END IF;

  FOR v_alloc IN SELECT due_id, amount FROM payment_allocations WHERE payment_id = p_payment_id LOOP
    UPDATE subscription_dues
    SET paid_amount = GREATEST(paid_amount - v_alloc.amount, 0),
        status = CASE
          WHEN GREATEST(paid_amount - v_alloc.amount, 0) = 0 THEN 'due'::due_status
          ELSE 'partial'::due_status
        END
    WHERE id = v_alloc.due_id;
  END LOOP;
  DELETE FROM payment_allocations WHERE payment_id = p_payment_id;

  UPDATE payments SET status = 'cancelled', cancel_reason = p_reason WHERE id = p_payment_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- waive_dues
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION waive_dues(p_due_ids uuid[], p_reason text)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_count int;
BEGIN
  IF auth_role() NOT IN ('super_admin', 'treasurer') THEN
    RAISE EXCEPTION 'Only the President or Treasurer can waive dues.';
  END IF;
  IF NULLIF(trim(COALESCE(p_reason, '')), '') IS NULL THEN
    RAISE EXCEPTION 'A reason is required to waive dues.';
  END IF;
  UPDATE subscription_dues
  SET status = 'waived', waived_reason = p_reason
  WHERE id = ANY(p_due_ids) AND status = 'due' AND paid_amount = 0 AND deleted_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- Manual income / expense with approval above the limit and restricted-fund rule
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION create_transaction(
  p_type tx_type,
  p_date date,
  p_account_head_id uuid,
  p_fund_id uuid,
  p_money_account_id uuid,
  p_amount numeric,
  p_party_name text DEFAULT NULL,
  p_description text DEFAULT NULL,
  p_bill_url text DEFAULT NULL,
  p_party_member_id uuid DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role app_role := auth_role();
  v_head account_heads%ROWTYPE;
  v_fund funds%ROWTYPE;
  v_limit numeric;
  v_status tx_status := 'approved';
  v_fy text;
  v_voucher text;
  v_id uuid;
  v_format text;
BEGIN
  IF v_role NOT IN ('super_admin', 'treasurer') THEN
    RAISE EXCEPTION 'Only the President or Treasurer can enter accounts.';
  END IF;
  IF p_type NOT IN ('income', 'expense') THEN
    RAISE EXCEPTION 'Use a fund transfer for transfers.';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Amount must be more than zero.';
  END IF;

  SELECT * INTO v_head FROM account_heads WHERE id = p_account_head_id AND deleted_at IS NULL;
  IF NOT FOUND OR v_head.type::text <> p_type::text THEN
    RAISE EXCEPTION 'Choose an % head.', p_type;
  END IF;
  SELECT * INTO v_fund FROM funds WHERE id = p_fund_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fund not found.';
  END IF;

  -- Restricted funds (e.g. Zakat) can only be spent on heads that belong to that fund
  IF p_type = 'expense' AND v_fund.is_restricted AND COALESCE(v_head.default_fund_id, '00000000-0000-0000-0000-000000000000'::uuid) <> v_fund.id THEN
    RAISE EXCEPTION 'Money in the % cannot be spent on "%".', v_fund.name_en, v_head.name_en;
  END IF;

  SELECT large_expense_limit, voucher_format INTO v_limit, v_format FROM mahallu_settings LIMIT 1;
  IF p_type = 'expense' AND v_role <> 'super_admin' AND p_amount > COALESCE(v_limit, 5000) THEN
    v_status := 'pending_approval';
  END IF;

  v_fy := fy_label(COALESCE(p_date, CURRENT_DATE));
  v_voucher := format_doc_number(COALESCE(v_format, 'VCH/{FY}/{0000}'), v_fy, next_sequence_code('voucher', v_fy));

  INSERT INTO transactions (
    voucher_no, type, date, account_head_id, fund_id, money_account_id, amount,
    party_name, party_member_id, description, bill_url, source, status, entered_by,
    approved_by, approved_at
  ) VALUES (
    v_voucher, p_type, COALESCE(p_date, CURRENT_DATE), p_account_head_id, p_fund_id, p_money_account_id, p_amount,
    NULLIF(p_party_name, ''), p_party_member_id, NULLIF(p_description, ''), NULLIF(p_bill_url, ''), 'manual', v_status, auth.uid(),
    CASE WHEN v_status = 'approved' THEN auth.uid() END,
    CASE WHEN v_status = 'approved' THEN now() END
  ) RETURNING id INTO v_id;

  RETURN jsonb_build_object('id', v_id, 'voucher_no', v_voucher, 'status', v_status);
END;
$$;

CREATE OR REPLACE FUNCTION approve_transaction(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth_role() <> 'super_admin' THEN
    RAISE EXCEPTION 'Only the President can approve large expenses.';
  END IF;
  UPDATE transactions SET status = 'approved', approved_by = auth.uid(), approved_at = now()
  WHERE id = p_id AND status = 'pending_approval';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Nothing to approve.';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION reject_transaction(p_id uuid, p_reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth_role() <> 'super_admin' THEN
    RAISE EXCEPTION 'Only the President can reject expenses.';
  END IF;
  UPDATE transactions
  SET status = 'rejected', approved_by = auth.uid(), approved_at = now(),
      description = COALESCE(description, '') || ' [REJECTED: ' || COALESCE(p_reason, '') || ']'
  WHERE id = p_id AND status = 'pending_approval';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Nothing to reject.';
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- Fund transfer
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION create_fund_transfer(p_from uuid, p_to uuid, p_amount numeric, p_date date, p_reason text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role app_role := auth_role();
  v_from funds%ROWTYPE;
  v_id uuid;
BEGIN
  IF v_role NOT IN ('super_admin', 'treasurer') THEN
    RAISE EXCEPTION 'Only the President or Treasurer can transfer between funds.';
  END IF;
  SELECT * INTO v_from FROM funds WHERE id = p_from AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Fund not found.'; END IF;
  IF v_from.is_restricted AND v_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Only the President can move money out of the % fund.', v_from.name_en;
  END IF;
  IF NULLIF(trim(COALESCE(p_reason, '')), '') IS NULL THEN
    RAISE EXCEPTION 'A reason is required.';
  END IF;
  INSERT INTO fund_transfers (from_fund_id, to_fund_id, amount, date, reason)
  VALUES (p_from, p_to, p_amount, COALESCE(p_date, CURRENT_DATE), p_reason)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW fund_balance_v WITH (security_invoker = true) AS
SELECT
  f.id AS fund_id,
  f.name_en,
  f.name_ml,
  f.is_restricted,
  f.opening_balance,
  COALESCE(t.income, 0) AS total_income,
  COALESCE(t.expense, 0) AS total_expense,
  (f.opening_balance + COALESCE(t.income, 0) - COALESCE(t.expense, 0)
     + COALESCE(tr_in.amt, 0) - COALESCE(tr_out.amt, 0))::numeric(14,2) AS current_balance,
  COALESCE(tr_in.amt, 0) AS transfers_in,
  COALESCE(tr_out.amt, 0) AS transfers_out
FROM funds f
LEFT JOIN (
  SELECT fund_id,
         SUM(amount) FILTER (WHERE type = 'income') AS income,
         SUM(amount) FILTER (WHERE type = 'expense') AS expense
  FROM transactions WHERE status = 'approved' AND deleted_at IS NULL GROUP BY fund_id
) t ON t.fund_id = f.id
LEFT JOIN (SELECT to_fund_id, SUM(amount) amt FROM fund_transfers WHERE deleted_at IS NULL GROUP BY to_fund_id) tr_in ON tr_in.to_fund_id = f.id
LEFT JOIN (SELECT from_fund_id, SUM(amount) amt FROM fund_transfers WHERE deleted_at IS NULL GROUP BY from_fund_id) tr_out ON tr_out.from_fund_id = f.id
WHERE f.deleted_at IS NULL;

-- Cash book / bank book: every approved entry per money account with a running balance
CREATE OR REPLACE VIEW money_book_v WITH (security_invoker = true) AS
SELECT
  t.money_account_id,
  ma.name AS account_name,
  ma.type AS account_type,
  t.id AS transaction_id,
  t.voucher_no,
  t.date,
  t.type,
  t.amount,
  t.party_name,
  t.description,
  t.payment_id,
  ah.name_en AS head_name_en,
  CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END AS receipt_amount,
  CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END AS payment_amount,
  (ma.opening_balance + SUM(CASE WHEN t.type = 'income' THEN t.amount WHEN t.type = 'expense' THEN -t.amount ELSE 0 END)
     OVER (PARTITION BY t.money_account_id ORDER BY t.date, t.created_at, t.id))::numeric(14,2) AS running_balance
FROM transactions t
JOIN money_accounts ma ON ma.id = t.money_account_id
JOIN account_heads ah ON ah.id = t.account_head_id
WHERE t.status = 'approved' AND t.deleted_at IS NULL;

REVOKE ALL ON fund_balance_v, money_book_v FROM anon;
GRANT SELECT ON fund_balance_v, money_book_v TO authenticated;

-- Allocations are readable to anyone who can read the payment (policy exists); fund_transfers select policy exists.

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION fy_label(date) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION household_monthly_fee(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION record_payment(uuid, uuid[], numeric, payment_method, uuid, uuid, text, text, payment_purpose, text, date[]) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION cancel_payment(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION waive_dues(uuid[], text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION create_transaction(tx_type, date, uuid, uuid, uuid, numeric, text, text, text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION approve_transaction(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION reject_transaction(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION create_fund_transfer(uuid, uuid, numeric, date, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION fy_label(date) TO authenticated;
GRANT EXECUTE ON FUNCTION household_monthly_fee(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION record_payment(uuid, uuid[], numeric, payment_method, uuid, uuid, text, text, payment_purpose, text, date[]) TO authenticated;
GRANT EXECUTE ON FUNCTION cancel_payment(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION waive_dues(uuid[], text) TO authenticated;
GRANT EXECUTE ON FUNCTION create_transaction(tx_type, date, uuid, uuid, uuid, numeric, text, text, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION approve_transaction(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION reject_transaction(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION create_fund_transfer(uuid, uuid, numeric, date, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- Starter configuration (only when the tables are empty)
-- ---------------------------------------------------------------------------
INSERT INTO mahallu_settings (name_en, name_ml, mosque_name_en, mosque_name_ml)
SELECT 'Poocholamad Mahallu Committee', 'പൂച്ചോലമാട് മഹല്ല് കമ്മിറ്റി', 'Poocholamad Juma Masjid', 'പൂച്ചോലമാട് ജുമാ മസ്ജിദ്'
WHERE NOT EXISTS (SELECT 1 FROM mahallu_settings);

-- Amounts are left at 0 on purpose: the committee sets the real monthly fee in Settings → Subscription Rules
INSERT INTO fee_categories (name_en, name_ml, monthly_amount, is_exempt)
SELECT * FROM (VALUES
  ('Standard', 'സാധാരണ', 0::numeric, false),
  ('Reduced', 'ഇളവ്', 0::numeric, false),
  ('Exempt', 'ഒഴിവാക്കിയത്', 0::numeric, true)
) v(name_en, name_ml, monthly_amount, is_exempt)
WHERE NOT EXISTS (SELECT 1 FROM fee_categories);

INSERT INTO funds (name_en, name_ml, is_restricted)
SELECT * FROM (VALUES
  ('General Fund', 'പൊതു ഫണ്ട്', false),
  ('Zakat Fund', 'സകാത്ത് ഫണ്ട്', true),
  ('Construction Fund', 'നിർമ്മാണ ഫണ്ട്', false),
  ('Ramadan Fund', 'റമദാൻ ഫണ്ട്', false)
) v(name_en, name_ml, is_restricted)
WHERE NOT EXISTS (SELECT 1 FROM funds);

INSERT INTO money_accounts (name, type)
SELECT * FROM (VALUES ('Cash in Hand', 'cash'::money_account_type), ('Bank Account', 'bank'::money_account_type)) v(name, type)
WHERE NOT EXISTS (SELECT 1 FROM money_accounts);

INSERT INTO account_heads (type, name_en, name_ml, default_fund_id)
SELECT v.type::account_head_type, v.name_en, v.name_ml, f.id
FROM (VALUES
  ('income', 'Subscription (Varisankhya)', 'വരിസംഖ്യ', 'General Fund'),
  ('income', 'Friday Collection', 'വെള്ളിയാഴ്ച പിരിവ്', 'General Fund'),
  ('income', 'General Donation', 'സംഭാവന', 'General Fund'),
  ('income', 'Zakat Received', 'സകാത്ത് ലഭിച്ചത്', 'Zakat Fund'),
  ('income', 'Sadaqa', 'സദഖ', 'General Fund'),
  ('income', 'Shop / Land Rent', 'കട / ഭൂമി വാടക', 'General Fund'),
  ('income', 'Ramadan Collection', 'റമദാൻ പിരിവ്', 'Ramadan Fund'),
  ('income', 'Eid Collection', 'പെരുന്നാൾ പിരിവ്', 'General Fund'),
  ('income', 'Madrasa Fees', 'മദ്രസ ഫീസ്', 'General Fund'),
  ('income', 'Other Income', 'മറ്റ് വരവ്', 'General Fund'),
  ('expense', 'Imam Salary', 'ഇമാം ശമ്പളം', 'General Fund'),
  ('expense', 'Muezzin Salary', 'മുഅദ്ദിൻ ശമ്പളം', 'General Fund'),
  ('expense', 'Madrasa Staff Salary', 'മദ്രസ ജീവനക്കാരുടെ ശമ്പളം', 'General Fund'),
  ('expense', 'Electricity', 'വൈദ്യുതി', 'General Fund'),
  ('expense', 'Water', 'വെള്ളം', 'General Fund'),
  ('expense', 'Repairs & Maintenance', 'അറ്റകുറ്റപ്പണി', 'General Fund'),
  ('expense', 'Construction', 'നിർമ്മാണം', 'Construction Fund'),
  ('expense', 'Cleaning', 'ശുചീകരണം', 'General Fund'),
  ('expense', 'Iftar / Ramadan', 'ഇഫ്താർ / റമദാൻ', 'Ramadan Fund'),
  ('expense', 'Events / Moulid', 'പരിപാടികൾ / മൗലിദ്', 'General Fund'),
  ('expense', 'Welfare Aid', 'സഹായം', 'General Fund'),
  ('expense', 'Zakat Distribution', 'സകാത്ത് വിതരണം', 'Zakat Fund'),
  ('expense', 'Stationery / Printing', 'സ്റ്റേഷനറി / പ്രിന്റിംഗ്', 'General Fund'),
  ('expense', 'Other Expense', 'മറ്റ് ചെലവ്', 'General Fund')
) v(type, name_en, name_ml, fund_name)
JOIN funds f ON f.name_en = v.fund_name
WHERE NOT EXISTS (SELECT 1 FROM account_heads);

-- ---------------------------------------------------------------------------
-- Monthly dues: run daily at 00:30 IST, generate when today is the due day
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'pmc_generate_monthly_dues';
    PERFORM cron.schedule(
      'pmc_generate_monthly_dues',
      '0 19 * * *',  -- 19:00 UTC = 00:30 IST next day
      $cron$
        SELECT generate_monthly_dues((now() AT TIME ZONE 'Asia/Kolkata')::date)
        WHERE extract(day FROM (now() AT TIME ZONE 'Asia/Kolkata')) = COALESCE((SELECT due_day FROM mahallu_settings LIMIT 1), 1);
      $cron$
    );
  END IF;
END $$;
