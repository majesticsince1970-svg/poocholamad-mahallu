import type {
  AccountHead,
  AppNotification,
  Area,
  AuditLogEntry,
  ChangeRequest,
  Committee,
  FeeCategory,
  Fund,
  Household,
  LedgerTransaction,
  LifeEvent,
  MahalluSettings,
  Member,
  MoneyAccount,
  Payment,
  Person,
  Post,
  SubscriptionDue,
  UserProfile,
} from '@/types/domain'

export interface MahalluDatabase {
  settings: MahalluSettings
  areas: Area[]
  fee_categories: FeeCategory[]
  funds: Fund[]
  account_heads: AccountHead[]
  money_accounts: MoneyAccount[]
  households: Household[]
  members: Member[]
  life_events: LifeEvent[]
  users: UserProfile[]
  change_requests: ChangeRequest[]
  subscription_dues: SubscriptionDue[]
  payments: Payment[]
  transactions: LedgerTransaction[]
  committees: Committee[]
  people: Person[]
  posts: Post[]
  audit_log: AuditLogEntry[]
  notifications: AppNotification[]
}

const HOUSE_NAMES: Array<[string, string]> = [
  ['Thottathil', 'തോട്ടത്തിൽ'],
  ['Kunnath', 'കുന്നത്ത്'],
  ['Puthanpurayil', 'പുത്തൻപുരയിൽ'],
  ['Vadakkethil', 'വടക്കേതിൽ'],
  ['Moolayil', 'മൂലയിൽ'],
  ['Kizhakkeveettil', 'കിഴക്കേവീട്ടിൽ'],
  ['Valiyaveettil', 'വലിയവീട്ടിൽ'],
  ['Cholakkal', 'ചോലക്കൽ'],
  ['Karimbil', 'കരിമ്പിൽ'],
  ['Pallipparambil', 'പള്ളിപ്പറമ്പിൽ'],
  ['Kallungal', 'കല്ലുങ്ങൽ'],
  ['Parappurath', 'പറപ്പുറത്ത്'],
  ['Kozhikkal', 'കോഴിക്കൽ'],
  ['Nellikkal', 'നെല്ലിക്കൽ'],
  ['Manakkad', 'മനക്കാട്'],
  ['Vellilamkandam', 'വെള്ളിലംകണ്ടം'],
  ['Chemmala', 'ചെമ്മല'],
  ['Pookkodan', 'പൂക്കോടൻ'],
  ['Arakkal', 'അറയ്ക്കൽ'],
  ['Melethil', 'മേലേതിൽ'],
  ['Kottappuram', 'കോട്ടപ്പുറം'],
  ['Naduvil', 'നടുവിൽ'],
  ['Perumpally', 'പെരുമ്പള്ളി'],
  ['Tharayil', 'തറയിൽ'],
  ['Mundakkadan', 'മുണ്ടക്കടൻ'],
  ['Elayedath', 'എളയേടത്ത്'],
  ['Kannamkuzhi', 'കണ്ണംകുഴി'],
  ['Vattapparambil', 'വട്ടപ്പറമ്പിൽ'],
  ['Kalladi', 'കല്ലാടി'],
  ['Pattarkadavu', 'പട്ടർകടവ്'],
  ['Eranhikkal', 'എരഞ്ഞിക്കൽ'],
  ['Thazhath', 'താഴത്ത്'],
  ['Moothedath', 'മൂത്തേടത്ത്'],
  ['Karuvath', 'കരുവത്ത്'],
  ['Koyappathodi', 'കോയപ്പത്തൊടി'],
  ['Alungal', 'ആലുങ്ങൽ'],
  ['Panikkaveettil', 'പണിക്കവീട്ടിൽ'],
  ['Pulikkal', 'പുളിക്കൽ'],
  ['Marakkarakath', 'മരക്കാറകത്ത്'],
  ['Chakkingal', 'ചക്കിങ്ങൽ'],
]

const MALE_NAMES: Array<[string, string]> = [
  ['Abdul Rahman', 'അബ്ദുൽ റഹ്മാൻ'],
  ['Mohammed Kunhi', 'മുഹമ്മദ് കുഞ്ഞി'],
  ['Hameed', 'ഹമീദ്'],
  ['Basheer', 'ബഷീർ'],
  ['Sulaiman', 'സുലൈമാൻ'],
  ['Ibrahim', 'ഇബ്രാഹിം'],
  ['Musthafa', 'മുസ്തഫ'],
  ['Shihab', 'ശിഹാബ്'],
  ['Niyas', 'നിയാസ്'],
  ['Faisal', 'ഫൈസൽ'],
  ['Rashid', 'റാഷിദ്'],
  ['Salman', 'സൽമാൻ'],
  ['Shafeeq', 'ഷഫീഖ്'],
  ['Anas', 'അനസ്'],
  ['Ameen', 'അമീൻ'],
]

const FEMALE_NAMES: Array<[string, string]> = [
  ['Fathima', 'ഫാത്തിമ'],
  ['Khadheeja', 'ഖദീജ'],
  ['Amina', 'ആമിന'],
  ['Ayisha', 'ആയിഷ'],
  ['Rukhiya', 'റുഖിയ'],
  ['Safiya', 'സഫിയ'],
  ['Zainaba', 'സൈനബ'],
  ['Nafeesa', 'നഫീസ'],
  ['Mariyam', 'മറിയം'],
  ['Shameema', 'ഷമീമ'],
  ['Haseena', 'ഹസീന'],
  ['Raseena', 'റസീന'],
]

const BLOOD_GROUPS = ['A+', 'B+', 'O+', 'AB+', 'O-', 'A-', 'B-']
const COUNTRIES = ['UAE', 'Saudi Arabia', 'Qatar', 'Oman', 'Kuwait']
const SKILLS_POOL = ['Electrician', 'Plumber', 'Driver', 'First Aid', 'Accounting', 'Teaching', 'IT Support']

export function createSeedDatabase(): MahalluDatabase {
  const settings: MahalluSettings = {
    id: 'settings-1',
    name_en: 'Poocholamad Mahallu Committee',
    name_ml: 'പൂച്ചോലമാട് മഹല്ല് കമ്മിറ്റി',
    registration_no: 'WAKF/MLP/1978/0412',
    mosque_name_en: 'Poocholamad Juma Masjid',
    mosque_name_ml: 'പൂച്ചോലമാട് ജുമാ മസ്ജിദ്',
    address_en: 'Poocholamad, Malappuram, Kerala 676505',
    address_ml: 'പൂച്ചോലമാട്, മലപ്പുറം, കേരളം 676505',
    lat: 11.0724,
    lng: 76.074,
    phone: '+919847010001',
    email: 'office@poocholamadmahallu.org',
    logo_url: null,
    bank_name: 'Kerala Gramin Bank',
    bank_account_no: '40218101004589',
    bank_ifsc: 'KLGB0040218',
    bank_branch: 'Malappuram Main',
    upi_id: 'poocholamadmahallu@okaxis',
    jumuah_time: '12:45 PM',
    prayer_times: {
      fajr: '05:10 AM',
      dhuhr: '12:30 PM',
      asr: '03:55 PM',
      maghrib: '06:15 PM',
      isha: '07:35 PM',
    },
    about_en:
      'Poocholamad Mahallu Committee serves around 400 households and 2,000 community members in Poocholamad, Kerala. We maintain the Juma Masjid, Hidayathul Islam Madrasa, Qabarstan, welfare initiatives, and transparent community accounts.',
    about_ml:
      'മലപ്പുറം ജില്ലയിലെ പൂച്ചോലമാട് പ്രദേശത്തെ ഏകദേശം 400 കുടുംബങ്ങളെയും 2,000 അംഗങ്ങളെയും സേവിക്കുന്ന മഹല്ല് കമ്മിറ്റിയാണ് പൂച്ചോലമാട് മഹല്ല് കമ്മിറ്റി. ജുമാ മസ്ജിദ്, ഹിദായത്തുൽ ഇസ്ലാം മദ്രസ, ഖബർസ്ഥാൻ, ജീവകാരുണ്യ പ്രവർത്തനങ്ങൾ എന്നിവ സുതാര്യമായി നടത്തിവരുന്നു.',
    fy_start_month: 4,
    due_day: 1,
    reminder_day: 5,
    defaulter_after_months: 3,
    allow_advance_payment: true,
    large_expense_limit: 5000,
    receipt_format: 'PMC/{FY}/{0000}',
    voucher_format: 'VCH/{FY}/{0000}',
    house_code_format: 'PMC-{000}',
    certificate_format: 'CERT/{FY}/{0000}',
    wa_default_language: 'ml',
    wa_sender_name: 'Poocholamad Mahallu',
    privacy_text_en:
      'Your family census data is collected solely for Mahallu administration, welfare support, and official certificates. Private phone numbers and notes are never shared publicly. Aadhaar numbers are never stored in full.',
    privacy_text_ml:
      'നിങ്ങളുടെ കുടുംബ വിവരങ്ങൾ മഹല്ല് ഭരണത്തിനും ക്ഷേമപ്രവർത്തനങ്ങൾക്കും ഔദ്യോഗിക സർട്ടിഫിക്കറ്റുകൾക്കും വേണ്ടി മാത്രമാണ് ഉപയോഗിക്കുന്നത്. സ്വകാര്യ ഫോൺ നമ്പറുകൾ പൊതുവായി പങ്കുവെക്കില്ല.',
    consent_text_en:
      'I consent to storing my household census information with Poocholamad Mahallu Committee for official Mahallu purposes.',
    consent_text_ml:
      'ഔദ്യോഗിക മഹല്ല് ആവശ്യങ്ങൾക്കായി എന്റെ കുടുംബ വിവരങ്ങൾ പൂച്ചോലമാട് മഹല്ല് കമ്മിറ്റിയിൽ സൂക്ഷിക്കാൻ ഞാൻ സമ്മതിക്കുന്നു.',
  }

  const areas: Area[] = [
    { id: 'area-1', code: 'A1', name_en: 'Masjid Central', name_ml: 'മസ്ജിദ് സെൻട്രൽ', description: 'Around Juma Masjid & main road', sort_order: 1, is_active: true, coordinator_ids: ['user-coord-1'] },
    { id: 'area-2', code: 'A2', name_en: 'North Angadi', name_ml: 'വടക്ക് അങ്ങാടി', description: 'Northern market & school road', sort_order: 2, is_active: true, coordinator_ids: ['user-coord-1'] },
    { id: 'area-3', code: 'A3', name_en: 'East Kunnu', name_ml: 'കിഴക്ക് കുന്ന്', description: 'Eastern hill residential zone', sort_order: 3, is_active: true, coordinator_ids: ['user-coord-2'] },
    { id: 'area-4', code: 'A4', name_en: 'South Padam', name_ml: 'തെക്ക് പാടം', description: 'Southern paddy side residences', sort_order: 4, is_active: true, coordinator_ids: ['user-coord-2'] },
    { id: 'area-5', code: 'A5', name_en: 'West Thodu', name_ml: 'പടിഞ്ഞാറ് തോട്', description: 'Western canal lane', sort_order: 5, is_active: true, coordinator_ids: [] },
    { id: 'area-6', code: 'A6', name_en: 'Madrasa Nagar', name_ml: 'മദ്രസ നഗർ', description: 'Near Hidayathul Islam Madrasa', sort_order: 6, is_active: true, coordinator_ids: [] },
    { id: 'area-7', code: 'A7', name_en: 'Pallipadi', name_ml: 'പള്ളിപ്പടി', description: 'Pallipadi junction & colony', sort_order: 7, is_active: true, coordinator_ids: [] },
    { id: 'area-8', code: 'A8', name_en: 'Puthentheruvu', name_ml: 'പുത്തൻതെരുവ്', description: 'New extension road residences', sort_order: 8, is_active: true, coordinator_ids: [] },
  ]

  const fee_categories: FeeCategory[] = [
    { id: 'fee-std', name_en: 'Standard', name_ml: 'സാധാരണ', monthly_amount: 100, is_exempt: false, is_active: true, effective_from: '2025-04-01' },
    { id: 'fee-red', name_en: 'Reduced', name_ml: 'ഇളവുള്ളത്', monthly_amount: 50, is_exempt: false, is_active: true, effective_from: '2025-04-01' },
    { id: 'fee-exm', name_en: 'Exempt', name_ml: 'ഒഴിവാക്കപ്പെട്ടത്', monthly_amount: 0, is_exempt: true, is_active: true, effective_from: '2025-04-01' },
  ]

  const funds: Fund[] = [
    { id: 'fund-gen', name_en: 'General Fund', name_ml: 'ജനറൽ ഫണ്ട്', is_restricted: false, opening_balance: 185000, current_balance: 248600 },
    { id: 'fund-zak', name_en: 'Zakat Fund', name_ml: 'സകാത്ത് ഫണ്ട്', is_restricted: true, opening_balance: 72500, current_balance: 94200 },
    { id: 'fund-con', name_en: 'Construction Fund', name_ml: 'നിർമ്മാണ ഫണ്ട്', is_restricted: true, opening_balance: 240000, current_balance: 315000 },
    { id: 'fund-ram', name_en: 'Ramadan Fund', name_ml: 'റമദാൻ ഫണ്ട്', is_restricted: false, opening_balance: 35000, current_balance: 48500 },
  ]

  const account_heads: AccountHead[] = [
    { id: 'head-inc-1', type: 'income', name_en: 'Subscription', name_ml: 'വരിസംഖ്യ', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-inc-2', type: 'income', name_en: 'Friday Collection', name_ml: 'ജുമുഅ പിരിവ്', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-inc-3', type: 'income', name_en: 'General Donation', name_ml: 'പൊതു സംഭാവന', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-inc-4', type: 'income', name_en: 'Zakat', name_ml: 'സകാത്ത്', default_fund_id: 'fund-zak', is_active: true },
    { id: 'head-inc-5', type: 'income', name_en: 'Sadaqa', name_ml: 'സദഖ', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-inc-6', type: 'income', name_en: 'Shop/Land Rent', name_ml: 'കട/ഭൂമി വാടക', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-inc-7', type: 'income', name_en: 'Ramadan Collection', name_ml: 'റമദാൻ പിരിവ്', default_fund_id: 'fund-ram', is_active: true },
    { id: 'head-inc-8', type: 'income', name_en: 'Eid Collection', name_ml: 'പെരുന്നാൾ പിരിവ്', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-inc-9', type: 'income', name_en: 'Madrasa Fees', name_ml: 'മദ്രസ ഫീസ്', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-inc-10', type: 'income', name_en: 'Other Income', name_ml: 'മറ്റു വരുമാനം', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-exp-1', type: 'expense', name_en: 'Imam Salary', name_ml: 'ഇമാം ശമ്പളം', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-exp-2', type: 'expense', name_en: 'Muezzin Salary', name_ml: 'മുഅദ്ദിൻ ശമ്പളം', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-exp-3', type: 'expense', name_en: 'Madrasa Staff Salary', name_ml: 'മദ്രസ ശമ്പളം', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-exp-4', type: 'expense', name_en: 'Electricity', name_ml: 'വൈദ്യുതി ബിൽ', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-exp-5', type: 'expense', name_en: 'Water', name_ml: 'വെള്ളം', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-exp-6', type: 'expense', name_en: 'Repairs & Maintenance', name_ml: 'അറ്റകുറ്റപ്പണികൾ', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-exp-7', type: 'expense', name_en: 'Construction', name_ml: 'നിർമ്മാണം', default_fund_id: 'fund-con', is_active: true },
    { id: 'head-exp-8', type: 'expense', name_en: 'Cleaning', name_ml: 'ശുചീകരണം', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-exp-9', type: 'expense', name_en: 'Iftar / Ramadan', name_ml: 'ഇഫ്താർ / റമദാൻ', default_fund_id: 'fund-ram', is_active: true },
    { id: 'head-exp-10', type: 'expense', name_en: 'Events / Moulid', name_ml: 'പരിപാടികൾ', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-exp-11', type: 'expense', name_en: 'Welfare Aid', name_ml: 'ജീവകാരുണ്യ സഹായം', default_fund_id: 'fund-zak', is_active: true },
    { id: 'head-exp-12', type: 'expense', name_en: 'Stationery & Printing', name_ml: 'സ്റ്റേഷനറി', default_fund_id: 'fund-gen', is_active: true },
    { id: 'head-exp-13', type: 'expense', name_en: 'Other Expense', name_ml: 'മറ്റു ചെലവ്', default_fund_id: 'fund-gen', is_active: true },
  ]

  const money_accounts: MoneyAccount[] = [
    { id: 'acc-cash', name: 'Cash in Hand', type: 'cash', opening_balance: 42500, current_balance: 68400 },
    { id: 'acc-bank', name: 'Kerala Gramin Bank - Main', type: 'bank', opening_balance: 490000, current_balance: 637900 },
  ]

  const households: Household[] = []
  const members: Member[] = []
  const life_events: LifeEvent[] = []
  const subscription_dues: SubscriptionDue[] = []
  const payments: Payment[] = []
  const transactions: LedgerTransaction[] = []

  const periods = ['2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01']

  HOUSE_NAMES.forEach(([hEn, hMl], idx) => {
    const i = idx + 1
    const codeNum = 126 + i // PMC-127 .. PMC-166 (strictly unique, zero collisions)
    const hId = `hh-${codeNum}`
    const code = `PMC-${String(codeNum).padStart(3, '0')}`
    const areaId = areas[idx % 8].id
    const feeCatId = i % 10 === 0 ? 'fee-exm' : i % 4 === 0 ? 'fee-red' : 'fee-std'
    const monthlyFee = feeCatId === 'fee-exm' ? 0 : feeCatId === 'fee-red' ? 50 : 100
    const headId = `mem-${hId}-1`

    households.push({
      id: hId,
      house_code: code,
      house_name: `${hEn} House`,
      house_name_ml: `${hMl} ഹൗസ്`,
      head_member_id: headId,
      area_id: areaId,
      address_line: `${hEn} House, ${areas[idx % 8].name_en}, Poocholamad`,
      landmark: `Near ${areas[idx % 8].name_en} Junction`,
      post_office: 'Poocholamad',
      pincode: '676505',
      lat: 11.07 + idx * 0.0004,
      lng: 76.07 + (idx % 6) * 0.0005,
      ration_card_type: i % 13 === 0 ? 'AAY' : i % 5 === 0 ? 'BPL' : 'APL',
      ownership: i % 7 === 0 ? 'rented' : 'own',
      fee_category_id: feeCatId,
      custom_monthly_fee: null,
      status: i === 39 ? 'moved_out' : 'active',
      joined_on: `2020-0${(idx % 9) + 1}-15`,
      left_on: i === 39 ? '2026-09-10' : null,
      notes: i % 6 === 0 ? 'Senior citizen household — coordinator visits monthly.' : '',
      qr_token: `qr-${code.toLowerCase()}`,
      consent_given_at: '2026-10-12T10:00:00+05:30',
      deleted_at: null,
      created_at: '2026-01-10T09:00:00+05:30',
      updated_at: '2026-11-28T11:30:00+05:30',
    })

    const [headNameEn, headNameMl] = MALE_NAMES[idx % MALE_NAMES.length]
    const headPhone = `+9198470${String(20000 + i).padStart(5, '0')}`
    members.push({
      id: headId,
      household_id: hId,
      full_name: `${headNameEn} ${hEn}`,
      full_name_ml: `${headNameMl} ${hMl}`,
      relation_to_head: 'head',
      gender: 'male',
      dob: `${1958 + (idx % 24)}-${String((idx % 12) + 1).padStart(2, '0')}-${String(((idx * 3) % 27) + 1).padStart(2, '0')}`,
      blood_group: BLOOD_GROUPS[idx % BLOOD_GROUPS.length],
      phone: headPhone,
      phone_visibility: 'private',
      email: i <= 10 ? `${hEn.toLowerCase()}@example.com` : null,
      education: i % 3 === 0 ? 'Graduate' : i % 2 === 0 ? 'Plus Two' : 'SSLC',
      occupation: i % 5 === 0 ? 'Expatriate' : i % 3 === 0 ? 'Business' : 'Driver / Agriculture',
      workplace: i % 5 === 0 ? COUNTRIES[idx % COUNTRIES.length] : 'Malappuram',
      is_abroad: i % 5 === 0,
      abroad_country: i % 5 === 0 ? COUNTRIES[idx % COUNTRIES.length] : null,
      marital_status: 'married',
      is_alive: true,
      date_of_death: null,
      photo_url: null,
      skills: i % 3 === 0 ? [SKILLS_POOL[idx % SKILLS_POOL.length]] : [],
      is_blood_donor: i % 3 === 0,
      is_volunteer: i % 4 === 0,
      aadhaar_last4: String(4000 + i),
      notes: '',
      deleted_at: null,
      created_at: '2026-01-10T09:00:00+05:30',
    })

    // Spouse
    const [spEn, spMl] = FEMALE_NAMES[idx % FEMALE_NAMES.length]
    members.push({
      id: `mem-${hId}-2`,
      household_id: hId,
      full_name: `${spEn} ${hEn}`,
      full_name_ml: `${spMl} ${hMl}`,
      relation_to_head: 'spouse',
      gender: 'female',
      dob: `${1965 + (idx % 22)}-${String(((idx + 3) % 12) + 1).padStart(2, '0')}-14`,
      blood_group: BLOOD_GROUPS[(idx + 2) % BLOOD_GROUPS.length],
      phone: i % 2 === 0 ? `+9198471${String(10000 + i).padStart(5, '0')}` : null,
      phone_visibility: 'private',
      email: null,
      education: i % 4 === 0 ? 'Graduate' : 'SSLC',
      occupation: i % 6 === 0 ? 'Teacher' : 'Homemaker',
      workplace: null,
      is_abroad: false,
      abroad_country: null,
      marital_status: 'married',
      is_alive: true,
      date_of_death: null,
      photo_url: null,
      skills: [],
      is_blood_donor: false,
      is_volunteer: i % 8 === 0,
      aadhaar_last4: null,
      notes: '',
      deleted_at: null,
      created_at: '2026-01-10T09:00:00+05:30',
    })

    // 1 to 3 children (yields ~153 total members across 40 households)
    const childCount = i % 3 === 0 ? 3 : i % 2 === 0 ? 2 : 1
    for (let c = 1; c <= childCount; c++) {
      const isMale = (i + c) % 2 === 0
      const [cEn, cMl] = isMale
        ? MALE_NAMES[(idx + c * 2) % MALE_NAMES.length]
        : FEMALE_NAMES[(idx + c * 2) % FEMALE_NAMES.length]
      const birthYear = 1995 + ((idx + c * 4) % 26)
      const isAdult = 2026 - birthYear >= 21
      const abroad = isAdult && c === 1 && i % 4 === 1
      members.push({
        id: `mem-${hId}-${2 + c}`,
        household_id: hId,
        full_name: `${cEn} ${hEn}`,
        full_name_ml: `${cMl} ${hMl}`,
        relation_to_head: isMale ? 'son' : 'daughter',
        gender: isMale ? 'male' : 'female',
        dob: `${birthYear}-${String(((idx + c) % 12) + 1).padStart(2, '0')}-${String(10 + c).padStart(2, '0')}`,
        blood_group: BLOOD_GROUPS[(idx + c) % BLOOD_GROUPS.length],
        phone: isAdult ? `+9197460${String(30000 + i * 3 + c).padStart(5, '0')}` : null,
        phone_visibility: 'private',
        email: null,
        education: isAdult ? 'B.Tech / Degree' : 'School / Madrasa',
        occupation: abroad ? 'Engineer / Accounts' : isAdult ? 'Private Job' : 'Student',
        workplace: abroad ? COUNTRIES[(idx + c) % COUNTRIES.length] : null,
        is_abroad: abroad,
        abroad_country: abroad ? COUNTRIES[(idx + c) % COUNTRIES.length] : null,
        marital_status: isAdult && i % 5 === 0 ? 'married' : 'single',
        is_alive: true,
        date_of_death: null,
        photo_url: null,
        skills: isAdult && c === 1 ? [SKILLS_POOL[(idx + 2) % SKILLS_POOL.length]] : [],
        is_blood_donor: isAdult && isMale,
        is_volunteer: isAdult && i % 3 === 0,
        aadhaar_last4: null,
        notes: '',
        deleted_at: null,
        created_at: '2026-01-10T09:00:00+05:30',
      })
    }

    // Seed 6 months of dues + receipts
    if (monthlyFee > 0 && i !== 39) {
      const unpaidFromIdx = i % 5 === 0 ? 3 : i % 7 === 0 ? 4 : i % 9 === 0 ? 5 : 6
      const paidPeriods: string[] = []
      periods.forEach((p, pIdx) => {
        const isPaid = pIdx < unpaidFromIdx
        if (isPaid) paidPeriods.push(p)
        subscription_dues.push({
          id: `due-${hId}-${p}`,
          household_id: hId,
          period: p,
          amount: monthlyFee,
          status: isPaid ? 'paid' : 'due',
          paid_amount: isPaid ? monthlyFee : 0,
          waived_reason: null,
        })
      })

      if (paidPeriods.length > 0) {
        const payId = `pay-${1000 + i}`
        const receiptNo = `PMC/2026-27/${String(1140 + i).padStart(4, '0')}`
        const amount = paidPeriods.length * monthlyFee
        const method = i % 3 === 0 ? 'upi' : 'cash'
        const paidAt = `2026-11-${String((i % 26) + 1).padStart(2, '0')}T10:30:00+05:30`
        payments.push({
          id: payId,
          receipt_no: receiptNo,
          household_id: hId,
          payer_name: `${headNameEn} ${hEn}`,
          amount,
          method,
          money_account_id: method === 'cash' ? 'acc-cash' : 'acc-bank',
          fund_id: 'fund-gen',
          purpose: 'subscription',
          collected_by: method === 'cash' ? 'user-coord-1' : 'user-treasurer',
          paid_at: paidAt,
          notes: `Subscription for ${paidPeriods.length} months`,
          status: 'valid',
          verify_token: `verify-${receiptNo.replace(/\//g, '-').toLowerCase()}`,
          months_covered: paidPeriods,
        })

        transactions.push({
          id: `tx-pay-${i}`,
          voucher_no: `AUTO-${receiptNo}`,
          type: 'income',
          date: paidAt.slice(0, 10),
          account_head_id: 'head-inc-1',
          fund_id: 'fund-gen',
          money_account_id: method === 'cash' ? 'acc-cash' : 'acc-bank',
          amount,
          party_name: `${headNameEn} ${hEn}`,
          description: `Subscription receipt ${receiptNo}`,
          source: 'payment',
          payment_id: payId,
          status: 'approved',
        })
      }
    }
  })

  // Additional manual income & expense transactions to reach 60 total transactions
  const manualTxs: Array<[string, 'income' | 'expense', string, string, string, number, string, string]> = [
    ['2026-11-01', 'expense', 'head-exp-1', 'fund-gen', 'acc-bank', 18000, 'Ustad Abdulla Faizy', 'Imam Salary — Oct 2026'],
    ['2026-11-01', 'expense', 'head-exp-2', 'fund-gen', 'acc-bank', 12000, 'Muhammedali Musliyar', 'Muezzin Salary — Oct 2026'],
    ['2026-11-02', 'expense', 'head-exp-3', 'fund-gen', 'acc-bank', 28000, 'Madrasa Teachers', 'Madrasa Staff Salaries — Oct 2026'],
    ['2026-11-06', 'income', 'head-inc-2', 'fund-gen', 'acc-cash', 9450, 'Friday Collection', 'Jumuah Box Collection — Week 1'],
    ['2026-11-10', 'expense', 'head-exp-4', 'fund-gen', 'acc-bank', 4320, 'KSEB Malappuram', 'Masjid & Madrasa Electricity Bill'],
    ['2026-11-13', 'income', 'head-inc-2', 'fund-gen', 'acc-cash', 10200, 'Friday Collection', 'Jumuah Box Collection — Week 2'],
    ['2026-11-15', 'income', 'head-inc-6', 'fund-gen', 'acc-bank', 15000, 'Mahallu Shopping Complex', 'Monthly Shop Rent'],
    ['2026-11-18', 'expense', 'head-exp-11', 'fund-zak', 'acc-bank', 8000, 'Medical Welfare Aid', 'Zakat Medical Assistance'],
    ['2026-11-20', 'income', 'head-inc-2', 'fund-gen', 'acc-cash', 8900, 'Friday Collection', 'Jumuah Box Collection — Week 3'],
    ['2026-11-22', 'income', 'head-inc-4', 'fund-zak', 'acc-bank', 25000, 'NRI Well-wisher', 'Zakat Contribution'],
    ['2026-11-24', 'expense', 'head-exp-6', 'fund-gen', 'acc-cash', 3200, 'Plumbing & Wudu Taps', 'Wudu area pipe replacement'],
    ['2026-11-27', 'income', 'head-inc-2', 'fund-gen', 'acc-cash', 11100, 'Friday Collection', 'Jumuah Box Collection — Week 4'],
    ['2026-12-01', 'expense', 'head-exp-1', 'fund-gen', 'acc-bank', 18000, 'Ustad Abdulla Faizy', 'Imam Salary — Nov 2026'],
    ['2026-12-01', 'expense', 'head-exp-2', 'fund-gen', 'acc-bank', 12000, 'Muhammedali Musliyar', 'Muezzin Salary — Nov 2026'],
    ['2026-12-02', 'expense', 'head-exp-3', 'fund-gen', 'acc-bank', 28000, 'Madrasa Teachers', 'Madrasa Staff Salaries — Nov 2026'],
    ['2026-12-02', 'income', 'head-inc-3', 'fund-con', 'acc-bank', 50000, 'Construction Donation', 'Masjid Veranda Tile Work'],
    ['2026-12-03', 'expense', 'head-exp-7', 'fund-con', 'acc-bank', 22500, 'Malabar Granite & Tiles', 'Advance for veranda tiling'],
    ['2026-12-03', 'expense', 'head-exp-8', 'fund-gen', 'acc-cash', 2400, 'Cleaning Supplies', 'Monthly masjid cleaning items'],
    ['2026-12-04', 'income', 'head-inc-9', 'fund-gen', 'acc-cash', 6800, 'Madrasa Fee Collection', 'Monthly Madrasa Fees'],
    ['2026-12-04', 'expense', 'head-exp-12', 'fund-gen', 'acc-cash', 1850, 'Printing Press', 'Receipt books & notice flyers'],
  ]
  manualTxs.forEach(([date, type, headId, fundId, accId, amount, party, desc], idx) => {
    transactions.push({
      id: `tx-man-${idx + 1}`,
      voucher_no: `VCH/2026-27/${String(201 + idx).padStart(4, '0')}`,
      type,
      date,
      account_head_id: headId,
      fund_id: fundId,
      money_account_id: accId,
      amount,
      party_name: party,
      description: desc,
      source: 'manual',
      payment_id: null,
      status: idx === 16 ? 'pending_approval' : 'approved',
    })
  })

  // Sample Life Events
  life_events.push(
    {
      id: 'le-1',
      household_id: 'hh-127',
      member_id: 'mem-hh-127-3',
      type: 'nikah',
      event_date: '2026-08-18',
      details: { venue: 'Poocholamad Juma Masjid', note: 'Nikah solemnized by Ustad Abdulla Faizy' },
      created_at: '2026-08-19T09:00:00+05:30',
    },
    {
      id: 'le-2',
      household_id: 'hh-128',
      member_id: 'mem-hh-128-3',
      type: 'birth',
      event_date: '2026-10-05',
      details: { note: 'Newborn baby girl registered in household census' },
      created_at: '2026-10-10T11:00:00+05:30',
    },
    {
      id: 'le-3',
      household_id: 'hh-131',
      member_id: 'mem-hh-131-1',
      type: 'moved_in',
      event_date: '2026-06-01',
      details: { note: 'Registered in West Thodu ward' },
      created_at: '2026-06-02T10:00:00+05:30',
    }
  )

  const committees: Committee[] = [
    { id: 'com-2025', name: 'Committee 2025–2028', name_ml: 'കമ്മിറ്റി 2025–2028', start_date: '2025-04-01', end_date: '2028-03-31', is_current: true },
    { id: 'com-2022', name: 'Committee 2022–2025', name_ml: 'കമ്മിറ്റി 2022–2025', start_date: '2022-04-01', end_date: '2025-03-31', is_current: false },
  ]

  const people: Person[] = [
    { id: 'per-1', member_id: 'mem-hh-127-1', committee_id: 'com-2025', name: 'Haji Abdul Kareem Thottathil', name_ml: 'ഹാജി അബ്ദുൽ കരീം തോട്ടത്തിൽ', category: 'committee', role_title: 'President', role_title_ml: 'പ്രസിഡന്റ്', phone: '+919847010001', phone_visibility: 'public', whatsapp: '+919847010001', email: 'president@poocholamadmahallu.org', term_start: '2025-04-01', term_end: '2028-03-31', is_current: true, sort_order: 1, notes: '' },
    { id: 'per-2', member_id: 'mem-hh-128-1', committee_id: 'com-2025', name: 'P. K. Basheer Kunnath', name_ml: 'പി.കെ. ബഷീർ കുന്നത്ത്', category: 'committee', role_title: 'General Secretary', role_title_ml: 'ജനറൽ സെക്രട്ടറി', phone: '+919847010002', phone_visibility: 'public', whatsapp: '+919847010002', email: 'secretary@poocholamadmahallu.org', term_start: '2025-04-01', term_end: '2028-03-31', is_current: true, sort_order: 2, notes: '' },
    { id: 'per-3', member_id: 'mem-hh-131-1', committee_id: 'com-2025', name: 'C. H. Sulaiman Moolayil', name_ml: 'സി.എച്ച്. സുലൈമാൻ മൂലയിൽ', category: 'committee', role_title: 'Treasurer', role_title_ml: 'ട്രഷറർ', phone: '+919847010003', phone_visibility: 'members', whatsapp: '+919847010003', email: 'treasurer@poocholamadmahallu.org', term_start: '2025-04-01', term_end: '2028-03-31', is_current: true, sort_order: 3, notes: '' },
    { id: 'per-4', member_id: 'mem-hh-130-1', committee_id: 'com-2025', name: 'K. V. Hameed Vadakkethil', name_ml: 'കെ.വി. ഹമീദ് വടക്കേതിൽ', category: 'committee', role_title: 'Vice President', role_title_ml: 'വൈസ് പ്രസിഡന്റ്', phone: '+919847010006', phone_visibility: 'members', whatsapp: '+919847010006', email: null, term_start: '2025-04-01', term_end: '2028-03-31', is_current: true, sort_order: 4, notes: '' },
    { id: 'per-5', member_id: 'mem-hh-134-1', committee_id: 'com-2025', name: 'M. Shihab Cholakkal', name_ml: 'എം. ശിഹാബ് ചോലക്കൽ', category: 'committee', role_title: 'Joint Secretary', role_title_ml: 'ജോയിന്റ് സെക്രട്ടറി', phone: '+919847010010', phone_visibility: 'private', whatsapp: '+919847010010', email: null, term_start: '2025-04-01', term_end: '2028-03-31', is_current: true, sort_order: 5, notes: 'Handles A1 & A2 area coordination.' },
    { id: 'per-6', member_id: null, committee_id: null, name: 'Ustad Abdulla Faizy', name_ml: 'ഉസ്താദ് അബ്ദുള്ള ഫൈസി', category: 'staff', role_title: 'Imam / Khatib', role_title_ml: 'ഇമാം / ഖത്തീബ്', phone: '+919847010004', phone_visibility: 'public', whatsapp: '+919847010004', email: null, term_start: '2021-01-01', term_end: null, is_current: true, sort_order: 6, notes: 'Juma Masjid Chief Imam' },
    { id: 'per-7', member_id: null, committee_id: null, name: 'Muhammedali Musliyar', name_ml: 'മുഹമ്മദലി മുസ്ലിയാർ', category: 'staff', role_title: 'Muezzin', role_title_ml: 'മുഅദ്ദിൻ', phone: '+919847010005', phone_visibility: 'members', whatsapp: '+919847010005', email: null, term_start: '2019-06-01', term_end: null, is_current: true, sort_order: 7, notes: '' },
    { id: 'per-8', member_id: null, committee_id: null, name: 'Ustad Rasheed Baqavi', name_ml: 'ഉസ്താദ് റഷീദ് ബാഖവി', category: 'staff', role_title: 'Madrasa Sadr', role_title_ml: 'മദ്രസ സദർ മുഅല്ലിം', phone: '+919847010007', phone_visibility: 'public', whatsapp: '+919847010007', email: null, term_start: '2020-06-01', term_end: null, is_current: true, sort_order: 8, notes: 'Hidayathul Islam Madrasa' },
    { id: 'per-9', member_id: null, committee_id: null, name: 'Poocholamad Relief Ambulance', name_ml: 'പൂച്ചോലമാട് റിലീഫ് ആംബുലൻസ്', category: 'service', role_title: 'Ambulance (24x7)', role_title_ml: 'ആംബുലൻസ് (24 മണിക്കൂർ)', phone: '+919847010099', phone_visibility: 'public', whatsapp: '+919847010099', email: null, term_start: null, term_end: null, is_current: true, sort_order: 9, notes: 'Free emergency ambulance for Mahallu residents' },
    { id: 'per-10', member_id: 'mem-hh-137-1', committee_id: 'com-2022', name: 'P. Ibrahim Kallungal', name_ml: 'പി. ഇബ്രാഹിം കല്ലുങ്ങൽ', category: 'committee', role_title: 'Former President', role_title_ml: 'മുൻ പ്രസിഡന്റ്', phone: '+919847010088', phone_visibility: 'members', whatsapp: null, email: null, term_start: '2022-04-01', term_end: '2025-03-31', is_current: false, sort_order: 10, notes: '2022–2025 term' },
  ]

  const posts: Post[] = [
    {
      id: 'post-1',
      type: 'meeting',
      title_en: 'Annual General Body Meeting 2026',
      title_ml: 'വാർഷിക പൊതുയോഗം 2026',
      body_en: 'All Mahallu household heads are kindly requested to attend the Annual General Body meeting on Sunday, 20 December 2026 after Asr prayer at Poocholamad Juma Masjid Hall. Annual accounts and upcoming development works will be presented.',
      body_ml: '2026 ഡിസംബർ 20 ഞായറാഴ്ച അസർ നിസ്കാരത്തിന് ശേഷം പൂച്ചോലമാട് ജുമാ മസ്ജിദ് ഹാളിൽ വെച്ച് നടക്കുന്ന വാർഷിക പൊതുയോഗത്തിൽ എല്ലാ മഹല്ല് കുടുംബനാഥന്മാരും പങ്കെടുക്കണമെന്ന് അഭ്യർത്ഥിക്കുന്നു. വാർഷിക കണക്കുകളും വികസന പദ്ധതികളും യോഗത്തിൽ അവതരിപ്പിക്കും.',
      event_at: '2026-12-20T16:30:00+05:30',
      location: 'Poocholamad Juma Masjid Hall',
      audience: 'all',
      audience_area_ids: [],
      visibility: 'public',
      pinned: true,
      publish_at: '2026-12-01T08:00:00+05:30',
      expires_at: null,
      related_member_id: null,
    },
    {
      id: 'post-2',
      type: 'notice',
      title_en: 'Digital Census & Family Self-Update Portal Live',
      title_ml: 'ഡിജിറ്റൽ സെൻസസ് & കുടുംബ പോർട്ടൽ ആരംഭിച്ചു',
      body_en: 'Households can now sign in with their registered mobile number to verify family details, view monthly varisankhya receipts, and submit change requests directly to the committee.',
      body_ml: 'കുടുംബങ്ങൾക്ക് രജിസ്റ്റർ ചെയ്ത മൊബൈൽ നമ്പർ ഉപയോഗിച്ച് ലോഗിൻ ചെയ്ത് കുടുംബ വിവരങ്ങൾ പരിശോധിക്കാനും വരിസംഖ്യ രസീതുകൾ കാണാനും മാറ്റങ്ങൾക്കായി അപേക്ഷിക്കാനും ഇപ്പോൾ സൗകര്യമുണ്ട്.',
      event_at: null,
      location: 'Poocholamad Mahallu Office',
      audience: 'all',
      audience_area_ids: [],
      visibility: 'public',
      pinned: false,
      publish_at: '2026-11-28T09:00:00+05:30',
      expires_at: null,
      related_member_id: null,
    },
    {
      id: 'post-3',
      type: 'event',
      title_en: 'Madrasa Annual Day & Prize Distribution',
      title_ml: 'മദ്രസ വാർഷികവും സമ്മാനദാനവും',
      body_en: 'Hidayathul Islam Madrasa Annual Day and student prize distribution ceremony will be held on Sunday, 27 December 2026 at 9:30 AM. All parents and Mahallu members are warmly invited.',
      body_ml: 'ഹിദായത്തുൽ ഇസ്ലാം മദ്രസ വാർഷികാഘോഷവും വിദ്യാർത്ഥികൾക്കുള്ള സമ്മാനദാനവും 2026 ഡിസംബർ 27 ഞായറാഴ്ച രാവിലെ 9:30ന് മദ്രസ ഓഡിറ്റോറിയത്തിൽ നടക്കും.',
      event_at: '2026-12-27T09:30:00+05:30',
      location: 'Madrasa Auditorium',
      audience: 'all',
      audience_area_ids: [],
      visibility: 'public',
      pinned: false,
      publish_at: '2026-11-25T10:00:00+05:30',
      expires_at: null,
      related_member_id: null,
    },
    {
      id: 'post-4',
      type: 'notice',
      title_en: 'Area A1 & A2 Water Tank Cleaning Drive',
      title_ml: 'ഏരിയ A1 & A2 കുടിവെള്ള ടാങ്ക് ശുചീകരണം',
      body_en: 'Members-only notice: Volunteers in Masjid Central (A1) and North Angadi (A2) are invited for the mosque water tank cleaning drive this Saturday at 7:00 AM.',
      body_ml: 'അംഗങ്ങൾക്ക് മാത്രം: മസ്ജിദ് സെൻട്രൽ (A1), വടക്ക് അങ്ങാടി (A2) പ്രദേശങ്ങളിലെ വോളണ്ടിയർമാർ ശനിയാഴ്ച രാവിലെ 7 മണിക്ക് പള്ളി ശുചീകരണത്തിൽ പങ്കാളികളാകുക.',
      event_at: '2026-12-05T07:00:00+05:30',
      location: 'Juma Masjid Premises',
      audience: 'areas',
      audience_area_ids: ['area-1', 'area-2'],
      visibility: 'members',
      pinned: false,
      publish_at: '2026-12-02T14:00:00+05:30',
      expires_at: null,
      related_member_id: null,
    },
    {
      id: 'post-5',
      type: 'ramadan',
      title_en: 'Ramadan Iftar & Welfare Committee Planning',
      title_ml: 'റമദാൻ ഇഫ്താർ & ജീവകാരുണ്യ ആലോചനായോഗം',
      body_en: 'Advance planning for Ramadan food kits for BPL/AAY families has started. Members wishing to sponsor kits may contact the Treasurer.',
      body_ml: 'റമദാൻ ഭക്ഷ്യക്കിറ്റ് വിതരണത്തിനുള്ള പ്രാഥമിക ഒരുക്കങ്ങൾ ആരംഭിച്ചു. സഹകരിക്കാൻ താല്പര്യമുള്ളവർ ട്രഷററുമായി ബന്ധപ്പെടുക.',
      event_at: null,
      location: 'Mahallu Office',
      audience: 'all',
      audience_area_ids: [],
      visibility: 'members',
      pinned: false,
      publish_at: '2026-11-20T11:00:00+05:30',
      expires_at: null,
      related_member_id: null,
    },
  ]

  const users: UserProfile[] = [
    { id: 'user-super', phone: '+919847010001', display_name: 'Haji Abdul Kareem (President)', role: 'super_admin', household_id: 'hh-127', area_ids: [], is_active: true, pin: '1234', language: 'ml', last_login_at: '2026-12-04T09:15:00+05:30' },
    { id: 'user-secretary', phone: '+919847010002', display_name: 'P. K. Basheer (Secretary)', role: 'committee_admin', household_id: 'hh-128', area_ids: [], is_active: true, pin: '1234', language: 'ml', last_login_at: '2026-12-04T08:40:00+05:30' },
    { id: 'user-treasurer', phone: '+919847010003', display_name: 'C. H. Sulaiman (Treasurer)', role: 'treasurer', household_id: 'hh-131', area_ids: [], is_active: true, pin: '1234', language: 'ml', last_login_at: '2026-12-03T18:20:00+05:30' },
    { id: 'user-coord-1', phone: '+919847010010', display_name: 'M. Shihab (Coord A1 & A2)', role: 'coordinator', household_id: 'hh-134', area_ids: ['area-1', 'area-2'], is_active: true, pin: '1234', language: 'ml', last_login_at: '2026-12-03T17:10:00+05:30' },
    { id: 'user-coord-2', phone: '+919847010011', display_name: 'Faisal East (Coord A3 & A4)', role: 'coordinator', household_id: 'hh-129', area_ids: ['area-3', 'area-4'], is_active: true, pin: '1234', language: 'ml', last_login_at: '2026-12-02T14:00:00+05:30' },
    { id: 'user-hh-127', phone: '+919847020001', display_name: 'Abdul Rahman Thottathil (PMC-127)', role: 'household', household_id: 'hh-127', area_ids: [], is_active: true, pin: null, language: 'ml', last_login_at: '2026-12-04T07:50:00+05:30' },
    { id: 'user-hh-127-son', phone: '+919746030004', display_name: 'Niyas Thottathil (PMC-127)', role: 'household', household_id: 'hh-127', area_ids: [], is_active: true, pin: null, language: 'en', last_login_at: '2026-12-01T21:10:00+05:30' },
    { id: 'user-hh-128', phone: '+919847020002', display_name: 'Mohammed Kunhi Kunnath (PMC-128)', role: 'household', household_id: 'hh-128', area_ids: [], is_active: true, pin: null, language: 'ml', last_login_at: '2026-12-03T12:00:00+05:30' },
  ]

  const change_requests: ChangeRequest[] = [
    {
      id: 'cr-1',
      household_id: 'hh-127',
      requested_by: 'user-hh-127',
      requested_by_name: 'Abdul Rahman Thottathil',
      entity: 'member',
      entity_id: 'mem-hh-127-3',
      action: 'update',
      old_data: {
        occupation: 'Student',
        is_abroad: false,
        abroad_country: null,
        phone: '+919746030004',
      },
      new_data: {
        occupation: 'Software Engineer',
        is_abroad: true,
        abroad_country: 'UAE',
        phone: '+919746030004',
      },
      status: 'pending',
      reviewer_id: null,
      reviewed_at: null,
      review_note: null,
      created_at: '2026-12-03T19:15:00+05:30',
    },
    {
      id: 'cr-2',
      household_id: 'hh-128',
      requested_by: 'user-hh-128',
      requested_by_name: 'Mohammed Kunhi Kunnath',
      entity: 'member',
      entity_id: null,
      action: 'create',
      old_data: {},
      new_data: {
        full_name: 'Aisha Minhaj Kunnath',
        full_name_ml: 'ആയിഷ മിൻഹാജ് കുന്നത്ത്',
        relation_to_head: 'granddaughter',
        gender: 'female',
        dob: '2026-10-05',
        blood_group: 'O+',
        marital_status: 'single',
        is_abroad: false,
      },
      status: 'pending',
      reviewer_id: null,
      reviewed_at: null,
      review_note: null,
      created_at: '2026-12-03T11:20:00+05:30',
    },
    {
      id: 'cr-3',
      household_id: 'hh-131',
      requested_by: 'user-coord-1',
      requested_by_name: 'M. Shihab (Coord A1 & A2)',
      entity: 'household',
      entity_id: 'hh-131',
      action: 'update',
      old_data: {
        landmark: 'Near West Thodu Junction',
        ration_card_type: 'APL',
      },
      new_data: {
        landmark: 'Opposite West Thodu Bridge, Gate 2',
        ration_card_type: 'BPL',
      },
      status: 'pending',
      reviewer_id: null,
      reviewed_at: null,
      review_note: null,
      created_at: '2026-12-02T16:40:00+05:30',
    },
    {
      id: 'cr-4',
      household_id: 'hh-127',
      requested_by: 'user-hh-127',
      requested_by_name: 'Abdul Rahman Thottathil',
      entity: 'household',
      entity_id: 'hh-127',
      action: 'update',
      old_data: { landmark: 'Near Main Road' },
      new_data: { landmark: 'Near Masjid Central Junction' },
      status: 'approved',
      reviewer_id: 'user-secretary',
      reviewed_at: '2026-11-26T10:15:00+05:30',
      review_note: 'Verified with area coordinator.',
      created_at: '2026-11-25T09:10:00+05:30',
    },
  ]

  const audit_log: AuditLogEntry[] = [
    {
      id: 'aud-1',
      user_id: 'user-secretary',
      user_name: 'P. K. Basheer (Secretary)',
      action: 'APPROVE',
      table_name: 'change_requests',
      record_id: 'hh-127',
      record_label: 'PMC-127 Thottathil House',
      before: { landmark: 'Near Main Road' },
      after: { landmark: 'Near Masjid Central Junction' },
      at: '2026-11-26T10:15:00+05:30',
    },
    {
      id: 'aud-2',
      user_id: 'user-super',
      user_name: 'Haji Abdul Kareem (President)',
      action: 'UPDATE',
      table_name: 'mahallu_settings',
      record_id: 'settings-1',
      record_label: 'Mahallu Profile & Prayer Times',
      before: { jumuah_time: '12:40 PM' },
      after: { jumuah_time: '12:45 PM' },
      at: '2026-11-29T14:20:00+05:30',
    },
    {
      id: 'aud-3',
      user_id: 'user-treasurer',
      user_name: 'C. H. Sulaiman (Treasurer)',
      action: 'INSERT',
      table_name: 'payments',
      record_id: 'pay-1001',
      record_label: 'Receipt PMC/2026-27/1141',
      before: null,
      after: { amount: 600, method: 'cash', household: 'PMC-127' },
      at: '2026-12-01T10:30:00+05:30',
    },
  ]

  const notifications: AppNotification[] = [
    {
      id: 'not-1',
      profile_id: 'user-super',
      title_en: '3 pending census change requests',
      title_ml: '3 സെൻസസ് മാറ്റ അപേക്ഷകൾ അംഗീകാരം കാത്തിരിക്കുന്നു',
      body_en: 'Households PMC-127, PMC-128 and PMC-131 submitted updates.',
      body_ml: 'PMC-127, PMC-128, PMC-131 കുടുംബങ്ങൾ വിവരങ്ങൾ പുതുക്കാൻ അപേക്ഷിച്ചു.',
      link: '/admin/approvals',
      is_read: false,
      created_at: '2026-12-03T19:16:00+05:30',
    },
    {
      id: 'not-2',
      profile_id: 'user-secretary',
      title_en: 'New member addition request (PMC-128)',
      title_ml: 'പുതിയ അംഗത്തെ ചേർക്കാൻ അപേക്ഷ (PMC-128)',
      body_en: 'Mohammed Kunhi Kunnath requested adding a newborn member.',
      body_ml: 'മുഹമ്മദ് കുഞ്ഞി കുന്നത്ത് പുതിയ അംഗത്തെ ചേർക്കാൻ അപേക്ഷിച്ചു.',
      link: '/admin/approvals',
      is_read: false,
      created_at: '2026-12-03T11:25:00+05:30',
    },
    {
      id: 'not-3',
      profile_id: 'user-hh-127',
      title_en: 'Your address update was approved',
      title_ml: 'നിങ്ങളുടെ വിലാസ മാറ്റം അംഗീകരിച്ചു',
      body_en: 'Committee approved your landmark update for PMC-127.',
      body_ml: 'PMC-127 ലെ വിലാസ മാറ്റം കമ്മിറ്റി അംഗീകരിച്ചു.',
      link: '/my/requests',
      is_read: false,
      created_at: '2026-11-26T10:16:00+05:30',
    },
  ]

  // Data integrity invariants: strictly unique house IDs & codes, exactly 1 head per household
  const idSet = new Set(households.map((h) => h.id))
  const codeSet = new Set(households.map((h) => h.house_code))
  if (idSet.size !== households.length || codeSet.size !== households.length) {
    throw new Error('Seed data invariant violated: duplicate household id or house_code detected')
  }
  for (const h of households) {
    const heads = members.filter(
      (m) => m.household_id === h.id && m.relation_to_head === 'head' && m.is_alive && !m.deleted_at
    )
    if (heads.length !== 1) {
      throw new Error(`Seed data invariant violated: ${h.house_code} has ${heads.length} heads (expected 1)`)
    }
  }

  return {
    settings,
    areas,
    fee_categories,
    funds,
    account_heads,
    money_accounts,
    households,
    members,
    life_events,
    users,
    change_requests,
    subscription_dues,
    payments,
    transactions,
    committees,
    people,
    posts,
    audit_log,
    notifications,
  }
}
