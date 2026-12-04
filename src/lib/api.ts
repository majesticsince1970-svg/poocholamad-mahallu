import { supabase, isSupabaseConfigured } from './supabase'
import { isAdminRole } from './permissions'
import * as demoStore from './store'
import type { MahalluDatabase } from './demoData'
import type {
  Area,
  ChangeRequest,
  Committee,
  FeeCategory,
  GlobalSearchResult,
  Household,
  MahalluSettings,
  Member,
  Person,
  UserProfile,
} from '@/types/domain'

const EMPTY_SETTINGS: MahalluSettings = {
  id: '',
  name_en: 'Poocholamad Mahallu Committee',
  name_ml: 'പൂച്ചോലമാട് മഹല്ല് കമ്മിറ്റി',
  registration_no: '',
  mosque_name_en: 'Poocholamad Juma Masjid',
  mosque_name_ml: 'പൂച്ചോലമാട് ജുമാ മസ്ജിദ്',
  address_en: '',
  address_ml: '',
  lat: null,
  lng: null,
  phone: '',
  email: '',
  logo_url: null,
  bank_name: '',
  bank_account_no: '',
  bank_ifsc: '',
  bank_branch: '',
  upi_id: '',
  jumuah_time: '12:45 PM',
  prayer_times: { fajr: '05:10 AM', dhuhr: '12:30 PM', asr: '03:55 PM', maghrib: '06:15 PM', isha: '07:35 PM' },
  about_en: '',
  about_ml: '',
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
  privacy_text_ml: '',
  privacy_text_en: '',
  consent_text_ml: '',
  consent_text_en: '',
}

export async function fetchMahalluDb(user: UserProfile | null): Promise<MahalluDatabase> {
  if (!isSupabaseConfigured || !supabase) {
    return { ...demoStore.getDb() }
  }

  const isAuth = Boolean(user)
  const isAdmin = Boolean(user && isAdminRole(user.role))

  const settingsTable = isAuth ? 'mahallu_settings' : 'public_mahallu_profile_v'
  const peopleSource = !isAuth ? 'public_people_v' : isAdmin ? 'people' : 'members_people_v'
  const postsSource = isAuth ? 'posts' : 'public_posts_v'

  const [
    settingsRes,
    areasRes,
    areaCoordsRes,
    committeesRes,
    peopleRes,
    postsRes,
    feeRes,
    householdsRes,
    membersRes,
    eventsRes,
    crRes,
    duesRes,
    paymentsRes,
    profilesRes,
    profileAreasRes,
    notifRes,
    fundsRes,
    headsRes,
    accountsRes,
    txRes,
    auditRes,
  ] = await Promise.all([
    supabase.from(settingsTable).select('*').limit(1).maybeSingle(),
    supabase.from('areas').select('*').is('deleted_at', null).order('sort_order'),
    supabase.from('area_coordinators').select('area_id, profile_id'),
    supabase.from('committees').select('*').is('deleted_at', null).order('start_date', { ascending: false }),
    supabase.from(peopleSource).select('*').order('sort_order'),
    supabase.from(postsSource).select('*').order('pinned', { ascending: false }).order('publish_at', { ascending: false }),
    isAuth ? supabase.from('fee_categories').select('*').is('deleted_at', null) : Promise.resolve({ data: [] }),
    isAuth ? supabase.from('households').select('*').is('deleted_at', null).order('house_code') : Promise.resolve({ data: [] }),
    isAuth ? supabase.from('members').select('*').is('deleted_at', null).order('full_name') : Promise.resolve({ data: [] }),
    isAuth ? supabase.from('life_events').select('*').is('deleted_at', null).order('event_date', { ascending: false }) : Promise.resolve({ data: [] }),
    isAuth ? supabase.from('change_requests').select('*').is('deleted_at', null).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
    isAuth ? supabase.from('subscription_dues').select('*').is('deleted_at', null).order('period') : Promise.resolve({ data: [] }),
    isAuth ? supabase.from('payments').select('*').is('deleted_at', null).order('paid_at', { ascending: false }) : Promise.resolve({ data: [] }),
    isAuth
      ? supabase
          .from('profiles')
          .select('id, phone, display_name, role, household_id, is_active, language, last_login_at')
          .is('deleted_at', null)
      : Promise.resolve({ data: [] }),
    isAuth ? supabase.from('profile_areas').select('profile_id, area_id') : Promise.resolve({ data: [] }),
    isAuth && user
      ? supabase.from('notifications').select('*').eq('profile_id', user.id).order('created_at', { ascending: false }).limit(30)
      : Promise.resolve({ data: [] }),
    isAdmin ? supabase.from('fund_balance_v').select('*') : Promise.resolve({ data: [] }),
    isAdmin ? supabase.from('account_heads').select('*').is('deleted_at', null) : Promise.resolve({ data: [] }),
    isAdmin ? supabase.from('account_balance_v').select('*') : Promise.resolve({ data: [] }),
    isAdmin ? supabase.from('transactions').select('*').is('deleted_at', null).order('date', { ascending: false }).limit(150) : Promise.resolve({ data: [] }),
    isAdmin ? supabase.from('audit_log').select('*').order('at', { ascending: false }).limit(150) : Promise.resolve({ data: [] }),
  ])

  const profileAreasMap = new Map<string, string[]>()
  for (const row of (profileAreasRes.data ?? []) as Array<{ profile_id: string; area_id: string }>) {
    const arr = profileAreasMap.get(row.profile_id) ?? []
    arr.push(row.area_id)
    profileAreasMap.set(row.profile_id, arr)
  }

  const areaCoordsMap = new Map<string, string[]>()
  for (const row of (areaCoordsRes.data ?? []) as Array<{ area_id: string; profile_id: string }>) {
    const arr = areaCoordsMap.get(row.area_id) ?? []
    arr.push(row.profile_id)
    areaCoordsMap.set(row.area_id, arr)
  }

  const users: UserProfile[] = ((profilesRes.data ?? []) as Array<Record<string, unknown>>).map((p) => ({
    id: String(p.id),
    phone: String(p.phone ?? ''),
    display_name: String(p.display_name ?? ''),
    role: p.role as UserProfile['role'],
    household_id: (p.household_id as string | null) ?? null,
    area_ids: profileAreasMap.get(String(p.id)) ?? [],
    is_active: Boolean(p.is_active),
    pin: null, // Never read or stored in browser
    language: p.language === 'en' ? 'en' : 'ml',
    last_login_at: (p.last_login_at as string | null) ?? null,
  }))
  const userNameMap = new Map(users.map((u) => [u.id, u.display_name]))

  const rawSettings = (settingsRes.data ?? {}) as Partial<MahalluSettings>
  const settings: MahalluSettings = {
    ...EMPTY_SETTINGS,
    ...rawSettings,
    prayer_times: {
      ...EMPTY_SETTINGS.prayer_times,
      ...(rawSettings.prayer_times ?? {}),
    },
  }

  const areas: Area[] = ((areasRes.data ?? []) as Array<Record<string, unknown>>).map((a) => ({
    id: String(a.id),
    code: String(a.code),
    name_en: String(a.name_en),
    name_ml: String(a.name_ml ?? a.name_en),
    description: String(a.description ?? ''),
    sort_order: Number(a.sort_order ?? 0),
    is_active: Boolean(a.is_active ?? true),
    coordinator_ids: areaCoordsMap.get(String(a.id)) ?? [],
  }))

  const fee_categories: FeeCategory[] = ((feeRes.data ?? []) as Array<Record<string, unknown>>).map((f) => ({
    id: String(f.id),
    name_en: String(f.name_en),
    name_ml: String(f.name_ml ?? f.name_en),
    monthly_amount: Number(f.monthly_amount ?? 0),
    is_exempt: Boolean(f.is_exempt),
    is_active: Boolean(f.is_active ?? true),
    effective_from: String(f.created_at ?? '').slice(0, 10) || '2026-04-01',
  }))

  const funds = ((fundsRes.data ?? []) as Array<Record<string, unknown>>).map((f) => ({
    id: String(f.fund_id ?? f.id),
    name_en: String(f.name_en),
    name_ml: String(f.name_ml ?? f.name_en),
    is_restricted: Boolean(f.is_restricted),
    opening_balance: Number(f.opening_balance ?? 0),
    current_balance: Number(f.current_balance ?? f.opening_balance ?? 0),
  }))

  const money_accounts = ((accountsRes.data ?? []) as Array<Record<string, unknown>>).map((a) => ({
    id: String(a.account_id ?? a.id),
    name: String(a.name),
    type: (a.type as 'cash' | 'bank' | 'upi') ?? 'cash',
    opening_balance: Number(a.opening_balance ?? 0),
    current_balance: Number(a.current_balance ?? a.opening_balance ?? 0),
  }))

  const households: Household[] = ((householdsRes.data ?? []) as Array<Record<string, unknown>>).map((h) => ({
    id: String(h.id),
    house_code: String(h.house_code),
    house_name: String(h.house_name),
    house_name_ml: String(h.house_name_ml ?? ''),
    head_member_id: (h.head_member_id as string | null) ?? null,
    area_id: String(h.area_id),
    address_line: String(h.address_line ?? ''),
    landmark: String(h.landmark ?? ''),
    post_office: String(h.post_office ?? 'Poocholamad'),
    pincode: String(h.pincode ?? ''),
    lat: (h.lat as number | null) ?? null,
    lng: (h.lng as number | null) ?? null,
    ration_card_type: (h.ration_card_type as Household['ration_card_type']) ?? 'APL',
    ownership: (h.ownership as Household['ownership']) ?? 'own',
    fee_category_id: String(h.fee_category_id),
    custom_monthly_fee: h.custom_monthly_fee != null ? Number(h.custom_monthly_fee) : null,
    status: (h.status as Household['status']) ?? 'active',
    joined_on: String(h.joined_on ?? ''),
    left_on: (h.left_on as string | null) ?? null,
    notes: String(h.notes ?? ''),
    qr_token: String(h.qr_token ?? ''),
    consent_given_at: (h.consent_given_at as string | null) ?? null,
    deleted_at: (h.deleted_at as string | null) ?? null,
    created_at: String(h.created_at ?? ''),
    updated_at: String(h.updated_at ?? ''),
  }))

  const members: Member[] = ((membersRes.data ?? []) as Array<Record<string, unknown>>).map((m) => ({
    id: String(m.id),
    household_id: String(m.household_id),
    full_name: String(m.full_name),
    full_name_ml: String(m.full_name_ml ?? ''),
    relation_to_head: String(m.relation_to_head ?? 'member'),
    gender: (m.gender as Member['gender']) ?? 'male',
    dob: (m.dob as string | null) ?? null,
    blood_group: (m.blood_group as string | null) ?? null,
    phone: (m.phone as string | null) ?? null,
    phone_visibility: (m.phone_visibility as Member['phone_visibility']) ?? 'private',
    email: (m.email as string | null) ?? null,
    education: (m.education as string | null) ?? null,
    occupation: (m.occupation as string | null) ?? null,
    workplace: (m.workplace as string | null) ?? null,
    is_abroad: Boolean(m.is_abroad),
    abroad_country: (m.abroad_country as string | null) ?? null,
    marital_status: (m.marital_status as Member['marital_status']) ?? 'single',
    is_alive: m.is_alive !== false,
    date_of_death: (m.date_of_death as string | null) ?? null,
    photo_url: (m.photo_url as string | null) ?? null,
    skills: Array.isArray(m.skills) ? (m.skills as string[]) : [],
    is_blood_donor: Boolean(m.is_blood_donor),
    is_volunteer: Boolean(m.is_volunteer),
    aadhaar_last4: (m.aadhaar_last4 as string | null) ?? null,
    notes: String(m.notes ?? ''),
    deleted_at: (m.deleted_at as string | null) ?? null,
    created_at: String(m.created_at ?? ''),
  }))

  const change_requests: ChangeRequest[] = ((crRes.data ?? []) as Array<Record<string, unknown>>).map((c) => ({
    id: String(c.id),
    household_id: String(c.household_id),
    requested_by: String(c.requested_by),
    requested_by_name: userNameMap.get(String(c.requested_by)) ?? 'Member',
    entity: c.entity as ChangeRequest['entity'],
    entity_id: (c.entity_id as string | null) ?? null,
    action: c.action as ChangeRequest['action'],
    old_data: (c.old_data as Record<string, unknown>) ?? {},
    new_data: (c.new_data as Record<string, unknown>) ?? {},
    status: c.status as ChangeRequest['status'],
    reviewer_id: (c.reviewer_id as string | null) ?? null,
    reviewed_at: (c.reviewed_at as string | null) ?? null,
    review_note: (c.review_note as string | null) ?? null,
    created_at: String(c.created_at ?? ''),
  }))

  const payments = ((paymentsRes.data ?? []) as Array<Record<string, unknown>>).map((p) => ({
    id: String(p.id),
    receipt_no: String(p.receipt_no),
    household_id: (p.household_id as string | null) ?? null,
    payer_name: String(p.payer_name),
    amount: Number(p.amount ?? 0),
    method: (p.method as 'cash' | 'upi' | 'bank' | 'online') ?? 'cash',
    money_account_id: String(p.money_account_id),
    fund_id: String(p.fund_id),
    purpose: (p.purpose as 'subscription' | 'donation' | 'zakat' | 'other') ?? 'subscription',
    collected_by: (p.collected_by as string | null) ?? null,
    paid_at: String(p.paid_at ?? ''),
    notes: (p.notes as string | null) ?? null,
    status: (p.status as 'valid' | 'cancelled') ?? 'valid',
    verify_token: String(p.verify_token ?? ''),
    months_covered: [],
  }))

  const audit_log = ((auditRes.data ?? []) as Array<Record<string, unknown>>).map((a) => ({
    id: String(a.id),
    user_id: (a.user_id as string | null) ?? null,
    user_name: a.user_id ? userNameMap.get(String(a.user_id)) ?? String(a.user_id).slice(0, 8) : 'System',
    action: String(a.action) as 'INSERT' | 'UPDATE' | 'DELETE' | 'APPROVE' | 'REJECT' | 'IMPORT',
    table_name: String(a.table_name),
    record_id: (a.record_id as string | null) ?? null,
    record_label: `${a.table_name} ${a.record_id ? String(a.record_id).slice(0, 8) : ''}`,
    before: (a.before as Record<string, unknown> | null) ?? null,
    after: (a.after as Record<string, unknown> | null) ?? null,
    at: String(a.at ?? ''),
  }))

  return {
    settings,
    areas,
    fee_categories,
    funds,
    account_heads: (headsRes.data ?? []) as MahalluDatabase['account_heads'],
    money_accounts,
    households,
    members,
    life_events: (eventsRes.data ?? []) as MahalluDatabase['life_events'],
    users,
    change_requests,
    subscription_dues: ((duesRes.data ?? []) as Array<Record<string, unknown>>).map((d) => ({
      id: String(d.id),
      household_id: String(d.household_id),
      period: String(d.period),
      amount: Number(d.amount ?? 0),
      status: d.status as 'due' | 'partial' | 'paid' | 'waived',
      paid_amount: Number(d.paid_amount ?? 0),
      waived_reason: (d.waived_reason as string | null) ?? null,
    })),
    payments,
    transactions: ((txRes.data ?? []) as Array<Record<string, unknown>>).map((t) => ({
      id: String(t.id),
      voucher_no: String(t.voucher_no),
      type: t.type as 'income' | 'expense' | 'transfer',
      date: String(t.date),
      account_head_id: String(t.account_head_id),
      fund_id: String(t.fund_id),
      money_account_id: String(t.money_account_id),
      amount: Number(t.amount ?? 0),
      party_name: String(t.party_name ?? ''),
      description: String(t.description ?? ''),
      source: (t.source as 'manual' | 'payment') ?? 'manual',
      payment_id: (t.payment_id as string | null) ?? null,
      status: t.status as 'draft' | 'pending_approval' | 'approved' | 'rejected',
    })),
    committees: (committeesRes.data ?? []) as Committee[],
    people: ((peopleRes.data ?? []) as Array<Record<string, unknown>>).map((p) => ({
      id: String(p.id),
      member_id: (p.member_id as string | null) ?? null,
      committee_id: (p.committee_id as string | null) ?? null,
      name: String(p.name),
      name_ml: String(p.name_ml ?? p.name),
      category: p.category as Person['category'],
      role_title: String(p.role_title),
      role_title_ml: String(p.role_title_ml ?? p.role_title),
      phone: (p.phone as string | null) ?? null,
      phone_visibility: (p.phone_visibility as Person['phone_visibility']) ?? 'members',
      whatsapp: (p.whatsapp as string | null) ?? null,
      email: (p.email as string | null) ?? null,
      term_start: (p.term_start as string | null) ?? null,
      term_end: (p.term_end as string | null) ?? null,
      is_current: Boolean(p.is_current ?? true),
      sort_order: Number(p.sort_order ?? 0),
      notes: String(p.notes ?? ''),
    })),
    posts: ((postsRes.data ?? []) as Array<Record<string, unknown>>).map((p) => ({
      id: String(p.id),
      type: p.type as MahalluDatabase['posts'][number]['type'],
      title_en: String(p.title_en),
      title_ml: String(p.title_ml),
      body_en: String(p.body_en),
      body_ml: String(p.body_ml),
      event_at: (p.event_at as string | null) ?? null,
      location: (p.location as string | null) ?? null,
      audience: (p.audience as 'all' | 'areas' | 'committee') ?? 'all',
      audience_area_ids: Array.isArray(p.audience_area_ids) ? (p.audience_area_ids as string[]) : [],
      visibility: (p.visibility as 'public' | 'members' | 'private') ?? 'public',
      pinned: Boolean(p.pinned),
      publish_at: String(p.publish_at ?? ''),
      expires_at: (p.expires_at as string | null) ?? null,
      related_member_id: (p.related_member_id as string | null) ?? null,
    })),
    audit_log,
    notifications: (notifRes.data ?? []) as MahalluDatabase['notifications'],
  }
}

export async function apiSaveHousehold(
  actor: UserProfile | null,
  input: Partial<Household> & { house_name: string; area_id: string; fee_category_id: string },
  existingId?: string
): Promise<Household> {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.saveHousehold(actor, input, existingId)
  }

  const payload = {
    house_code: input.house_code,
    house_name: input.house_name,
    house_name_ml: input.house_name_ml || null,
    area_id: input.area_id,
    address_line: input.address_line || null,
    landmark: input.landmark || null,
    post_office: input.post_office || 'Poocholamad',
    pincode: input.pincode || null,
    ration_card_type: input.ration_card_type ?? 'APL',
    ownership: input.ownership ?? 'own',
    fee_category_id: input.fee_category_id,
    status: input.status ?? 'active',
    notes: input.notes || null,
    consent_given_at: input.consent_given_at ?? new Date().toISOString(),
  }

  if (existingId) {
    const { data, error } = await supabase
      .from('households')
      .update(payload)
      .eq('id', existingId)
      .select()
      .single()
    if (error) throw new Error(error.message)
    return data as Household
  }

  const { data, error } = await supabase.from('households').insert(payload).select().single()
  if (error) throw new Error(error.message)
  return data as Household
}

export async function apiSaveMember(
  actor: UserProfile | null,
  input: Omit<Member, 'id' | 'deleted_at' | 'created_at'>,
  existingId?: string
): Promise<Member> {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.saveMember(actor, input, existingId)
  }

  // If setting a new active head, demote existing head in this household first so uq_one_head_per_household holds cleanly
  if (input.relation_to_head === 'head' && input.is_alive) {
    const q = supabase
      .from('members')
      .update({ relation_to_head: 'member' })
      .eq('household_id', input.household_id)
      .eq('relation_to_head', 'head')
      .is('deleted_at', null)
    if (existingId) q.neq('id', existingId)
    await q
  }

  const payload = {
    household_id: input.household_id,
    full_name: input.full_name,
    full_name_ml: input.full_name_ml || null,
    relation_to_head: input.relation_to_head,
    gender: input.gender,
    dob: input.dob || null,
    blood_group: input.blood_group || null,
    phone: input.phone || null,
    phone_visibility: input.phone_visibility,
    email: input.email || null,
    education: input.education || null,
    occupation: input.occupation || null,
    workplace: input.workplace || null,
    is_abroad: input.is_abroad,
    abroad_country: input.is_abroad ? input.abroad_country : null,
    marital_status: input.marital_status,
    is_alive: input.is_alive,
    date_of_death: input.date_of_death || null,
    skills: input.skills,
    is_blood_donor: input.is_blood_donor,
    is_volunteer: input.is_volunteer,
    aadhaar_last4: input.aadhaar_last4 || null,
    notes: input.notes || null,
  }

  let saved: Member
  if (existingId) {
    const { data, error } = await supabase.from('members').update(payload).eq('id', existingId).select().single()
    if (error) throw new Error(error.message)
    saved = data as Member
  } else {
    const { data, error } = await supabase.from('members').insert(payload).select().single()
    if (error) throw new Error(error.message)
    saved = data as Member
  }

  if (saved.relation_to_head === 'head') {
    await supabase.from('households').update({ head_member_id: saved.id }).eq('id', saved.household_id)
  }
  return saved
}

export async function apiSubmitChangeRequest(
  actor: UserProfile,
  payload: Pick<ChangeRequest, 'household_id' | 'entity' | 'entity_id' | 'action' | 'old_data' | 'new_data'>
) {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.submitChangeRequest(actor, payload)
  }

  const { data, error } = await supabase
    .from('change_requests')
    .insert({
      household_id: payload.household_id,
      requested_by: actor.id,
      entity: payload.entity,
      entity_id: payload.entity_id,
      action: payload.action,
      old_data: payload.old_data,
      new_data: payload.new_data,
      status: 'pending',
    })
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function apiReviewChangeRequest(
  reviewer: UserProfile,
  reqId: string,
  decision: 'approved' | 'rejected',
  reviewNote: string
) {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.reviewChangeRequest(reviewer, reqId, decision, reviewNote)
  }

  const rpcName = decision === 'approved' ? 'approve_change_request' : 'reject_change_request'
  const { error } = await supabase.rpc(rpcName, {
    req_id: reqId,
    p_review_note: reviewNote || null,
  })
  if (error) throw new Error(error.message)
}

export async function apiUpdateSettings(actor: UserProfile, patch: Partial<MahalluSettings>) {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.updateSettings(actor, patch)
  }
  const { id, ...rest } = patch
  if (!id) throw new Error('Settings ID missing')
  const { error } = await supabase.from('mahallu_settings').update(rest).eq('id', id)
  if (error) throw new Error(error.message)
}

export async function apiSaveArea(
  actor: UserProfile,
  area: Partial<Area> & { code: string; name_en: string; name_ml: string },
  existingId?: string
) {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.saveArea(actor, area, existingId)
  }
  const payload = {
    code: area.code.toUpperCase(),
    name_en: area.name_en,
    name_ml: area.name_ml,
    description: area.description || null,
    is_active: area.is_active ?? true,
  }
  const res = existingId
    ? await supabase.from('areas').update(payload).eq('id', existingId)
    : await supabase.from('areas').insert(payload)
  if (res.error) throw new Error(res.error.message)
}

export async function apiSaveFeeCategory(actor: UserProfile, cat: Omit<FeeCategory, 'id'>, existingId?: string) {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.saveFeeCategory(actor, cat, existingId)
  }
  const payload = {
    name_en: cat.name_en,
    name_ml: cat.name_ml,
    monthly_amount: cat.monthly_amount,
    is_exempt: cat.is_exempt,
    is_active: cat.is_active,
  }
  const res = existingId
    ? await supabase.from('fee_categories').update(payload).eq('id', existingId)
    : await supabase.from('fee_categories').insert(payload)
  if (res.error) throw new Error(res.error.message)
}

export async function apiSavePerson(actor: UserProfile, person: Omit<Person, 'id'>, existingId?: string) {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.savePerson(actor, person, existingId)
  }
  const res = existingId
    ? await supabase.from('people').update(person).eq('id', existingId)
    : await supabase.from('people').insert(person)
  if (res.error) throw new Error(res.error.message)
}

export async function apiSaveCommittee(actor: UserProfile, committee: Omit<Committee, 'id'>, existingId?: string) {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.saveCommittee(actor, committee, existingId)
  }
  if (committee.is_current) {
    await supabase.from('committees').update({ is_current: false }).eq('is_current', true)
  }
  const res = existingId
    ? await supabase.from('committees').update(committee).eq('id', existingId)
    : await supabase.from('committees').insert(committee)
  if (res.error) throw new Error(res.error.message)
}

export async function apiCreateUser(
  actor: UserProfile,
  payload: {
    display_name: string
    phone: string
    role: UserProfile['role']
    household_id: string | null
    area_ids: string[]
    pin: string | null
  }
) {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.saveUserProfile(actor, {
      ...payload,
      is_active: true,
      language: 'ml',
      last_login_at: null,
    })
  }
  const { data, error } = await supabase.functions.invoke('admin-users', {
    body: { action: 'create', ...payload },
  })
  if (error || !data?.ok) {
    throw new Error(data?.error ?? error?.message ?? 'Failed to create user login')
  }
  return data.profile
}

export async function apiToggleUserActive(actor: UserProfile, target: UserProfile) {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.saveUserProfile(actor, { ...target, is_active: !target.is_active }, target.id)
  }
  const { data, error } = await supabase.functions.invoke('admin-users', {
    body: { action: 'toggle_active', user_id: target.id, is_active: !target.is_active },
  })
  if (error || !data?.ok) {
    throw new Error(data?.error ?? error?.message ?? 'Failed to update user status')
  }
}

export async function apiResetUserPin(actor: UserProfile, target: UserProfile, newPin: string) {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.saveUserProfile(actor, { ...target, pin: newPin }, target.id)
  }
  const { data, error } = await supabase.functions.invoke('admin-users', {
    body: { action: 'reset_pin', user_id: target.id, pin: newPin },
  })
  if (error || !data?.ok) {
    throw new Error(data?.error ?? error?.message ?? 'Failed to reset PIN')
  }
}

export async function apiImportHouseholdsBatch(
  actor: UserProfile,
  db: MahalluDatabase,
  rows: Array<{
    house_code: string
    house_name: string
    house_name_ml?: string
    area_code: string
    head_name: string
    head_phone?: string
    ration_card_type?: 'APL' | 'BPL' | 'AAY' | 'none'
    ownership?: 'own' | 'rented'
  }>
): Promise<Household[]> {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.importHouseholdsBatch(actor, rows)
  }

  const created: Household[] = []
  for (const row of rows) {
    const area = db.areas.find((a) => a.code.toLowerCase() === row.area_code.toLowerCase()) ?? db.areas[0]
    const fee = db.fee_categories[0]
    const hh = await apiSaveHousehold(actor, {
      house_code: row.house_code,
      house_name: row.house_name,
      house_name_ml: row.house_name_ml ?? '',
      area_id: area.id,
      fee_category_id: fee.id,
      ration_card_type: row.ration_card_type ?? 'APL',
      ownership: row.ownership ?? 'own',
    })
    if (row.head_name) {
      await apiSaveMember(actor, {
        household_id: hh.id,
        full_name: row.head_name,
        full_name_ml: '',
        relation_to_head: 'head',
        gender: 'male',
        dob: null,
        blood_group: null,
        phone: row.head_phone || null,
        phone_visibility: 'private',
        email: null,
        education: null,
        occupation: null,
        workplace: null,
        is_abroad: false,
        abroad_country: null,
        marital_status: 'married',
        is_alive: true,
        date_of_death: null,
        photo_url: null,
        skills: [],
        is_blood_donor: false,
        is_volunteer: false,
        aadhaar_last4: null,
        notes: '',
      })
    }
    created.push(hh)
  }
  return created
}

export async function apiMarkAllNotificationsRead(userId: string) {
  if (!isSupabaseConfigured || !supabase) {
    const store = demoStore.getDb()
    store.notifications.forEach((n) => {
      if (n.profile_id === userId) n.is_read = true
    })
    demoStore.persistDb(store)
    return
  }
  await supabase.from('notifications').update({ is_read: true }).eq('profile_id', userId).eq('is_read', false)
}

export async function apiGlobalSearch(user: UserProfile | null, query: string): Promise<GlobalSearchResult[]> {
  if (query.trim().length < 2) return []
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.runGlobalSearch(user, query)
  }
  const { data, error } = await supabase.rpc('global_search', { q: query.trim() })
  if (error || !Array.isArray(data)) return []
  return data as GlobalSearchResult[]
}

export async function apiVerifyPublicToken(token: string) {
  if (!isSupabaseConfigured || !supabase) {
    return demoStore.verifyPublicToken(token)
  }
  const { data, error } = await supabase.rpc('verify_public_token', { p_token: token })
  if (error || !data) return { valid: false as const }
  return data as {
    valid: boolean
    kind?: 'receipt' | 'certificate' | 'household'
    number?: string
    name?: string
    amount?: number | null
    date?: string
    status?: string
  }
}
