-- 0006_indexes_and_triggers.sql
-- Foreign-key indexes, pg_trgm search indexes, updated_at and generic audit triggers

-- Standard B-tree indexes on FKs & filter columns
CREATE INDEX idx_households_area ON households(area_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_households_status ON households(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_households_fee_cat ON households(fee_category_id) WHERE deleted_at IS NULL;

CREATE INDEX idx_members_household ON members(household_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_members_phone ON members(phone) WHERE deleted_at IS NULL;
CREATE INDEX idx_members_blood ON members(blood_group) WHERE is_blood_donor = true AND deleted_at IS NULL;
CREATE INDEX idx_members_abroad ON members(abroad_country) WHERE is_abroad = true AND deleted_at IS NULL;

CREATE INDEX idx_profiles_household ON profiles(household_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_profiles_role ON profiles(role) WHERE deleted_at IS NULL;

CREATE INDEX idx_life_events_household ON life_events(household_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_life_events_member ON life_events(member_id) WHERE deleted_at IS NULL;

CREATE INDEX idx_change_requests_household ON change_requests(household_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_change_requests_status ON change_requests(status) WHERE deleted_at IS NULL;

CREATE INDEX idx_dues_household_period ON subscription_dues(household_id, period) WHERE deleted_at IS NULL;
CREATE INDEX idx_dues_status ON subscription_dues(status, period) WHERE deleted_at IS NULL;

CREATE INDEX idx_payments_household ON payments(household_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_payments_paid_at ON payments(paid_at DESC) WHERE deleted_at IS NULL;

CREATE INDEX idx_transactions_date ON transactions(date DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_transactions_fund ON transactions(fund_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_transactions_head ON transactions(account_head_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_transactions_account ON transactions(money_account_id) WHERE deleted_at IS NULL;

CREATE INDEX idx_people_category ON people(category, is_current) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_publish ON posts(publish_at DESC, visibility) WHERE deleted_at IS NULL;
CREATE INDEX idx_audit_log_table_record ON audit_log(table_name, record_id);
CREATE INDEX idx_audit_log_at ON audit_log(at DESC);
CREATE INDEX idx_notifications_profile ON notifications(profile_id, is_read, created_at DESC);

-- Trigram GIN indexes for fast bilingual (Malayalam + English) global search
CREATE INDEX idx_households_code_trgm ON households USING gin (house_code gin_trgm_ops);
CREATE INDEX idx_households_name_trgm ON households USING gin (house_name gin_trgm_ops);
CREATE INDEX idx_households_name_ml_trgm ON households USING gin (house_name_ml gin_trgm_ops);
CREATE INDEX idx_members_name_trgm ON members USING gin (full_name gin_trgm_ops);
CREATE INDEX idx_members_name_ml_trgm ON members USING gin (full_name_ml gin_trgm_ops);
CREATE INDEX idx_members_phone_trgm ON members USING gin (phone gin_trgm_ops);
CREATE INDEX idx_payments_receipt_trgm ON payments USING gin (receipt_no gin_trgm_ops);
CREATE INDEX idx_transactions_voucher_trgm ON transactions USING gin (voucher_no gin_trgm_ops);
CREATE INDEX idx_people_name_trgm ON people USING gin (name gin_trgm_ops);
CREATE INDEX idx_posts_title_trgm ON posts USING gin (title_en gin_trgm_ops);
CREATE INDEX idx_posts_title_ml_trgm ON posts USING gin (title_ml gin_trgm_ops);

-- Generic updated_at & updated_by trigger
CREATE OR REPLACE FUNCTION set_audit_timestamps()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := COALESCE(NEW.created_at, now());
    NEW.updated_at := COALESCE(NEW.updated_at, now());
    NEW.created_by := COALESCE(NEW.created_by, auth.uid());
    NEW.updated_by := COALESCE(NEW.updated_by, auth.uid());
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();
    NEW.updated_by := COALESCE(auth.uid(), NEW.updated_by);
  END IF;
  RETURN NEW;
END;
$$;

-- Generic audit_log trigger
CREATE OR REPLACE FUNCTION write_audit_log()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_record_id uuid;
  v_before jsonb;
  v_after jsonb;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_record_id := NEW.id;
    v_before := NULL;
    v_after := to_jsonb(NEW);
  ELSIF TG_OP = 'UPDATE' THEN
    v_record_id := NEW.id;
    v_before := to_jsonb(OLD);
    v_after := to_jsonb(NEW);
  ELSIF TG_OP = 'DELETE' THEN
    v_record_id := OLD.id;
    v_before := to_jsonb(OLD);
    v_after := NULL;
  END IF;

  INSERT INTO audit_log (user_id, action, table_name, record_id, before, after)
  VALUES (auth.uid(), TG_OP, TG_TABLE_NAME, v_record_id, v_before, v_after);

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Attach timestamp + audit triggers to all business tables
DO $$
DECLARE
  tbl text;
  business_tables text[] := ARRAY[
    'mahallu_settings', 'areas', 'fee_categories', 'fee_category_history',
    'funds', 'account_heads', 'money_accounts', 'households', 'members',
    'profiles', 'life_events', 'change_requests', 'subscription_dues',
    'payments', 'transactions', 'fund_transfers', 'committees', 'people',
    'posts', 'wa_templates', 'wa_batches', 'wa_messages', 'grave_plots',
    'graves', 'nikahs', 'certificate_requests', 'welfare_cases',
    'complaints', 'assets'
  ];
BEGIN
  FOREACH tbl IN ARRAY business_tables LOOP
    EXECUTE format(
      'CREATE TRIGGER trg_%I_timestamps BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_audit_timestamps()',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE TRIGGER trg_%I_audit AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION write_audit_log()',
      tbl, tbl
    );
  END LOOP;
END;
$$;
