-- supabase/seed.sql
-- Removable realistic Kerala seed dataset for Poocholamad Mahallu
-- Every seeded UUID starts with '00000000-0000-4000-a000-' so reset_seed.sql removes them cleanly.

BEGIN;

-- 1. Mahallu Settings (single row)
INSERT INTO mahallu_settings (
  id, name_en, name_ml, registration_no, mosque_name_en, mosque_name_ml,
  address_en, address_ml, lat, lng, phone, email,
  bank_name, bank_account_no, bank_ifsc, bank_branch, upi_id, jumuah_time,
  about_en, about_ml, privacy_text_en, privacy_text_ml, consent_text_en, consent_text_ml
) VALUES (
  '00000000-0000-4000-a000-000000000001',
  'Poocholamad Mahallu Committee',
  'പൂച്ചോലമാട് മഹല്ല് കമ്മിറ്റി',
  'WAKF/MLP/1978/0412',
  'Poocholamad Juma Masjid',
  'പൂച്ചോലമാട് ജുമാ മസ്ജിദ്',
  'Poocholamad, Malappuram, Kerala 676505',
  'പൂച്ചോലമാട്, മലപ്പുറം, കേരളം 676505',
  11.0724, 76.0740,
  '+919847010001',
  'office@poocholamadmahallu.org',
  'Kerala Gramin Bank',
  '40218101004589',
  'KLGB0040218',
  'Malappuram Main',
  'poocholamadmahallu@okaxis',
  '12:45 PM',
  'Poocholamad Mahallu Committee serves around 400 households and 2,000 community members in Poocholamad, Kerala. We maintain the Juma Masjid, Madrasa, Qabarstan, welfare initiatives, and transparent community accounts.',
  'മലപ്പുറം ജില്ലയിലെ പൂച്ചോലമാട് പ്രദേശത്തെ ഏകദേശം 400 കുടുംബങ്ങളെയും 2,000 അംഗങ്ങളെയും സേവിക്കുന്ന മഹല്ല് കമ്മിറ്റിയാണ് പൂച്ചോലമാട് മഹല്ല് കമ്മിറ്റി. ജുമാ മസ്ജിദ്, മദ്രസ, ഖബർസ്ഥാൻ, ജീവകാരുണ്യ പ്രവർത്തനങ്ങൾ എന്നിവ സുതാര്യമായി നടത്തിവരുന്നു.',
  'Your family census data is collected solely for Mahallu administration, welfare support, and official certificates. Private phone numbers and notes are never shared publicly.',
  'നിങ്ങളുടെ കുടുംബ വിവരങ്ങൾ മഹല്ല് ഭരണത്തിനും ക്ഷേമപ്രവർത്തനങ്ങൾക്കും സർട്ടിഫിക്കറ്റുകൾക്കും വേണ്ടി മാത്രമാണ് ഉപയോഗിക്കുന്നത്. സ്വകാര്യ ഫോൺ നമ്പറുകൾ പൊതുവായി പങ്കുവെക്കില്ല.',
  'I consent to storing my household census information with Poocholamad Mahallu Committee for official Mahallu purposes.',
  'ഔദ്യോഗിക മഹല്ല് ആവശ്യങ്ങൾക്കായി എന്റെ കുടുംബ വിവരങ്ങൾ പൂച്ചോലമാട് മഹല്ല് കമ്മിറ്റിയിൽ സൂക്ഷിക്കാൻ ഞാൻ സമ്മതിക്കുന്നു.'
) ON CONFLICT DO NOTHING;

-- 2. Areas / Wards (8 areas)
INSERT INTO areas (id, code, name_en, name_ml, description, sort_order) VALUES
  ('00000000-0000-4000-a000-000000000101', 'A1', 'Masjid Central', 'മസ്ജിദ് സെൻട്രൽ', 'Around Juma Masjid and main road', 1),
  ('00000000-0000-4000-a000-000000000102', 'A2', 'North Angadi', 'വടക്ക് അങ്ങാടി', 'Northern market and school road', 2),
  ('00000000-0000-4000-a000-000000000103', 'A3', 'East Kunnu', 'കിഴക്ക് കുന്ന്', 'Eastern hill residential zone', 3),
  ('00000000-0000-4000-a000-000000000104', 'A4', 'South Padam', 'തെക്ക് പാടം', 'Southern paddy side residences', 4),
  ('00000000-0000-4000-a000-000000000105', 'A5', 'West Thodu', 'പടിഞ്ഞാറ് തോട്', 'Western canal lane', 5),
  ('00000000-0000-4000-a000-000000000106', 'A6', 'Madrasa Nagar', 'മദ്രസ നഗർ', 'Near Hidayathul Islam Madrasa', 6),
  ('00000000-0000-4000-a000-000000000107', 'A7', 'Pallipadi', 'പള്ളിപ്പടി', 'Pallipadi junction and colony', 7),
  ('00000000-0000-4000-a000-000000000108', 'A8', 'Puthentheruvu', 'പുത്തൻതെരുവ്', 'New extension road residences', 8)
ON CONFLICT DO NOTHING;

-- 3. Fee Categories
INSERT INTO fee_categories (id, name_en, name_ml, monthly_amount, is_exempt) VALUES
  ('00000000-0000-4000-a000-000000000201', 'Standard', 'സാധാരണ', 100.00, false),
  ('00000000-0000-4000-a000-000000000202', 'Reduced', 'ഇളവുള്ളത്', 50.00, false),
  ('00000000-0000-4000-a000-000000000203', 'Exempt', 'ഒഴിവാക്കപ്പെട്ടത്', 0.00, true)
ON CONFLICT DO NOTHING;

-- 4. Funds
INSERT INTO funds (id, name_en, name_ml, is_restricted, opening_balance, opening_date) VALUES
  ('00000000-0000-4000-a000-000000000301', 'General Fund', 'ജനറൽ ഫണ്ട്', false, 185000.00, '2026-04-01'),
  ('00000000-0000-4000-a000-000000000302', 'Zakat Fund', 'സകാത്ത് ഫണ്ട്', true, 72500.00, '2026-04-01'),
  ('00000000-0000-4000-a000-000000000303', 'Construction Fund', 'നിർമ്മാണ ഫണ്ട്', true, 240000.00, '2026-04-01'),
  ('00000000-0000-4000-a000-000000000304', 'Ramadan Fund', 'റമദാൻ ഫണ്ട്', false, 35000.00, '2026-04-01')
ON CONFLICT DO NOTHING;

-- 5. Account Heads (10 Income, 13 Expense)
INSERT INTO account_heads (id, type, name_en, name_ml, default_fund_id) VALUES
  ('00000000-0000-4000-a000-000000000401', 'income', 'Subscription', 'വരിസംഖ്യ', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000402', 'income', 'Friday Collection', 'ജുമുഅ പിരിവ്', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000403', 'income', 'General Donation', 'പൊതു സംഭാവന', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000404', 'income', 'Zakat', 'സകാത്ത്', '00000000-0000-4000-a000-000000000302'),
  ('00000000-0000-4000-a000-000000000405', 'income', 'Sadaqa', 'സദഖ', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000406', 'income', 'Shop/Land Rent', 'കട/ഭൂമി വാടക', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000407', 'income', 'Ramadan Collection', 'റമദാൻ പിരിവ്', '00000000-0000-4000-a000-000000000304'),
  ('00000000-0000-4000-a000-000000000408', 'income', 'Eid Collection', 'പെരുന്നാൾ പിരിവ്', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000409', 'income', 'Madrasa Fees', 'മദ്രസ ഫീസ്', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000410', 'income', 'Other Income', 'മറ്റു വരുമാനം', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000411', 'expense', 'Imam Salary', 'ഇമാം ശമ്പളം', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000412', 'expense', 'Muezzin Salary', 'മുഅദ്ദിൻ ശമ്പളം', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000413', 'expense', 'Madrasa Staff Salary', 'മദ്രസ അധ്യാപക ശമ്പളം', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000414', 'expense', 'Electricity', 'വൈദ്യുതി ബിൽ', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000415', 'expense', 'Water', 'വെള്ളം', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000416', 'expense', 'Repairs & Maintenance', 'അറ്റകുറ്റപ്പണികൾ', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000417', 'expense', 'Construction', 'നിർമ്മാണം', '00000000-0000-4000-a000-000000000303'),
  ('00000000-0000-4000-a000-000000000418', 'expense', 'Cleaning', 'ശുചീകരണം', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000419', 'expense', 'Iftar / Ramadan', 'ഇഫ്താർ / റമദാൻ', '00000000-0000-4000-a000-000000000304'),
  ('00000000-0000-4000-a000-000000000420', 'expense', 'Events / Moulid', 'പരിപാടികൾ / മൗലിദ്', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000421', 'expense', 'Welfare Aid', 'ജീവകാരുണ്യ സഹായം', '00000000-0000-4000-a000-000000000302'),
  ('00000000-0000-4000-a000-000000000422', 'expense', 'Stationery & Printing', 'സ്റ്റേഷനറി & പ്രിന്റിംഗ്', '00000000-0000-4000-a000-000000000301'),
  ('00000000-0000-4000-a000-000000000423', 'expense', 'Other Expense', 'മറ്റു ചെലവ്', '00000000-0000-4000-a000-000000000301')
ON CONFLICT DO NOTHING;

-- 6. Money Accounts
INSERT INTO money_accounts (id, name, type, opening_balance, opening_date) VALUES
  ('00000000-0000-4000-a000-000000000501', 'Cash in Hand', 'cash', 42500.00, '2026-04-01'),
  ('00000000-0000-4000-a000-000000000502', 'Kerala Gramin Bank - Main', 'bank', 490000.00, '2026-04-01')
ON CONFLICT DO NOTHING;

-- 7. Committees
INSERT INTO committees (id, name, name_ml, start_date, end_date, is_current) VALUES
  ('00000000-0000-4000-a000-000000000601', 'Committee 2025–2028', 'കമ്മിറ്റി 2025–2028', '2025-04-01', '2028-03-31', true),
  ('00000000-0000-4000-a000-000000000602', 'Committee 2022–2025', 'കമ്മിറ്റി 2022–2025', '2022-04-01', '2025-03-31', false)
ON CONFLICT DO NOTHING;

-- 8. Generate 40 sample households (PMC-127 .. PMC-166, strictly unique) & ~150 members (1 head per house)
DO $$
DECLARE
  house_names_en text[] := ARRAY[
    'Thottathil','Kunnath','Puthanpurayil','Vadakkethil','Moolayil','Kizhakkeveettil','Valiyaveettil','Cholakkal',
    'Karimbil','Pallipparambil','Kallungal','Parappurath','Kozhikkal','Nellikkal','Manakkad','Vellilamkandam',
    'Chemmala','Pookkodan','Arakkal','Melethil','Kottappuram','Naduvil','Perumpally','Tharayil',
    'Mundakkadan','Elayedath','Kannamkuzhi','Vattapparambil','Kalladi','Pattarkadavu','Eranhikkal','Thazhath',
    'Moothedath','Karuvath','Koyappathodi','Alungal','Panikkaveettil','Pulikkal','Marakkarakath','Chakkingal'
  ];
  house_names_ml text[] := ARRAY[
    'തോട്ടത്തിൽ','കുന്നത്ത്','പുത്തൻപുരയിൽ','വടക്കേതിൽ','മൂലയിൽ','കിഴക്കേവീട്ടിൽ','വലിയവീട്ടിൽ','ചോലക്കൽ',
    'കരിമ്പിൽ','പള്ളിപ്പറമ്പിൽ','കല്ലുങ്ങൽ','പറപ്പുറത്ത്','കോഴിക്കൽ','നെല്ലിക്കൽ','മനക്കാട്','വെള്ളിലംകണ്ടം',
    'ചെമ്മല','പൂക്കോടൻ','അറയ്ക്കൽ','മേലേതിൽ','കോട്ടപ്പുറം','നടുവിൽ','പെരുമ്പള്ളി','തറയിൽ',
    'മുണ്ടക്കടൻ','എളയേടത്ത്','കണ്ണംകുഴി','വട്ടപ്പറമ്പിൽ','കല്ലാടി','പട്ടർകടവ്','എരഞ്ഞിക്കൽ','താഴത്ത്',
    'മൂത്തേടത്ത്','കരുവത്ത്','കോയപ്പത്തൊടി','ആലുങ്ങൽ','പണിക്കവീട്ടിൽ','പുളിക്കൽ','മരക്കാറകത്ത്','ചക്കിങ്ങൽ'
  ];
  male_names text[] := ARRAY['Abdul Rahman','Mohammed Kunhi','Hameed','Basheer','Sulaiman','Ibrahim','Musthafa','Shihab','Niyas','Faisal','Rashid','Salman','Shafeeq','Anas','Ameen'];
  male_names_ml text[] := ARRAY['അബ്ദുൽ റഹ്മാൻ','മുഹമ്മദ് കുഞ്ഞി','ഹമീദ്','ബഷീർ','സുലൈമാൻ','ഇബ്രാഹിം','മുസ്തഫ','ശിഹാബ്','നിയാസ്','ഫൈസൽ','റാഷിദ്','സൽമാൻ','ഷഫീഖ്','അനസ്','അമീൻ'];
  female_names text[] := ARRAY['Fathima','Khadheeja','Amina','Ayisha','Rukhiya','Safiya','Zainaba','Nafeesa','Mariyam','Shameema','Haseena','Raseena'];
  female_names_ml text[] := ARRAY['ഫാത്തിമ','ഖദീജ','ആമിന','ആയിഷ','റുഖിയ','സഫിയ','സൈനബ','നഫീസ','മറിയം','ഷമീമ','ഹസീന','റസീന'];
  bloods text[] := ARRAY['A+','B+','O+','AB+','O-','A-'];
  countries text[] := ARRAY['UAE','Saudi Arabia','Qatar','Oman','Kuwait'];
  i int;
  code_num int;
  h_id uuid;
  head_id uuid;
  area_uuid uuid;
  fee_uuid uuid;
  m_idx int;
  m_id uuid;
  p_month date;
  pay_id uuid;
  due_id uuid;
  mon int;
BEGIN
  FOR i IN 1..40 LOOP
    code_num := 126 + i; -- PMC-127 .. PMC-166 (strictly unique, no collisions)
    h_id := ('00000000-0000-4000-a000-00000001' || lpad(i::text, 4, '0'))::uuid;
    head_id := ('00000000-0000-4000-a000-00000002' || lpad((i * 10)::text, 4, '0'))::uuid;
    area_uuid := ('00000000-0000-4000-a000-00000000010' || (((i - 1) % 8) + 1)::text)::uuid;
    fee_uuid := CASE
      WHEN i % 10 = 0 THEN '00000000-0000-4000-a000-000000000203'::uuid
      WHEN i % 4 = 0 THEN '00000000-0000-4000-a000-000000000202'::uuid
      ELSE '00000000-0000-4000-a000-000000000201'::uuid
    END;

    INSERT INTO households (
      id, house_code, house_name, house_name_ml, area_id, address_line, landmark,
      pincode, ration_card_type, ownership, fee_category_id, status, joined_on, consent_given_at
    ) VALUES (
      h_id,
      'PMC-' || lpad(code_num::text, 3, '0'),
      house_names_en[i] || ' House',
      house_names_ml[i] || ' ഹൗസ്',
      area_uuid,
      house_names_en[i] || ', Poocholamad',
      'Near Ward ' || (((i - 1) % 8) + 1) || ' Junction',
      '676505',
      (CASE WHEN i % 5 = 0 THEN 'BPL' WHEN i % 13 = 0 THEN 'AAY' ELSE 'APL' END)::ration_card_type,
      (CASE WHEN i % 7 = 0 THEN 'rented' ELSE 'own' END)::ownership_type,
      fee_uuid,
      'active',
      '2020-01-01'::date + (i * 15),
      now() - interval '30 days'
    ) ON CONFLICT DO NOTHING;

    -- Exactly one head of household per house
    INSERT INTO members (
      id, household_id, full_name, full_name_ml, relation_to_head, gender, dob,
      blood_group, phone, phone_visibility, education, occupation, is_abroad, abroad_country,
      marital_status, is_blood_donor, is_volunteer
    ) VALUES (
      head_id, h_id,
      male_names[((i - 1) % array_length(male_names, 1)) + 1] || ' ' || house_names_en[i],
      male_names_ml[((i - 1) % array_length(male_names_ml, 1)) + 1] || ' ' || house_names_ml[i],
      'head', 'male',
      ('1965-03-10'::date + (i * 200)),
      bloods[((i - 1) % array_length(bloods, 1)) + 1],
      '+9198470' || lpad((20000 + i)::text, 5, '0'),
      'private',
      CASE WHEN i % 3 = 0 THEN 'Graduate' ELSE 'SSLC / Plus Two' END,
      CASE WHEN i % 4 = 0 THEN 'Business' WHEN i % 3 = 0 THEN 'Expatriate' ELSE 'Agriculture / Driver' END,
      (i % 5 = 0),
      CASE WHEN i % 5 = 0 THEN countries[((i - 1) % array_length(countries, 1)) + 1] ELSE NULL END,
      'married', (i % 3 = 0), (i % 4 = 0)
    ) ON CONFLICT DO NOTHING;

    UPDATE households SET head_member_id = head_id WHERE id = h_id;

    -- Spouse
    INSERT INTO members (
      id, household_id, full_name, full_name_ml, relation_to_head, gender, dob,
      blood_group, phone, phone_visibility, education, occupation, marital_status
    ) VALUES (
      ('00000000-0000-4000-a000-00000002' || lpad((i * 10 + 1)::text, 4, '0'))::uuid,
      h_id,
      female_names[((i - 1) % array_length(female_names, 1)) + 1] || ' ' || house_names_en[i],
      female_names_ml[((i - 1) % array_length(female_names_ml, 1)) + 1],
      'spouse', 'female',
      ('1972-06-15'::date + (i * 180)),
      bloods[(i % array_length(bloods, 1)) + 1],
      NULL, 'private', 'SSLC', 'Homemaker', 'married'
    ) ON CONFLICT DO NOTHING;

    -- 2 to 3 children
    FOR m_idx IN 2..(CASE WHEN i % 3 = 0 THEN 4 ELSE 3 END) LOOP
      m_id := ('00000000-0000-4000-a000-00000002' || lpad((i * 10 + m_idx)::text, 4, '0'))::uuid;
      INSERT INTO members (
        id, household_id, full_name, full_name_ml, relation_to_head, gender, dob,
        blood_group, phone, phone_visibility, education, occupation, is_abroad, abroad_country,
        marital_status, is_blood_donor
      ) VALUES (
        m_id, h_id,
        CASE WHEN (i + m_idx) % 2 = 0
          THEN male_names[((i + m_idx) % array_length(male_names, 1)) + 1]
          ELSE female_names[((i + m_idx) % array_length(female_names, 1)) + 1]
        END || ' ' || house_names_en[i],
        CASE WHEN (i + m_idx) % 2 = 0
          THEN male_names_ml[((i + m_idx) % array_length(male_names_ml, 1)) + 1]
          ELSE female_names_ml[((i + m_idx) % array_length(female_names_ml, 1)) + 1]
        END,
        CASE WHEN (i + m_idx) % 2 = 0 THEN 'son' ELSE 'daughter' END,
        CASE WHEN (i + m_idx) % 2 = 0 THEN 'male'::gender_type ELSE 'female'::gender_type END,
        ('1996-01-01'::date + (i * 110 + m_idx * 900)),
        bloods[((i + m_idx) % array_length(bloods, 1)) + 1],
        CASE WHEN m_idx = 2 THEN '+9197460' || lpad((30000 + i)::text, 5, '0') ELSE NULL END,
        'private',
        CASE WHEN m_idx = 2 THEN 'B.Tech / Degree' ELSE 'School Student' END,
        CASE WHEN m_idx = 2 AND i % 3 = 0 THEN 'Software / Accounts' ELSE 'Student' END,
        (m_idx = 2 AND i % 4 = 1),
        CASE WHEN m_idx = 2 AND i % 4 = 1 THEN countries[(i % array_length(countries, 1)) + 1] ELSE NULL END,
        'single', (m_idx = 2 AND i % 2 = 0)
      ) ON CONFLICT DO NOTHING;
    END LOOP;

    -- 6 months of subscription dues (2026-07-01 .. 2026-12-01)
    IF i % 10 <> 0 THEN
      FOR mon IN 0..5 LOOP
        p_month := ('2026-07-01'::date + (mon || ' months')::interval)::date;
        due_id := ('00000000-0000-4000-a000-00000003' || lpad((i * 10 + mon)::text, 4, '0'))::uuid;
        INSERT INTO subscription_dues (id, household_id, period, amount, status, paid_amount)
        VALUES (
          due_id, h_id, p_month,
          CASE WHEN i % 4 = 0 THEN 50.00 ELSE 100.00 END,
          CASE WHEN (i % 5 = 0 AND mon >= 3) OR (i % 7 = 0 AND mon >= 4) THEN 'due'::due_status ELSE 'paid'::due_status END,
          CASE WHEN (i % 5 = 0 AND mon >= 3) OR (i % 7 = 0 AND mon >= 4) THEN 0.00 ELSE (CASE WHEN i % 4 = 0 THEN 50.00 ELSE 100.00 END) END
        ) ON CONFLICT DO NOTHING;
      END LOOP;

      pay_id := ('00000000-0000-4000-a000-00000004' || lpad(i::text, 4, '0'))::uuid;
      INSERT INTO payments (
        id, receipt_no, household_id, payer_name, amount, method,
        money_account_id, fund_id, purpose, paid_at
      ) VALUES (
        pay_id,
        'PMC/2026-27/' || lpad((1140 + i)::text, 4, '0'),
        h_id,
        house_names_en[i] || ' House',
        CASE WHEN i % 4 = 0 THEN 200.00 ELSE 400.00 END,
        (CASE WHEN i % 3 = 0 THEN 'upi' ELSE 'cash' END)::payment_method,
        CASE WHEN i % 3 = 0 THEN '00000000-0000-4000-a000-000000000502'::uuid ELSE '00000000-0000-4000-a000-000000000501'::uuid END,
        '00000000-0000-4000-a000-000000000301'::uuid,
        'subscription',
        now() - ((i % 25) || ' days')::interval
      ) ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;
END $$;

-- 9. Seed Auth Users & Profiles (1 per role + 2 households) for RLS testing & live login
-- Default test Admin PIN for seeded admin users is '1234', stored strictly as salted SHA-256 hash.
INSERT INTO auth.users (id, instance_id, aud, role, email, phone, encrypted_password, email_confirmed_at, phone_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES
  ('00000000-0000-4000-a000-000000000901', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '919847010001@phone.poocholamad.local', '919847010001', crypt('SeedPass#2026!', gen_salt('bf')), now(), now(), '{"provider":"phone","providers":["phone","email"]}'::jsonb, '{"display_name":"Haji Abdul Kareem (President)"}'::jsonb, now(), now()),
  ('00000000-0000-4000-a000-000000000902', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '919847010002@phone.poocholamad.local', '919847010002', crypt('SeedPass#2026!', gen_salt('bf')), now(), now(), '{"provider":"phone","providers":["phone","email"]}'::jsonb, '{"display_name":"P. K. Basheer (Secretary)"}'::jsonb, now(), now()),
  ('00000000-0000-4000-a000-000000000903', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '919847010003@phone.poocholamad.local', '919847010003', crypt('SeedPass#2026!', gen_salt('bf')), now(), now(), '{"provider":"phone","providers":["phone","email"]}'::jsonb, '{"display_name":"C. H. Sulaiman (Treasurer)"}'::jsonb, now(), now()),
  ('00000000-0000-4000-a000-000000000904', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '919847010010@phone.poocholamad.local', '919847010010', crypt('SeedPass#2026!', gen_salt('bf')), now(), now(), '{"provider":"phone","providers":["phone","email"]}'::jsonb, '{"display_name":"M. Shihab (Coord A1 & A2)"}'::jsonb, now(), now()),
  ('00000000-0000-4000-a000-000000000905', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '919847020001@phone.poocholamad.local', '919847020001', crypt('SeedPass#2026!', gen_salt('bf')), now(), now(), '{"provider":"phone","providers":["phone","email"]}'::jsonb, '{"display_name":"Abdul Rahman Thottathil (PMC-127)"}'::jsonb, now(), now()),
  ('00000000-0000-4000-a000-000000000906', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '919847020002@phone.poocholamad.local', '919847020002', crypt('SeedPass#2026!', gen_salt('bf')), now(), now(), '{"provider":"phone","providers":["phone","email"]}'::jsonb, '{"display_name":"Mohammed Kunhi Kunnath (PMC-128)"}'::jsonb, now(), now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO profiles (id, phone, display_name, role, household_id, is_active, pin_hash, language) VALUES
  ('00000000-0000-4000-a000-000000000901', '+919847010001', 'Haji Abdul Kareem (President)', 'super_admin', '00000000-0000-4000-a000-000000010001', true, encode(digest('pmc-pin-v1:00000000-0000-4000-a000-000000000901:1234', 'sha256'), 'hex'), 'ml'),
  ('00000000-0000-4000-a000-000000000902', '+919847010002', 'P. K. Basheer (Secretary)', 'committee_admin', '00000000-0000-4000-a000-000000010002', true, encode(digest('pmc-pin-v1:00000000-0000-4000-a000-000000000902:1234', 'sha256'), 'hex'), 'ml'),
  ('00000000-0000-4000-a000-000000000903', '+919847010003', 'C. H. Sulaiman (Treasurer)', 'treasurer', '00000000-0000-4000-a000-000000010005', true, encode(digest('pmc-pin-v1:00000000-0000-4000-a000-000000000903:1234', 'sha256'), 'hex'), 'ml'),
  ('00000000-0000-4000-a000-000000000904', '+919847010010', 'M. Shihab (Coord A1 & A2)', 'coordinator', '00000000-0000-4000-a000-000000010008', true, encode(digest('pmc-pin-v1:00000000-0000-4000-a000-000000000904:1234', 'sha256'), 'hex'), 'ml'),
  ('00000000-0000-4000-a000-000000000905', '+919847020001', 'Abdul Rahman Thottathil (PMC-127)', 'household', '00000000-0000-4000-a000-000000010001', true, NULL, 'ml'),
  ('00000000-0000-4000-a000-000000000906', '+919847020002', 'Mohammed Kunhi Kunnath (PMC-128)', 'household', '00000000-0000-4000-a000-000000010002', true, NULL, 'ml')
ON CONFLICT (id) DO NOTHING;

-- Assign Coordinator (0904) strictly to Areas A1 & A2
INSERT INTO profile_areas (profile_id, area_id) VALUES
  ('00000000-0000-4000-a000-000000000904', '00000000-0000-4000-a000-000000000101'),
  ('00000000-0000-4000-a000-000000000904', '00000000-0000-4000-a000-000000000102')
ON CONFLICT DO NOTHING;

INSERT INTO area_coordinators (area_id, profile_id) VALUES
  ('00000000-0000-4000-a000-000000000101', '00000000-0000-4000-a000-000000000904'),
  ('00000000-0000-4000-a000-000000000102', '00000000-0000-4000-a000-000000000904')
ON CONFLICT DO NOTHING;

-- Sample pending change request from PMC-127 for immediate live approval testing
INSERT INTO change_requests (id, household_id, requested_by, entity, entity_id, action, old_data, new_data, status) VALUES
  (
    '00000000-0000-4000-a000-000000000951',
    '00000000-0000-4000-a000-000000010001',
    '00000000-0000-4000-a000-000000000905',
    'member',
    '00000000-0000-4000-a000-000000020012',
    'update',
    '{"occupation":"Student","is_abroad":false,"abroad_country":null}'::jsonb,
    '{"occupation":"Software Engineer","is_abroad":true,"abroad_country":"UAE"}'::jsonb,
    'pending'
  )
ON CONFLICT DO NOTHING;

-- 10. Directory People (Committee, Staff, Services)
INSERT INTO people (id, member_id, committee_id, name, name_ml, category, role_title, role_title_ml, phone, phone_visibility, whatsapp, is_current, sort_order) VALUES
  ('00000000-0000-4000-a000-000000000701', '00000000-0000-4000-a000-000000020010', '00000000-0000-4000-a000-000000000601', 'Haji Abdul Kareem Thottathil', 'ഹാജി അബ്ദുൽ കരീം തോട്ടത്തിൽ', 'committee', 'President', 'പ്രസിഡന്റ്', '+919847010001', 'public', '+919847010001', true, 1),
  ('00000000-0000-4000-a000-000000000702', '00000000-0000-4000-a000-000000020020', '00000000-0000-4000-a000-000000000601', 'P. K. Basheer Kunnath', 'പി.കെ. ബഷീർ കുന്നത്ത്', 'committee', 'General Secretary', 'ജനറൽ സെക്രട്ടറി', '+919847010002', 'public', '+919847010002', true, 2),
  ('00000000-0000-4000-a000-000000000703', '00000000-0000-4000-a000-000000020050', '00000000-0000-4000-a000-000000000601', 'C. H. Sulaiman Moolayil', 'സി.എച്ച്. സുലൈമാൻ മൂലയിൽ', 'committee', 'Treasurer', 'ട്രഷറർ', '+919847010003', 'members', '+919847010003', true, 3),
  ('00000000-0000-4000-a000-000000000704', NULL, '00000000-0000-4000-a000-000000000601', 'Ustad Abdulla Faizy', 'ഉസ്താദ് അബ്ദുള്ള ഫൈസി', 'staff', 'Imam / Khatib', 'ഇമാം / ഖത്തീബ്', '+919847010004', 'public', '+919847010004', true, 4),
  ('00000000-0000-4000-a000-000000000705', NULL, '00000000-0000-4000-a000-000000000601', 'Muhammedali Musliyar', 'മുഹമ്മദലി മുസ്ലിയാർ', 'staff', 'Muezzin', 'മുഅദ്ദിൻ', '+919847010005', 'members', '+919847010005', true, 5),
  ('00000000-0000-4000-a000-000000000706', NULL, NULL, 'Poocholamad Relief Ambulance', 'പൂച്ചോലമാട് റിലീഫ് ആംബുലൻസ്', 'service', 'Ambulance (24x7)', 'ആംബുലൻസ് (24 മണിക്കൂർ)', '+919847010099', 'public', '+919847010099', true, 6)
ON CONFLICT DO NOTHING;

-- 11. Sample Bilingual Posts
INSERT INTO posts (id, type, title_en, title_ml, body_en, body_ml, event_at, location, audience, visibility, pinned) VALUES
  ('00000000-0000-4000-a000-000000000801', 'meeting', 'Annual General Body Meeting 2026', 'വാർഷിക പൊതുയോഗം 2026', 'All Mahallu household heads are requested to attend the Annual General Body meeting after Asr prayer.', 'എല്ലാ മഹല്ല് കുടുംബനാഥന്മാരും അസർ നിസ്കാരത്തിന് ശേഷം നടക്കുന്ന വാർഷിക പൊതുയോഗത്തിൽ പങ്കെടുക്കണമെന്ന് അഭ്യർത്ഥിക്കുന്നു.', '2026-12-20 16:30:00+05:30', 'Poocholamad Juma Masjid Hall', 'all', 'public', true),
  ('00000000-0000-4000-a000-000000000802', 'notice', 'Census Verification Drive', 'മഹല്ല് സെൻസസ് വിവര ശേഖരണം', 'Families can now login using their registered phone number and update member details directly in the portal.', 'കുടുംബാംഗങ്ങൾക്ക് രജിസ്റ്റർ ചെയ്ത ഫോൺ നമ്പർ ഉപയോഗിച്ച് ലോഗിൻ ചെയ്ത് കുടുംബ വിവരങ്ങൾ പുതുക്കാവുന്നതാണ്.', NULL, 'Poocholamad Mahallu Office', 'all', 'public', false),
  ('00000000-0000-4000-a000-000000000803', 'event', 'Madrasa Annual Day & Prize Distribution', 'മദ്രസ വാർഷികവും സമ്മാനദാനവും', 'Hidayathul Islam Madrasa annual day celebrations will be held on Sunday morning at 9:30 AM.', 'ഹിദായത്തുൽ ഇസ്ലാം മദ്രസ വാർഷികാഘോഷവും സമ്മാനദാനവും ഞായറാഴ്ച രാവിലെ 9:30ന് നടക്കും.', '2026-12-27 09:30:00+05:30', 'Madrasa Auditorium', 'all', 'public', false)
ON CONFLICT DO NOTHING;

COMMIT;
