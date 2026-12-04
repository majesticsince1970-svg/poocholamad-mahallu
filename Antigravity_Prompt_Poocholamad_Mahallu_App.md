# Antigravity Build Prompt — Poocholamad Mahallu App

> Copy everything below this line into Antigravity. It is written so the agent can build the whole app phase by phase. Ask it to finish and test one phase before starting the next.

---

## 0. ROLE AND GOAL

You are a senior full-stack engineer. Build a complete, production-ready web application called **"Poocholamad Mahallu"** for the **Poocholamad Mahallu Committee**, the committee of a mosque community (Mahallu) in Kerala, India, with about **400 households and ~2,000 members**.

The app is the single digital home of the Mahallu. It must:

1. Hold the **Mahallu configuration** (mosque profile, areas/wards, fee rules, account heads, funds, numbering, templates).
2. Keep a **census of every household and every member**, kept up to date by families themselves (with committee approval).
3. Track a **monthly subscription (varisankhya)** for every household, with receipts and a live pending/defaulters list.
4. Run the **mosque accounts**: income, expenses, separate funds, bill photos, approvals, cash/bank book and reports.
5. Keep a **directory of committee members and other key people** (Imam, Muezzin, Madrasa staff, services), with **public / members / private** visibility per field.
6. Publish **news and notices** (events, meetings, death/janaza notices, Ramadan timetable).
7. Send **WhatsApp messages** (OTP, receipts, reminders, alerts, news) through the official **WhatsApp Business Cloud API**.
8. Provide **dashboards and reports** where **every number, name and row is clickable and drills down** to the record behind it.

**Non-negotiable quality bar:** every page is connected. Any household, member, payment, transaction, person, post or report row shown anywhere is a link to its detail page, and every detail page links back to everything related to it. No dead ends, no orphan pages.

---

## 1. TECH STACK AND PROJECT SETUP

- **Frontend:** React 18 + Vite + TypeScript, Tailwind CSS, shadcn/ui components, lucide-react icons.
- **Routing:** React Router v6 with nested layouts and URL-driven state (filters, tabs, pagination and date ranges live in the URL query string so every view is shareable and back-button safe).
- **Data:** Supabase (Postgres, Auth, Storage, Edge Functions, Row Level Security, pg_cron). Use `@supabase/supabase-js` v2 and **TanStack Query** for fetching/caching. Mutations invalidate related queries so every page stays in sync.
- **Forms:** react-hook-form + zod validation.
- **Tables:** TanStack Table (sorting, filtering, column visibility, CSV/Excel export).
- **Charts:** Recharts.
- **PDF:** @react-pdf/renderer for receipts, certificates, reports and QR cards. **Excel:** SheetJS (xlsx).
- **i18n:** i18next with **Malayalam (default) and English**, toggle in the header, saved per user. Font: Noto Sans Malayalam + Inter/Poppins.
- **Dates:** date-fns, timezone **Asia/Kolkata**. Currency **INR (₹)**, Indian number format (1,00,000).
- **Hosting:** Vercel (SPA rewrites to index.html). Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Server secrets in Supabase only: `WA_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_VERIFY_TOKEN`, `WA_APP_SECRET`.
- **PWA:** installable on Android home screen (manifest + service worker, offline shell).
- **Folder structure:** `src/app` (routes/layouts), `src/features/<module>` (pages, components, hooks, api), `src/components/ui`, `src/lib` (supabase client, i18n, formatters, permissions), `supabase/migrations`, `supabase/functions`.
- All database changes as **SQL migration files** in `supabase/migrations`. Generate TypeScript types from the schema.

---

## 2. DESIGN SYSTEM AND UX

- **Look:** clean, modern, respectful. Primary deep green `#0E8A62`, dark `#073B33`, gold accent `#E9A93A`, coral for warnings `#EF6B4F`, violet `#6D5BD0`, sky `#2F80ED`, cream background `#FBF8F1`. Rounded cards (12–16px), soft shadows, generous spacing.
- **Mobile-first.** Families and coordinators use cheap Android phones. Big touch targets (min 44px), large readable fonts (16px base), simple words, icons with labels.
- **Elder-friendly:** one main action per screen, clear confirmation messages, no hidden gestures.
- **Layouts:**
  - **Public layout:** top bar + footer, no login.
  - **Household (member) layout:** bottom navigation on mobile: Home · Dues · News · Contacts · Profile.
  - **Admin layout:** collapsible left sidebar on desktop, drawer on mobile; top bar with **global search**, language toggle, notifications bell and user menu.
- **Every list page:** search box, filters (in URL), sort, pagination, export (CSV/Excel/PDF), empty state with a helpful action, skeleton loaders.
- **Every detail page:** header card with key facts and status badges, action buttons, **tabs for related data**, **breadcrumbs**, and a "Related" side panel with links.
- **Feedback:** toasts for success/error, confirmation dialogs for destructive actions, inline validation messages in the current language.
- **Accessibility:** labels on all inputs, keyboard navigation, color contrast AA.

---

## 3. USERS, ROLES AND PERMISSIONS

### Authentication
- Login with **phone number + OTP**. OTP is delivered **on WhatsApp** via an Edge Function (authentication template); fall back to SMS (Supabase phone auth provider) if WhatsApp fails.
- One household can link **up to 3 phone numbers** (e.g. father, son abroad, mother). Each phone is one user linked to the same household.
- Admin roles must also set a **4-digit PIN** as a second factor on new devices.
- Session timeout: 30 days for households, 12 hours for admins.

### Roles
| Role | Who | Access |
|---|---|---|
| `super_admin` | President + 1 technical admin | Everything, including settings, users/roles, delete/restore, audit log |
| `committee_admin` | Secretary / Joint Secretary | Households, members, approvals, people directory, news, WhatsApp, certificates, qabarstan, nikah |
| `treasurer` | Treasurer (+ assistant) | Subscriptions, payments, income/expenses, funds, financial reports; read-only on households |
| `coordinator` | One volunteer per area | Only households in **their assigned area(s)**: view, propose edits, record cash payments, send reminders |
| `household` | Each family's linked phones | Own household and members (view + request changes), own dues and receipts, news, public + members directory, certificate requests |
| `public` | Not logged in | Public pages only |

- Build a central `can(user, action, resource)` helper and a `<Can>` component to hide or show buttons. **Never rely on the UI alone:** enforce everything with **Supabase RLS policies** and security-definer helper functions (`auth_role()`, `auth_household_id()`, `auth_area_ids()`).
- Large expenses above a configurable limit (default ₹5,000) need `super_admin` approval.

### Visibility levels (per field / per record)
- `public`: anyone, even without login.
- `members`: any logged-in household.
- `private`: the owning household + admins with access.

Store visibility on contact fields (e.g. `phone_visibility`) and on posts. Expose public data through **database views** (e.g. `public_people_v`, `public_posts_v`) so private columns never leave the database.

---

## 4. MAHALLU CONFIGURATION (Settings module)

Route: `/admin/settings`, `super_admin` only (some sections also open to `committee_admin` / `treasurer`, as marked). Tabs:

1. **Mahallu profile:** name (EN/ML), registration number, mosque name, address, map location, phone, email, logo, mosque photos, bank account details (shown to members), UPI ID and QR, Jumu'ah time, about text (EN/ML).
2. **Areas / wards:** CRUD list (name EN/ML, code, description, coordinator(s)). Each area links to its households list and its collection report.
3. **Subscription rules** (also treasurer): fee categories (Standard, Reduced, Exempt, plus custom) with monthly amount; effective-from date (keep history of fee changes); due day of month (default 1); reminder day (default 5); grace months before "defaulter"; whether advance payment is allowed; financial year start (default April).
4. **Account heads** (also treasurer): income heads and expense heads (name EN/ML, type, default fund, active flag). Seed defaults: *Income:* Subscription, Friday collection, General donation, Zakat, Sadaqa, Shop/land rent, Ramadan collection, Eid collection, Madrasa fees, Other. *Expense:* Imam salary, Muezzin salary, Madrasa staff salary, Electricity, Water, Repairs & maintenance, Construction, Cleaning, Iftar/Ramadan, Events/Moulid, Welfare aid, Stationery/printing, Other.
5. **Funds** (also treasurer): General, Zakat (restricted), Construction/Building, Ramadan, plus custom. Flag "restricted" funds whose money cannot be spent on other purposes.
6. **Payment methods & accounts:** Cash in hand, Bank account(s), UPI. Opening balances per fund per account as of a start date.
7. **Numbering:** receipt number format (e.g. `PMC/{FY}/{0000}`), voucher number format for expenses, household code format (`PMC-{000}`), certificate number format. Auto-increment safely in Postgres (sequence per financial year).
8. **Roles & users:** list users, assign roles and areas, deactivate, reset PIN.
9. **WhatsApp:** connection status (test message button), template list with Meta approval status, default language, sender display name, monthly spend estimate.
10. **Notifications:** which events trigger WhatsApp (receipt, reminder, approval result, new post, janaza alert), reminder schedule.
11. **Prayer times:** manual table or calculation settings; Ramadan sahar/iftar timetable upload.
12. **Data & backup:** export all data (Excel zip), import households/members from CSV (with column mapping, preview, validation errors, dry-run), privacy notice text (EN/ML) and consent wording.

Every setting change is written to the audit log.

---

## 5. DATABASE SCHEMA (Supabase / Postgres)

Use `uuid` primary keys (`gen_random_uuid()`), `created_at`, `updated_at`, `created_by`, `updated_by` on all tables, and **soft delete** (`deleted_at`). Add indexes on all foreign keys and filter columns. Enable RLS on every table.

**Configuration**
- `mahallu_settings` (single row): profile fields, logo_url, upi_id, bank details, fy_start_month, due_day, reminder_day, defaulter_after_months, large_expense_limit, numbering formats, privacy_text_ml/en.
- `areas`: id, code, name_en, name_ml, description, sort_order, is_active.
- `area_coordinators`: area_id, profile_id.
- `fee_categories`: id, name_en, name_ml, monthly_amount, is_exempt, is_active.
- `fee_category_history`: fee_category_id, monthly_amount, effective_from.
- `account_heads`: id, type (`income`/`expense`), name_en, name_ml, default_fund_id, is_active.
- `funds`: id, name_en, name_ml, is_restricted, opening_balance, opening_date.
- `money_accounts`: id, name, type (`cash`/`bank`/`upi`), bank details, opening_balance.

**People and households**
- `households`: id, house_code (unique, e.g. PMC-127), house_name, head_member_id, area_id, address_line, landmark, post_office, pincode, lat, lng, ration_card_type (`APL`/`BPL`/`AAY`/`none`), ownership (`own`/`rented`), fee_category_id, custom_monthly_fee (nullable override), status (`active`/`moved_out`/`merged`/`inactive`), joined_on, left_on, notes (private), qr_token, consent_given_at.
- `members`: id, household_id, full_name, full_name_ml, relation_to_head, gender, dob, blood_group, phone, phone_visibility, email, education, occupation, workplace, is_abroad, abroad_country, marital_status, is_alive, date_of_death, photo_url, skills (text[]), is_blood_donor, is_volunteer, notes (private).
- `life_events`: id, member_id, household_id, type (`birth`/`nikah`/`death`/`moved_in`/`moved_out`/`new_household`), event_date, details (jsonb), linked records (nikah_id, grave_id).
- `profiles` (logins): id = auth.users.id, phone, display_name, role, household_id (nullable), is_active, pin_hash, language, last_login_at.
- `profile_areas`: profile_id, area_id (for coordinators).
- `change_requests`: id, household_id, requested_by, entity (`household`/`member`), entity_id (nullable for new), action (`create`/`update`/`delete`), old_data jsonb, new_data jsonb, status (`pending`/`approved`/`rejected`), reviewer_id, reviewed_at, review_note.

**Subscriptions and money**
- `subscription_dues`: id, household_id, period (date, first of month), amount, status (`due`/`partial`/`paid`/`waived`), paid_amount, waived_reason. Unique (household_id, period).
- `payments`: id, receipt_no (unique), household_id (nullable for non-member donors), payer_name, amount, method (`cash`/`upi`/`bank`/`online`), money_account_id, fund_id, purpose (`subscription`/`donation`/`zakat`/`other`), reference_no, gateway_ref, collected_by, paid_at, notes, status (`valid`/`cancelled`), cancel_reason.
- `payment_allocations`: payment_id, due_id, amount (supports one payment covering many months and partial payments).
- `transactions` (general ledger for all income and expense): id, voucher_no, type (`income`/`expense`/`transfer`), date, account_head_id, fund_id, money_account_id, amount, party_name, party_member_id (nullable), description, bill_url (storage path), source (`manual`/`payment`), payment_id (nullable), status (`draft`/`pending_approval`/`approved`/`rejected`), entered_by, approved_by, approved_at.
  - Every subscription/donation **payment automatically creates a matching income transaction** (trigger), and cancelling a payment reverses it. No double entry by hand.
- `fund_transfers`: from_fund_id, to_fund_id, amount, date, reason (blocked from restricted funds unless super_admin).

**Directory and content**
- `people`: id, member_id (nullable link to the census), name, name_ml, category (`committee`/`staff`/`service`/`other`), role_title (President, Vice President, Secretary, Joint Secretary, Treasurer, Committee Member, Imam/Khatib, Muezzin, Madrasa Sadr, Madrasa Teacher, Caretaker, Qabarstan in-charge, Ambulance, Electrician, Plumber, Doctor, Other), phone, phone_visibility, whatsapp, email, photo_url, term_start, term_end, is_current, sort_order, notes.
- `committees`: id, name (e.g. "Committee 2025–2028"), start_date, end_date, is_current; `people.committee_id` links office bearers to a term (history kept).
- `posts`: id, type (`notice`/`event`/`death`/`meeting`/`ramadan`/`urgent`), title_en, title_ml, body_en, body_ml, media_urls[], event_at, location, audience (`all`/`areas`/`committee`), audience_area_ids[], visibility, pinned, publish_at, expires_at, related_member_id (for death notices), send_whatsapp, whatsapp_batch_id, author_id.

**Communication**
- `wa_templates`: name, category (`authentication`/`utility`/`marketing`), language, body_preview, variables[], meta_status.
- `wa_batches`: id, template, audience description, recipient_count, estimated_cost, created_by, created_at, related_post_id, status.
- `wa_messages`: id, batch_id, to_phone, household_id, member_id, template, variables jsonb, wa_message_id, status (`queued`/`sent`/`delivered`/`read`/`failed`), error, cost_category, sent_at, delivered_at, read_at.

**Extra modules (Phase 4, create tables now)**
- `graves`: id, member_id, plot_no, section, burial_date, lat, lng, notes; `grave_plots` for free/used plots.
- `nikahs`: id, nikah_no, groom_member_id / groom_name, bride_member_id / bride_name, date, venue, mahr, witnesses, wali, officiated_by, certificate_no.
- `certificate_requests`: id, household_id, member_id, type (`residence`/`membership`/`noc`/`nikah`/`character`), purpose, status, approved_by, pdf_url, verify_token.
- `welfare_cases` (private): id, household_id, type (`medical`/`education`/`marriage`/`housing`/`food`/`other`), amount, fund_id, transaction_id, date, notes.
- `complaints`: id, household_id, subject, body, status, assigned_to, resolution.
- `assets`: id, name, type (`land`/`shop`/`building`/`equipment`), details, rent_amount, tenant, documents[].

**System**
- `audit_log`: id, user_id, action, table_name, record_id, before jsonb, after jsonb, ip, at. Write it with a generic trigger on all business tables.
- `notifications`: in-app notifications per profile (approval results, new posts, reminders).

**Views and functions (use these for reports and drill-downs)**
- `household_balance_v`: household_id, months_due, total_due, last_payment_at, months_behind.
- `defaulters_v`: households with `months_behind >= 1`, with area, head name, phones.
- `fund_balance_v`, `account_balance_v`: running balances.
- `monthly_income_expense_v`: per month × head × fund.
- `collection_by_area_v`: per area per month: expected, collected, pending, % collected.
- `census_summary_v`: counts by gender, age band, area, education, occupation, abroad, blood group.
- RPCs: `record_payment(household_id, months[], amount, method, ...)` (allocates oldest dues first, creates receipt and transaction atomically); `generate_monthly_dues(period)`; `approve_change_request(id)`; `cancel_payment(id, reason)`; `global_search(q)`.
- **pg_cron jobs:** generate dues on the due day; queue reminders on the reminder day; expire posts; nightly refresh of materialized report views if used.

**Storage buckets:** `public-media` (logos, post images, public photos); `private-docs` (bills, certificates, member photos), served only via signed URLs with RLS on `storage.objects`.

**Seed data:** 1 settings row, 8 areas, fee categories, account heads, funds, 1 cash + 1 bank account, 40 sample households with 150 members, 6 months of dues and payments, 60 transactions, committee and staff people, 10 posts. Seeds must be removable with one script before go-live.

---

## 6. PAGES AND ROUTES

### 6.1 Public (no login)
| Route | Page |
|---|---|
| `/` | Home: mosque name/photo, prayer and Jumu'ah times, latest public news, committee (public contacts), "Login" button |
| `/news`, `/news/:id` | Public posts list and detail |
| `/committee` | Current committee and public contacts |
| `/about` | About the Mahallu, address, map, bank/UPI for donations |
| `/verify/:token` | Verify a receipt or certificate by QR (shows only validity, number, date and name) |
| `/login`, `/login/verify` | Phone → OTP → PIN (admins) |
| `/privacy` | Privacy notice (EN/ML) |

### 6.2 Household app (`/my/...`, role `household`)
| Route | Page | Links to |
|---|---|---|
| `/my` | Home: family card, members summary, dues status card (paid/pending months), latest 3 notices, quick actions | members, dues, post detail |
| `/my/family` | Household details + members list | `/my/family/members/:id`, edit request |
| `/my/family/members/:id` | Member detail (own family only) | edit request, life events |
| `/my/family/request/new` | Request change: edit household, add member, edit member, report birth/nikah/death, add phone | creates `change_requests` |
| `/my/requests` | My requests and their status | request detail |
| `/my/dues` | 12-month paid/unpaid grid per financial year, total pending, **Pay by UPI** button, history | `/my/receipts/:id` |
| `/my/receipts`, `/my/receipts/:id` | Receipts list and PDF view/download/share to WhatsApp | |
| `/my/news`, `/my/news/:id` | Posts for members (including area-targeted) | |
| `/my/contacts` | Committee, staff and services (public + members-level contacts) with tap-to-call / tap-to-WhatsApp | |
| `/my/certificates` | Request and download certificates | |
| `/my/profile` | Language, linked phones, logout, privacy | |

### 6.3 Admin app (`/admin/...`)
Sidebar groups and routes:

**Dashboard**: `/admin`
- KPI cards: households (active), members, collected this month vs expected, pending households, fund balances, cash in hand, pending approvals, unread complaints.
- Charts: last 12 months collection, income vs expense, collection % by area.
- Lists: top defaulters, recent payments, pending change requests, upcoming events, recent deaths/births.
- **Every card, bar, slice and row is clickable** → opens the filtered list or report behind it (e.g. "88 pending" → `/admin/subscriptions/pending?period=2026-11`; an area bar → `/admin/reports/collection?area=<id>`).

**Census**
- `/admin/households`: table (code, house name, head, area, members count, phones, fee category, months behind badge, status). Filters: area, status, fee category, months behind, ration card, has abroad member. Bulk: assign area, change fee category, print QR cards, send WhatsApp.
- `/admin/households/new`, `/admin/households/:id/edit`
- `/admin/households/:id`: **Household 360° page.** Header (code, name, area link, head link, status, months-behind badge, QR). Tabs:
  1. Members (each → member page)
  2. Dues & payments (grid + payments list, each → receipt; "Record payment" button)
  3. Life events
  4. Change requests
  5. Certificates
  6. Welfare (private, permission-gated)
  7. WhatsApp messages sent
  8. Logins (linked phones)
  9. Audit history
  Related panel: area page, coordinator, map, other households in same area.
- `/admin/members`: all members table with filters (area, gender, age range, blood group, education, occupation, abroad, marital status, alive/deceased, skills, blood donor, volunteer). Each row → member page; household cell → household page.
- `/admin/members/:id`: member detail with links to household, life events, nikah record, grave record, people/directory entry, certificates.
- `/admin/approvals`: queue of change requests with **side-by-side old vs new diff**, approve/reject with note; links to household and member.
- `/admin/areas`, `/admin/areas/:id`: area page with households list, coordinators, collection this month, census summary, defaulters in area.

**Subscriptions**
- `/admin/subscriptions`: monthly overview for selected period: expected, collected, pending, % by area (each clickable).
- `/admin/subscriptions/pending`: defaulters list: house, area, head, phone, months behind, total due, last payment; filter 1 / 3 / 6+ months, area; actions: **Record payment**, **Send reminder**, **Bulk remind selected**, export.
- `/admin/subscriptions/record`: fast payment entry: search household by code/name/phone or **scan QR** → shows pending months → tick months (oldest pre-selected) → amount auto-calculated → method → save → receipt PDF + WhatsApp receipt. Must be usable in 10 seconds on a phone.
- `/admin/payments`, `/admin/payments/:id`: all receipts; detail shows allocations (links to dues/months), linked transaction, household, collector; cancel with reason (super_admin/treasurer).
- `/admin/subscriptions/generate`: manual "generate dues for month" (idempotent) and waive dues (with reason).

**Accounts**
- `/admin/accounts`: overview: balances by fund and by money account, this month income/expense, pending approvals.
- `/admin/accounts/transactions`: ledger table with filters (date range, type, head, fund, account, status, entered by); each row → detail; bill icon opens the bill photo.
- `/admin/accounts/transactions/new?type=income|expense`: form with bill photo upload (camera on mobile), auto voucher number, approval flow above the limit.
- `/admin/accounts/transactions/:id`: detail, bill preview, approval history, link to payment/receipt if auto-created, link to household/member if party is a member.
- `/admin/accounts/funds`, `/admin/accounts/funds/:id`: fund statement (opening, income, expense, transfers, closing) with drill-down to transactions.
- `/admin/accounts/cash-book`, `/admin/accounts/bank-book`: day-wise running balance per money account.
- `/admin/accounts/approvals`: expenses waiting for approval.
- `/admin/accounts/transfers`: fund and account transfers.

**People & Committee**
- `/admin/people`: directory table by category; visibility badges per field.
- `/admin/people/:id`: detail; link to member record if linked; committee term history.
- `/admin/committees`, `/admin/committees/:id`: committee terms with office bearers; mark current; past committees kept as history.

**Communication**
- `/admin/posts`, `/admin/posts/new`, `/admin/posts/:id`: create/edit post in EN/ML, image/PDF, audience (all/areas/committee), visibility, pin, schedule, expiry, "also send on WhatsApp". Death notice type: pick member from census → auto-fills name/house, on publish marks member deceased (after confirmation) and offers to create a grave record.
- `/admin/whatsapp`: broadcast composer: choose template → fill variables → choose audience (all households, areas, defaulters, committee, custom selection from any filtered list) → **preview recipient count and estimated cost** → confirm → send in batches.
- `/admin/whatsapp/batches/:id`: delivery dashboard (queued/sent/delivered/read/failed), failed list with retry, each recipient → household page.
- `/admin/whatsapp/templates`: templates and Meta status.

**Records (Phase 4)**
- `/admin/qabarstan`, `/admin/qabarstan/:id`: grave register and plot map; links to member.
- `/admin/nikah`, `/admin/nikah/:id`: nikah register; links to both members/households; print certificate.
- `/admin/certificates`: requests queue → approve → generate PDF with QR verify link.
- `/admin/welfare`: private welfare cases; links to household and the expense transaction.
- `/admin/complaints`: complaints and suggestions with status.
- `/admin/assets`: assets and rent; rent receipts post to income.

**Reports**: `/admin/reports` (see section 8)

**System**
- `/admin/settings` (section 4)
- `/admin/users`: logins, roles, areas
- `/admin/audit`: audit log viewer with filters; each entry links to the record
- `/admin/import`: CSV import wizard

---

## 7. NAVIGATION AND CONNECTIVITY RULES (must follow everywhere)

1. **Everything is a link.** Any household code/name → `/admin/households/:id`; member name → `/admin/members/:id`; receipt no → `/admin/payments/:id`; voucher no → `/admin/accounts/transactions/:id`; area → `/admin/areas/:id`; fund → `/admin/accounts/funds/:id`; person → `/admin/people/:id`; post → `/admin/posts/:id`. Build a shared `<EntityLink type id label />` component and use it in every table, card and report.
2. **Drill-down from every number.** KPI cards, chart bars/points/slices and report cells navigate to the filtered list that produces that number, passing filters in the URL. The destination shows the active filters as removable chips and a "Back to report" link.
3. **Breadcrumbs** on every admin page (e.g. Dashboard › Areas › Area 3 › PMC-127 Thottathil › Payments › PMC/2026/1184).
4. **Related panel** on every detail page listing linked records (household ↔ members ↔ payments ↔ dues ↔ transactions ↔ certificates ↔ life events ↔ graves ↔ nikah ↔ WhatsApp messages ↔ audit entries).
5. **Global search** (Ctrl/⌘+K and the header search box): searches households (code, name, phone), members (name, phone), receipts, vouchers, people, posts. Results grouped by type, keyboard navigable, open the detail page. Backed by the `global_search` RPC with trigram indexes (`pg_trgm`).
6. **Quick actions** in context: from a household page "Record payment", "Add member", "Send WhatsApp", "Print QR"; from a member page "Report death", "Record nikah", "Issue certificate"; from the defaulters list "Remind" per row.
7. **URL state:** filters, tabs, sort, page and date range are in the query string so links can be shared and the back button restores the exact view.
8. **Role-aware navigation:** menu items and buttons a role cannot use are hidden; direct URL access shows a friendly "No permission" page with a link home.
9. **Cross-module sync:** recording a payment updates dues, the household 360° page, dashboard KPIs, fund balance, cash book and reports immediately (TanStack Query invalidation + Supabase Realtime on `payments`, `transactions`, `change_requests`, `posts`).
10. **No dead ends:** every empty state offers the next action; every form returns to the record it created; 404 page links to dashboard and search.

---

## 8. REPORTS (`/admin/reports`)

Report hub with cards grouped by category. Every report has: date/period selector, area/fund filters, summary totals on top, chart, detailed table with drill-down links, and **Export PDF (with Mahallu letterhead) / Excel / Print**. Saved filter presets per user.

**Census**
1. Population summary: totals by gender, age bands (0–5, 6–12, 13–17, 18–30, 31–45, 46–60, 60+), area → click any cell to see the members list.
2. Households by area, ration card type, ownership, fee category.
3. Education and occupation summary.
4. Members abroad by country.
5. Blood group directory (members-only contacts respected).
6. Births, nikahs, deaths in a period (life events).
7. Voters / adults (18+) list by area.
8. Data completeness: households missing phone, location, members' DOB etc. (for the onboarding drive), by area and coordinator.

**Subscriptions**
9. Monthly collection: expected vs collected vs pending by area.
10. Defaulters: 1 / 3 / 6 / 12+ months with total due, by area and coordinator.
11. Household statement: all dues and payments for one household (printable, shareable).
12. Collector report: payments collected by each coordinator/treasurer per day/month (cash reconciliation).
13. Advance payments and waived dues.
14. Year summary: 12-month grid of all households (paid/unpaid heat map).

**Accounts**
15. Income & expenditure statement (period, by head, by fund).
16. Receipts & payments account.
17. Fund statements (opening, in, out, transfers, closing).
18. Cash book and bank book.
19. Head-wise monthly trend (12 months).
20. Expenses with/without bills (audit check), pending approvals.
21. Annual report for the general body meeting: combines census summary, collection summary, income & expenditure, fund balances and committee list in one PDF.

**Communication**
22. WhatsApp usage and cost by month and category; delivery/read rates per batch.

---

## 9. KEY WORKFLOWS (implement exactly)

1. **Household self-update:** household submits change → `change_requests` row (pending) → notification to area coordinator + committee_admin → reviewer sees diff → approve (applies change in a transaction, writes audit, logs life event if any) or reject with note → household gets in-app + WhatsApp result.
2. **Monthly dues:** pg_cron on the due day calls `generate_monthly_dues(period)` for all active, non-exempt households using the fee in effect for that month (custom fee overrides category). Idempotent.
3. **Record payment:** select household → pending months pre-ticked oldest first → amount → method → `record_payment` RPC (atomic: payment, allocations, due status, income transaction, receipt number) → receipt PDF → WhatsApp `payment_receipt` template → toast with "View receipt" link.
4. **Online UPI payment (Phase 4):** Razorpay payment link/order from an Edge Function → webhook verifies signature → calls `record_payment` with method `online` → receipt sent. Until then, show the Mahallu UPI QR and let the treasurer confirm.
5. **Reminders:** on reminder day, queue `dues_reminder` for households with months_behind ≥ 1 (skip exempt, skip opted-out); manual bulk reminders from the defaulters list; never more than one reminder per household per 7 days.
6. **Expense entry:** treasurer creates expense with bill photo → if amount > limit status `pending_approval` → super_admin approves → posted to ledger. Restricted funds cannot pay for unrelated heads (validation).
7. **Death / janaza notice:** committee_admin picks member → form (janaza time, place, burial place) → publish → post pinned, WhatsApp `janaza_alert` to all (or selected areas), member marked deceased with date (after confirm), life event created, prompt to create grave record.
8. **Certificate:** household requests → committee_admin reviews → generate numbered PDF with Mahallu letterhead, signature line and QR → `/verify/:token` confirms authenticity.
9. **CSV import:** upload → map columns → validate (duplicates by house code/phone, missing required fields) → preview errors → import → summary with links to imported households.

---

## 10. WHATSAPP BUSINESS CLOUD API (Supabase Edge Functions)

- `wa-send`: input template name, language (`ml` default, `en`), recipients, variables. Normalise phones to E.164 (+91). Respect rate limits, send in batches of 50 with retry and exponential backoff, write each message to `wa_messages`.
- `wa-webhook`: GET verification with `WA_VERIFY_TOKEN`; POST verifies `X-Hub-Signature-256` with `WA_APP_SECRET`; updates message status (sent/delivered/read/failed); stores incoming replies as notifications for the committee.
- `wa-otp`: generates OTP, stores a hash with 5-minute expiry and attempt limit, sends via authentication template; verify endpoint issues the Supabase session.
- Templates to create (Malayalam + English): `otp_login` (authentication), `payment_receipt` (utility), `dues_reminder` (utility), `change_request_result` (utility), `janaza_alert` (utility), `news_update` (marketing), `meeting_notice` (utility/marketing as Meta approves).
- Broadcast screen shows an **estimated cost** using rates stored in settings (marketing ≈ ₹0.86–1.09, utility/authentication ≈ ₹0.115–0.145 per message + 18% GST; editable).
- Opt-out: if a member replies "STOP", mark the phone opted-out for marketing templates.

---

## 11. SECURITY, PRIVACY AND DATA QUALITY

- RLS on every table; write and test policies for each role (include SQL tests). Households can only `select` their own household/members/dues/payments/requests; they can only `insert` change_requests and certificate requests.
- Private fields never sent to clients without permission (use views / column-level grants).
- Signed URLs for private files (expire in 10 minutes).
- Audit trigger on all business tables; nothing hard-deleted (soft delete + restore for super_admin).
- Rate-limit OTP requests per phone and IP.
- Do not store Aadhaar numbers (optional last 4 digits only).
- Consent checkbox and timestamp at household registration; privacy notice in Malayalam.
- Validation: unique house codes, Indian phone format, DOB not in future, amounts > 0, one head of household per household, a member belongs to exactly one household (moving creates a life event).
- Daily Supabase backups (Pro plan) + monthly full Excel export from settings.

---

## 12. BUILD PHASES (stop and show me after each phase)

**Phase 1: Foundation & Census**
Project setup, design system, layouts, i18n (ML/EN), auth (phone OTP, PIN for admins), roles and RLS, settings (profile, areas, fee categories, users), households, members, life events, change requests and approvals, people and committees directory, public pages, global search, breadcrumbs, `EntityLink`, audit log, CSV import, seed data.

**Phase 2: Subscriptions & Accounts**
Dues generation (cron), record payment (QR scan, fast entry), receipts PDF, payments, defaulters, household statement, account heads, funds, money accounts, transactions with bills and approvals, auto income transaction from payments, cash/bank book, fund statements, dashboard KPIs with drill-down, all subscription and account reports.

**Phase 3: Communication**
Posts/news with audiences and visibility, death/janaza workflow, WhatsApp Edge Functions (send, webhook, OTP), templates, broadcast composer with cost estimate, delivery dashboard, reminders cron, in-app notifications, communication report.

**Phase 4: Extras**
UPI/Razorpay online payments, qabarstan register, nikah register, certificates with QR verify, welfare cases, complaints, assets and rent, prayer times and Ramadan timetable, blood donor finder, PWA polish, annual general body report.

---

## 13. ACCEPTANCE CRITERIA (test before saying a phase is done)

- A household user logging in sees only their own family, dues and receipts; trying another household's URL shows "No permission".
- A coordinator sees and edits only households in their areas.
- Recording a 3-month cash payment for PMC-127 creates 1 receipt, 3 allocations, 1 income transaction in the General fund, updates the dues grid, dashboard, cash book and reports, and sends a WhatsApp receipt, all without page reload.
- Clicking "88 pending" on the dashboard opens the pending list filtered for that month; clicking an area bar opens that area's collection; clicking a household opens its 360° page; clicking a receipt there opens the receipt; the breadcrumb leads back up the chain.
- Global search finds a household by code, by phone, and a member by partial name in Malayalam or English.
- Every report exports to PDF and Excel with the Mahallu letterhead, and every table row in a report links to its record.
- Switching language to English and back to Malayalam translates all labels, and dates/currency stay in Indian format.
- Lighthouse mobile score ≥ 90 for performance and accessibility on the household home page.
- All SQL migrations run cleanly on a fresh Supabase project; seed data can be removed with one script.

Start with **Phase 1**. Before writing code, show me the database migration plan, the route map and the RLS policy summary for approval.
