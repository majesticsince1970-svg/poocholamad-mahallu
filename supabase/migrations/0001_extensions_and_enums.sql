-- 0001_extensions_and_enums.sql
-- Poocholamad Mahallu — Extensions and Domain Enums

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- Roles
CREATE TYPE app_role AS ENUM (
  'super_admin',
  'committee_admin',
  'treasurer',
  'coordinator',
  'household',
  'public'
);

CREATE TYPE visibility_level AS ENUM ('public', 'members', 'private');

-- Household & Census
CREATE TYPE ration_card_type AS ENUM ('APL', 'BPL', 'AAY', 'none');
CREATE TYPE ownership_type AS ENUM ('own', 'rented');
CREATE TYPE household_status AS ENUM ('active', 'moved_out', 'merged', 'inactive');
CREATE TYPE gender_type AS ENUM ('male', 'female', 'other');
CREATE TYPE marital_status AS ENUM ('single', 'married', 'widowed', 'divorced');
CREATE TYPE life_event_type AS ENUM (
  'birth',
  'nikah',
  'death',
  'moved_in',
  'moved_out',
  'new_household'
);

-- Change Requests
CREATE TYPE change_entity AS ENUM ('household', 'member');
CREATE TYPE change_action AS ENUM ('create', 'update', 'delete');
CREATE TYPE approval_status AS ENUM ('pending', 'approved', 'rejected');

-- Subscriptions & Accounts
CREATE TYPE due_status AS ENUM ('due', 'partial', 'paid', 'waived');
CREATE TYPE payment_method AS ENUM ('cash', 'upi', 'bank', 'online');
CREATE TYPE payment_purpose AS ENUM ('subscription', 'donation', 'zakat', 'other');
CREATE TYPE payment_status AS ENUM ('valid', 'cancelled');
CREATE TYPE account_head_type AS ENUM ('income', 'expense');
CREATE TYPE money_account_type AS ENUM ('cash', 'bank', 'upi');
CREATE TYPE tx_type AS ENUM ('income', 'expense', 'transfer');
CREATE TYPE tx_source AS ENUM ('manual', 'payment');
CREATE TYPE tx_status AS ENUM ('draft', 'pending_approval', 'approved', 'rejected');

-- Directory & Posts
CREATE TYPE person_category AS ENUM ('committee', 'staff', 'service', 'other');
CREATE TYPE post_type AS ENUM ('notice', 'event', 'death', 'meeting', 'ramadan', 'urgent');
CREATE TYPE post_audience AS ENUM ('all', 'areas', 'committee');

-- WhatsApp
CREATE TYPE wa_category AS ENUM ('authentication', 'utility', 'marketing');
CREATE TYPE wa_status AS ENUM ('queued', 'sent', 'delivered', 'read', 'failed');

-- Extra Modules (Phase 4 tables created upfront)
CREATE TYPE cert_type AS ENUM ('residence', 'membership', 'noc', 'nikah', 'character');
CREATE TYPE welfare_type AS ENUM ('medical', 'education', 'marriage', 'housing', 'food', 'other');
CREATE TYPE complaint_status AS ENUM ('open', 'in_progress', 'resolved', 'closed');
CREATE TYPE asset_type AS ENUM ('land', 'shop', 'building', 'equipment');
