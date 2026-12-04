-- 0005_directory_communication_extras.sql
-- Directory, Committees, Posts, WhatsApp, Phase 4 Extras, Audit Log & Notifications

CREATE TABLE committees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ml text,
  start_date date NOT NULL,
  end_date date,
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE people (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid REFERENCES members(id),
  committee_id uuid REFERENCES committees(id),
  name text NOT NULL,
  name_ml text,
  category person_category NOT NULL DEFAULT 'committee',
  role_title text NOT NULL,
  role_title_ml text,
  phone text,
  phone_visibility visibility_level NOT NULL DEFAULT 'members',
  whatsapp text,
  email text,
  photo_url text,
  term_start date,
  term_end date,
  is_current boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type post_type NOT NULL DEFAULT 'notice',
  title_en text NOT NULL,
  title_ml text NOT NULL,
  body_en text NOT NULL,
  body_ml text NOT NULL,
  media_urls text[] NOT NULL DEFAULT '{}',
  event_at timestamptz,
  location text,
  audience post_audience NOT NULL DEFAULT 'all',
  audience_area_ids uuid[] NOT NULL DEFAULT '{}',
  visibility visibility_level NOT NULL DEFAULT 'public',
  pinned boolean NOT NULL DEFAULT false,
  publish_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  related_member_id uuid REFERENCES members(id),
  send_whatsapp boolean NOT NULL DEFAULT false,
  whatsapp_batch_id uuid,
  author_id uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE wa_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  category wa_category NOT NULL,
  language text NOT NULL DEFAULT 'ml',
  body_preview text NOT NULL,
  variables text[] NOT NULL DEFAULT '{}',
  meta_status text NOT NULL DEFAULT 'APPROVED',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE wa_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template text NOT NULL,
  audience_description text NOT NULL,
  recipient_count int NOT NULL DEFAULT 0,
  estimated_cost numeric(10,2) NOT NULL DEFAULT 0,
  related_post_id uuid REFERENCES posts(id),
  status text NOT NULL DEFAULT 'queued',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE wa_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid REFERENCES wa_batches(id),
  to_phone text NOT NULL,
  household_id uuid REFERENCES households(id),
  member_id uuid REFERENCES members(id),
  template text NOT NULL,
  variables jsonb NOT NULL DEFAULT '{}'::jsonb,
  wa_message_id text,
  status wa_status NOT NULL DEFAULT 'queued',
  error text,
  cost_category wa_category NOT NULL DEFAULT 'utility',
  sent_at timestamptz,
  delivered_at timestamptz,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

-- Extra Modules (Phase 4 tables created upfront)
CREATE TABLE grave_plots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section text NOT NULL,
  plot_no text NOT NULL,
  is_occupied boolean NOT NULL DEFAULT false,
  lat double precision,
  lng double precision,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz,
  UNIQUE (section, plot_no)
);

CREATE TABLE graves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid REFERENCES members(id),
  plot_id uuid REFERENCES grave_plots(id),
  plot_no text NOT NULL,
  section text NOT NULL,
  burial_date date NOT NULL,
  lat double precision,
  lng double precision,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE nikahs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nikah_no text NOT NULL UNIQUE,
  groom_member_id uuid REFERENCES members(id),
  groom_name text NOT NULL,
  bride_member_id uuid REFERENCES members(id),
  bride_name text NOT NULL,
  date date NOT NULL,
  venue text,
  mahr text,
  witnesses jsonb NOT NULL DEFAULT '[]'::jsonb,
  wali text,
  officiated_by text,
  certificate_no text,
  verify_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE certificate_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_no text UNIQUE,
  household_id uuid NOT NULL REFERENCES households(id),
  member_id uuid REFERENCES members(id),
  type cert_type NOT NULL,
  purpose text NOT NULL,
  status approval_status NOT NULL DEFAULT 'pending',
  approved_by uuid REFERENCES profiles(id),
  approved_at timestamptz,
  pdf_url text,
  verify_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE welfare_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES households(id),
  type welfare_type NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  fund_id uuid REFERENCES funds(id),
  transaction_id uuid REFERENCES transactions(id),
  date date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE complaints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES households(id),
  subject text NOT NULL,
  body text NOT NULL,
  status complaint_status NOT NULL DEFAULT 'open',
  assigned_to uuid REFERENCES profiles(id),
  resolution text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type asset_type NOT NULL,
  details text,
  rent_amount numeric(12,2),
  tenant text,
  documents text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

CREATE TABLE audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  action text NOT NULL,
  table_name text NOT NULL,
  record_id uuid,
  before jsonb,
  after jsonb,
  ip text,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title_en text NOT NULL,
  title_ml text NOT NULL,
  body_en text,
  body_ml text,
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
