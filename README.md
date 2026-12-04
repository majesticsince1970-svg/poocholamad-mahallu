# Poocholamad Mahallu Web Application

Digital portal for the **Poocholamad Mahallu Committee** (Kerala, India) — built with **React 18 + Vite + TypeScript + Tailwind CSS + TanStack Query + i18next (Malayalam/English) + Supabase (Postgres, Auth, RLS, Realtime, Storage, Edge Functions)**.

---

## 1. Local Setup (`.env`)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   ```
3. Fill in your Supabase project credentials in `.env`:
   ```env
   VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
   ```
   > **Note:** When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set, the app connects exclusively to Supabase (all Demo Mode data and quick demo logins are disabled). If they are omitted, the app starts in clearly labeled local Demo Mode for UI preview.

4. Start the dev server:
   ```bash
   npm run dev
   ```

---

## 2. Supabase Backend Deployment

### Install & Link Supabase CLI
```bash
brew install supabase/tap/supabase
supabase login
supabase link --project-ref <your-project-ref>
```

### Push Database Migrations (`0001`–`0009`)
```bash
supabase db push
```
This creates all tables, triggers (`audit_log`, payment→income sync), `pg_trgm` bilingual search indexes, RLS policies, column-level `pin_hash` protection, views (`public_people_v`, `members_people_v`, `public_posts_v`, reporting views), RPCs (`global_search`, `approve_change_request`, `reject_change_request`, `verify_public_token`, `generate_monthly_dues`), and enables Supabase Realtime on `change_requests`, `notifications`, `households`, and `members`.

### Seed Sample Data & Verify RLS Tests (Optional for Staging)
```bash
# Load 40 households (PMC-127..PMC-166), ~150 members, 8 areas, and 6 role test logins
psql "$DATABASE_URL" -f supabase/seed.sql

# Run automated SQL RLS isolation tests across anon, household, coordinator & secretary roles
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_tests.sql

# Remove all seeded test records cleanly before production go-live:
psql "$DATABASE_URL" -f supabase/reset_seed.sql
```

### Configure Edge Function Secrets (Never expose these in frontend `.env`)
```bash
supabase secrets set \
  WA_TOKEN="<meta-whatsapp-cloud-api-token>" \
  WA_PHONE_NUMBER_ID="<meta-phone-number-id>" \
  WA_VERIFY_TOKEN="<webhook-verify-token>" \
  WA_APP_SECRET="<meta-app-secret>"
```
(`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically by Supabase Edge Functions.)

### Deploy Edge Functions
```bash
# Public OTP send & verify endpoint (issues real Supabase Auth JWT session + server-side Admin PIN verification)
supabase functions deploy wa-otp --no-verify-jwt

# Super-Admin user provisioning endpoint (creates auth.users + profiles + server-hashed PINs)
supabase functions deploy admin-users
```

---

## 3. Vercel Frontend Deployment

1. Import this repository in [Vercel](https://vercel.com).
2. Framework Preset: **Vite** (`npm run build`, output directory `dist`).
3. SPA routing is pre-configured in [vercel.json](vercel.json).
4. Add Environment Variables in Vercel Project Settings → Environment Variables:
   - `VITE_SUPABASE_URL` = `https://<your-project-ref>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `<your-anon-public-key>`
5. Deploy!

---

## 4. Seeded Test Accounts (when `supabase/seed.sql` is loaded)

| Role | Phone | Admin PIN | Scope |
|---|---|---|---|
| `super_admin` (President) | `+919847010001` | `1234` | Full access |
| `committee_admin` (Secretary) | `+919847010002` | `1234` | Census, Approvals, Directory |
| `treasurer` | `+919847010003` | `1234` | Finance, Subscriptions, Read-only Census |
| `coordinator` | `+919847010010` | `1234` | Areas `A1` & `A2` only |
| `household` (PMC-127) | `+919847020001` | — | Own household only |
| `household` (PMC-128) | `+919847020002` | — | Own household only |
