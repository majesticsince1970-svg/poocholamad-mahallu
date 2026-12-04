-- 0002_core_config_tables.sql
-- Configuration, Areas, Fee Rules, Funds, Account Heads, Money Accounts & Number Sequences

CREATE TABLE mahallu_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_guard boolean NOT NULL DEFAULT true UNIQUE CHECK (singleton_guard = true),
  name_en text NOT NULL,
  name_ml text NOT NULL,
  registration_no text,
  mosque_name_en text NOT NULL,
  mosque_name_ml text NOT NULL,
  address_en text,
  address_ml text,
  lat double precision,
  lng double precision,
  phone text,
  email text,
  logo_url text,
  mosque_photo_urls text[] DEFAULT '{}',
  bank_name text,
  bank_account_no text,
  bank_ifsc text,
  bank_branch text,
  upi_id text,
  upi_qr_url text,
  jumuah_time text DEFAULT '12:45 PM',
  prayer_times jsonb DEFAULT '{"fajr":"05:10 AM","dhuhr":"12:30 PM","asr":"03:55 PM","maghrib":"06:15 PM","isha":"07:35 PM"}'::jsonb,
  about_en text,
  about_ml text,
  fy_start_month int NOT NULL DEFAULT 4 CHECK (fy_start_month BETWEEN 1 AND 12),
  due_day int NOT NULL DEFAULT 1 CHECK (due_day BETWEEN 1 AND 28),
  reminder_day int NOT NULL DEFAULT 5 CHECK (reminder_day BETWEEN 1 AND 28),
  defaulter_after_months int NOT NULL DEFAULT 3 CHECK (defaulter_after_months >= 1),
  allow_advance_payment boolean NOT NULL DEFAULT true,
  large_expense_limit numeric(12,2) NOT NULL DEFAULT 5000.00,
  receipt_format text NOT NULL DEFAULT 'PMC/{FY}/{0000}',
  voucher_format text NOT NULL DEFAULT 'VCH/{FY}/{0000}',
  house_code_format text NOT NULL DEFAULT 'PMC-{000}',
  certificate_format text NOT NULL DEFAULT 'CERT/{FY}/{0000}',
  wa_default_language text NOT NULL DEFAULT 'ml',
  wa_sender_name text DEFAULT 'Poocholamad Mahallu',
  wa_cost_marketing numeric(8,4) DEFAULT 0.9500,
  wa_cost_utility numeric(8,4) DEFAULT 0.1350,
  wa_cost_auth numeric(8,4) DEFAULT 0.1350,
  wa_gst_percent numeric(5,2) DEFAULT 18.00,
  notification_rules jsonb DEFAULT '{"receipt":true,"reminder":true,"approval":true,"new_post":false,"janaza":true}'::jsonb,
  privacy_text_ml text,
  privacy_text_en text,
  consent_text_ml text,
  consent_text_en text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_ml text NOT NULL,
  description text,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE fee_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_en text NOT NULL,
  name_ml text NOT NULL,
  monthly_amount numeric(10,2) NOT NULL CHECK (monthly_amount >= 0),
  is_exempt boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE fee_category_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fee_category_id uuid NOT NULL REFERENCES fee_categories(id),
  monthly_amount numeric(10,2) NOT NULL CHECK (monthly_amount >= 0),
  effective_from date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE funds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_en text NOT NULL,
  name_ml text NOT NULL,
  is_restricted boolean NOT NULL DEFAULT false,
  opening_balance numeric(14,2) NOT NULL DEFAULT 0,
  opening_date date NOT NULL DEFAULT CURRENT_DATE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE account_heads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type account_head_type NOT NULL,
  name_en text NOT NULL,
  name_ml text NOT NULL,
  default_fund_id uuid REFERENCES funds(id),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE money_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type money_account_type NOT NULL,
  bank_details jsonb DEFAULT '{}'::jsonb,
  opening_balance numeric(14,2) NOT NULL DEFAULT 0,
  opening_date date NOT NULL DEFAULT CURRENT_DATE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE number_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL, -- 'receipt' | 'voucher' | 'household' | 'certificate'
  fy text NOT NULL,   -- e.g. '2026-27' or 'GLOBAL'
  last_value int NOT NULL DEFAULT 0,
  UNIQUE (kind, fy)
);
