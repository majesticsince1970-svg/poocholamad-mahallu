-- 0003_people_households_auth.sql
-- Households, Members, Profiles, Coordinator Areas, Life Events, Change Requests, OTP

CREATE TABLE households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  house_code text NOT NULL UNIQUE,
  house_name text NOT NULL,
  house_name_ml text,
  head_member_id uuid, -- FK added after members table is created
  area_id uuid NOT NULL REFERENCES areas(id),
  address_line text,
  landmark text,
  post_office text DEFAULT 'Poocholamad',
  pincode text CHECK (pincode IS NULL OR pincode ~ '^[0-9]{6}$'),
  lat double precision,
  lng double precision,
  ration_card_type ration_card_type NOT NULL DEFAULT 'APL',
  ownership ownership_type NOT NULL DEFAULT 'own',
  fee_category_id uuid NOT NULL REFERENCES fee_categories(id),
  custom_monthly_fee numeric(10,2) CHECK (custom_monthly_fee IS NULL OR custom_monthly_fee >= 0),
  status household_status NOT NULL DEFAULT 'active',
  joined_on date DEFAULT CURRENT_DATE,
  left_on date,
  notes text, -- private
  qr_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  consent_given_at timestamptz,
  wa_opted_out boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES households(id),
  full_name text NOT NULL,
  full_name_ml text,
  relation_to_head text NOT NULL DEFAULT 'member',
  gender gender_type NOT NULL,
  dob date CHECK (dob IS NULL OR dob <= CURRENT_DATE),
  blood_group text CHECK (blood_group IS NULL OR blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  phone text CHECK (phone IS NULL OR phone ~ '^(\+91)?[6-9][0-9]{9}$'),
  phone_visibility visibility_level NOT NULL DEFAULT 'private',
  email text,
  education text,
  occupation text,
  workplace text,
  is_abroad boolean NOT NULL DEFAULT false,
  abroad_country text,
  marital_status marital_status NOT NULL DEFAULT 'single',
  is_alive boolean NOT NULL DEFAULT true,
  date_of_death date CHECK (date_of_death IS NULL OR date_of_death <= CURRENT_DATE),
  photo_url text,
  skills text[] NOT NULL DEFAULT '{}',
  is_blood_donor boolean NOT NULL DEFAULT false,
  is_volunteer boolean NOT NULL DEFAULT false,
  aadhaar_last4 text CHECK (aadhaar_last4 IS NULL OR aadhaar_last4 ~ '^[0-9]{4}$'),
  notes text, -- private
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

ALTER TABLE households
  ADD CONSTRAINT fk_households_head_member
  FOREIGN KEY (head_member_id) REFERENCES members(id) ON DELETE SET NULL;

-- Enforce at most one active head of household per household
CREATE UNIQUE INDEX uq_one_head_per_household
  ON members (household_id)
  WHERE relation_to_head = 'head' AND deleted_at IS NULL AND is_alive = true;

CREATE TABLE profiles (
  id uuid PRIMARY KEY, -- matches auth.users.id
  phone text NOT NULL UNIQUE CHECK (phone ~ '^(\+91)?[6-9][0-9]{9}$'),
  display_name text NOT NULL,
  role app_role NOT NULL DEFAULT 'household',
  household_id uuid REFERENCES households(id),
  is_active boolean NOT NULL DEFAULT true,
  pin_hash text, -- bcrypt/sha256 hash for admin 4-digit PIN
  language text NOT NULL DEFAULT 'ml' CHECK (language IN ('ml', 'en')),
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

-- Enforce max 3 active linked phones per household
CREATE OR REPLACE FUNCTION enforce_max_household_phones()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  cnt int;
BEGIN
  IF NEW.household_id IS NOT NULL AND NEW.role = 'household' AND NEW.deleted_at IS NULL THEN
    SELECT count(*) INTO cnt
    FROM profiles
    WHERE household_id = NEW.household_id
      AND role = 'household'
      AND deleted_at IS NULL
      AND id <> NEW.id;
    IF cnt >= 3 THEN
      RAISE EXCEPTION 'A household can link at most 3 phone numbers.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_max_household_phones
  BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION enforce_max_household_phones();

CREATE TABLE profile_areas (
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES areas(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, area_id)
);

CREATE TABLE area_coordinators (
  area_id uuid NOT NULL REFERENCES areas(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (area_id, profile_id)
);

CREATE TABLE life_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid REFERENCES members(id),
  household_id uuid NOT NULL REFERENCES households(id),
  type life_event_type NOT NULL,
  event_date date NOT NULL DEFAULT CURRENT_DATE,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  nikah_id uuid,
  grave_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES households(id),
  requested_by uuid NOT NULL REFERENCES profiles(id),
  entity change_entity NOT NULL,
  entity_id uuid,
  action change_action NOT NULL,
  old_data jsonb DEFAULT '{}'::jsonb,
  new_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  status approval_status NOT NULL DEFAULT 'pending',
  reviewer_id uuid REFERENCES profiles(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE otp_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL,
  otp_hash text NOT NULL,
  ip_address text,
  attempts int NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
