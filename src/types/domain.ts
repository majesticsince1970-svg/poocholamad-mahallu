export type AppRole =
  | 'super_admin'
  | 'committee_admin'
  | 'treasurer'
  | 'coordinator'
  | 'household'
  | 'public'

export type VisibilityLevel = 'public' | 'members' | 'private'
export type RationCardType = 'APL' | 'BPL' | 'AAY' | 'none'
export type OwnershipType = 'own' | 'rented'
export type HouseholdStatus = 'active' | 'moved_out' | 'merged' | 'inactive'
export type GenderType = 'male' | 'female' | 'other'
export type MaritalStatus = 'single' | 'married' | 'widowed' | 'divorced'
export type LifeEventType = 'birth' | 'nikah' | 'death' | 'moved_in' | 'moved_out' | 'new_household'
export type ChangeEntity = 'household' | 'member'
export type ChangeAction = 'create' | 'update' | 'delete'
export type ApprovalStatus = 'pending' | 'approved' | 'rejected'
export type DueStatus = 'due' | 'partial' | 'paid' | 'waived'
export type PaymentMethod = 'cash' | 'upi' | 'bank' | 'online'
export type PaymentPurpose = 'subscription' | 'donation' | 'zakat' | 'other'
export type PaymentStatus = 'valid' | 'cancelled'
export type PersonCategory = 'committee' | 'staff' | 'service' | 'other'
export type PostType = 'notice' | 'event' | 'death' | 'meeting' | 'ramadan' | 'urgent'
export type PostAudience = 'all' | 'areas' | 'committee'

export interface MahalluSettings {
  id: string
  name_en: string
  name_ml: string
  registration_no: string
  mosque_name_en: string
  mosque_name_ml: string
  address_en: string
  address_ml: string
  lat: number | null
  lng: number | null
  phone: string
  email: string
  logo_url: string | null
  bank_name: string
  bank_account_no: string
  bank_ifsc: string
  bank_branch: string
  upi_id: string
  jumuah_time: string
  prayer_times: {
    fajr: string
    dhuhr: string
    asr: string
    maghrib: string
    isha: string
  }
  about_en: string
  about_ml: string
  fy_start_month: number
  due_day: number
  reminder_day: number
  defaulter_after_months: number
  allow_advance_payment: boolean
  large_expense_limit: number
  receipt_format: string
  voucher_format: string
  house_code_format: string
  certificate_format: string
  wa_default_language: 'ml' | 'en'
  wa_sender_name: string
  privacy_text_ml: string
  privacy_text_en: string
  consent_text_ml: string
  consent_text_en: string
}

export interface Area {
  id: string
  code: string
  name_en: string
  name_ml: string
  description: string
  sort_order: number
  is_active: boolean
  coordinator_ids: string[]
}

export interface FeeCategory {
  id: string
  name_en: string
  name_ml: string
  monthly_amount: number
  is_exempt: boolean
  is_active: boolean
  effective_from: string
}

export interface Fund {
  id: string
  name_en: string
  name_ml: string
  is_restricted: boolean
  opening_balance: number
  current_balance: number
}

export interface AccountHead {
  id: string
  type: 'income' | 'expense'
  name_en: string
  name_ml: string
  default_fund_id: string
  is_active: boolean
}

export interface MoneyAccount {
  id: string
  name: string
  type: 'cash' | 'bank' | 'upi'
  opening_balance: number
  current_balance: number
}

export interface Household {
  id: string
  house_code: string
  house_name: string
  house_name_ml: string
  head_member_id: string | null
  area_id: string
  address_line: string
  landmark: string
  post_office: string
  pincode: string
  lat: number | null
  lng: number | null
  ration_card_type: RationCardType
  ownership: OwnershipType
  fee_category_id: string
  custom_monthly_fee: number | null
  status: HouseholdStatus
  joined_on: string
  left_on: string | null
  notes: string
  qr_token: string
  consent_given_at: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export interface Member {
  id: string
  household_id: string
  full_name: string
  full_name_ml: string
  relation_to_head: string
  gender: GenderType
  dob: string | null
  blood_group: string | null
  phone: string | null
  phone_visibility: VisibilityLevel
  email: string | null
  education: string | null
  occupation: string | null
  workplace: string | null
  is_abroad: boolean
  abroad_country: string | null
  marital_status: MaritalStatus
  is_alive: boolean
  date_of_death: string | null
  photo_url: string | null
  skills: string[]
  is_blood_donor: boolean
  is_volunteer: boolean
  aadhaar_last4: string | null
  notes: string
  deleted_at: string | null
  created_at: string
}

export interface LifeEvent {
  id: string
  member_id: string | null
  household_id: string
  type: LifeEventType
  event_date: string
  details: Record<string, string>
  created_at: string
}

export interface UserProfile {
  id: string
  phone: string
  display_name: string
  role: AppRole
  household_id: string | null
  area_ids: string[]
  is_active: boolean
  pin: string | null // In Supabase stored as pin_hash; demo stores 4-digit PIN
  language: 'ml' | 'en'
  last_login_at: string | null
}

export interface ChangeRequest {
  id: string
  household_id: string
  requested_by: string
  requested_by_name: string
  entity: ChangeEntity
  entity_id: string | null
  action: ChangeAction
  old_data: Record<string, unknown>
  new_data: Record<string, unknown>
  status: ApprovalStatus
  reviewer_id: string | null
  reviewed_at: string | null
  review_note: string | null
  created_at: string
}

export interface SubscriptionDue {
  id: string
  household_id: string
  period: string // YYYY-MM-01
  amount: number
  status: DueStatus
  paid_amount: number
  waived_reason: string | null
}

export interface Payment {
  id: string
  receipt_no: string
  household_id: string | null
  payer_name: string
  amount: number
  method: PaymentMethod
  money_account_id: string
  fund_id: string
  purpose: PaymentPurpose
  collected_by: string | null
  paid_at: string
  notes: string | null
  status: PaymentStatus
  verify_token: string
  months_covered: string[]
}

export interface LedgerTransaction {
  id: string
  voucher_no: string
  type: 'income' | 'expense' | 'transfer'
  date: string
  account_head_id: string
  fund_id: string
  money_account_id: string
  amount: number
  party_name: string
  description: string
  source: 'manual' | 'payment'
  payment_id: string | null
  status: 'draft' | 'pending_approval' | 'approved' | 'rejected'
}

export interface Committee {
  id: string
  name: string
  name_ml: string
  start_date: string
  end_date: string | null
  is_current: boolean
}

export interface Person {
  id: string
  member_id: string | null
  committee_id: string | null
  name: string
  name_ml: string
  category: PersonCategory
  role_title: string
  role_title_ml: string
  phone: string | null
  phone_visibility: VisibilityLevel
  whatsapp: string | null
  email: string | null
  term_start: string | null
  term_end: string | null
  is_current: boolean
  sort_order: number
  notes: string
}

export interface Post {
  id: string
  type: PostType
  title_en: string
  title_ml: string
  body_en: string
  body_ml: string
  event_at: string | null
  location: string | null
  audience: PostAudience
  audience_area_ids: string[]
  visibility: VisibilityLevel
  pinned: boolean
  publish_at: string
  expires_at: string | null
  related_member_id: string | null
}

export interface AuditLogEntry {
  id: string
  user_id: string | null
  user_name: string
  action: 'INSERT' | 'UPDATE' | 'DELETE' | 'APPROVE' | 'REJECT' | 'IMPORT'
  table_name: string
  record_id: string | null
  record_label: string
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  at: string
}

export interface AppNotification {
  id: string
  profile_id: string
  title_en: string
  title_ml: string
  body_en: string
  body_ml: string
  link: string
  is_read: boolean
  created_at: string
}

export interface GlobalSearchResult {
  entity_type: 'household' | 'member' | 'payment' | 'transaction' | 'person' | 'post' | 'area'
  entity_id: string
  title: string
  subtitle: string
  url: string
}
