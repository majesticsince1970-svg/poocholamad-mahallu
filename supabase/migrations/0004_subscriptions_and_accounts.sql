-- 0004_subscriptions_and_accounts.sql
-- Subscription Dues, Payments, Payment Allocations, General Ledger Transactions & Fund Transfers

CREATE TABLE subscription_dues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES households(id),
  period date NOT NULL, -- always first day of month (YYYY-MM-01)
  amount numeric(10,2) NOT NULL CHECK (amount >= 0),
  status due_status NOT NULL DEFAULT 'due',
  paid_amount numeric(10,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  waived_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz,
  UNIQUE (household_id, period)
);

CREATE TABLE payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_no text NOT NULL UNIQUE,
  household_id uuid REFERENCES households(id),
  payer_name text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  method payment_method NOT NULL DEFAULT 'cash',
  money_account_id uuid NOT NULL REFERENCES money_accounts(id),
  fund_id uuid NOT NULL REFERENCES funds(id),
  purpose payment_purpose NOT NULL DEFAULT 'subscription',
  reference_no text,
  gateway_ref text,
  collected_by uuid REFERENCES profiles(id),
  paid_at timestamptz NOT NULL DEFAULT now(),
  notes text,
  status payment_status NOT NULL DEFAULT 'valid',
  cancel_reason text,
  verify_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE payment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  due_id uuid NOT NULL REFERENCES subscription_dues(id),
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (payment_id, due_id)
);

CREATE TABLE transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  voucher_no text NOT NULL UNIQUE,
  type tx_type NOT NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  account_head_id uuid NOT NULL REFERENCES account_heads(id),
  fund_id uuid NOT NULL REFERENCES funds(id),
  money_account_id uuid NOT NULL REFERENCES money_accounts(id),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  party_name text,
  party_member_id uuid REFERENCES members(id),
  description text,
  bill_url text,
  source tx_source NOT NULL DEFAULT 'manual',
  payment_id uuid REFERENCES payments(id),
  status tx_status NOT NULL DEFAULT 'approved',
  entered_by uuid REFERENCES profiles(id),
  approved_by uuid REFERENCES profiles(id),
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE fund_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_fund_id uuid NOT NULL REFERENCES funds(id),
  to_fund_id uuid NOT NULL REFERENCES funds(id),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  date date NOT NULL DEFAULT CURRENT_DATE,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz,
  CHECK (from_fund_id <> to_fund_id)
);

-- Automatically create income transaction when a valid payment is inserted,
-- and mark it rejected/reversed when payment is cancelled.
CREATE OR REPLACE FUNCTION sync_payment_to_transaction()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_head_id uuid;
  v_voucher text;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'valid' THEN
    SELECT id INTO v_head_id
    FROM account_heads
    WHERE type = 'income'
      AND (
        (NEW.purpose = 'subscription' AND lower(name_en) LIKE '%subscription%')
        OR (NEW.purpose = 'zakat' AND lower(name_en) LIKE '%zakat%')
        OR (NEW.purpose = 'donation' AND lower(name_en) LIKE '%donation%')
      )
      AND deleted_at IS NULL
    ORDER BY created_at ASC
    LIMIT 1;

    IF v_head_id IS NULL THEN
      SELECT id INTO v_head_id FROM account_heads WHERE type = 'income' AND deleted_at IS NULL LIMIT 1;
    END IF;

    v_voucher := 'AUTO-' || NEW.receipt_no;

    IF v_head_id IS NOT NULL THEN
      INSERT INTO transactions (
        voucher_no, type, date, account_head_id, fund_id, money_account_id,
        amount, party_name, description, source, payment_id, status, entered_by, approved_by, approved_at
      ) VALUES (
        v_voucher, 'income', (NEW.paid_at AT TIME ZONE 'Asia/Kolkata')::date, v_head_id, NEW.fund_id, NEW.money_account_id,
        NEW.amount, NEW.payer_name, COALESCE(NEW.notes, 'Auto-posted from receipt ' || NEW.receipt_no),
        'payment', NEW.id, 'approved', NEW.collected_by, NEW.collected_by, now()
      )
      ON CONFLICT (voucher_no) DO NOTHING;
    END IF;
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'valid' AND NEW.status = 'cancelled' THEN
    UPDATE transactions
    SET status = 'rejected',
        description = COALESCE(description, '') || ' [CANCELLED: ' || COALESCE(NEW.cancel_reason, 'Cancelled') || ']',
        updated_at = now()
    WHERE payment_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sync_payment_to_transaction
  AFTER INSERT OR UPDATE OF status ON payments
  FOR EACH ROW EXECUTE FUNCTION sync_payment_to_transaction();
