import { createSeedDatabase, type MahalluDatabase } from './demoData'
import { generateId } from './utils'
import { canAccessHousehold, canSeeVisibility, isAdminRole } from './permissions'
import type {
  Area,
  AuditLogEntry,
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

const DB_KEY = 'pmc_mahallu_db_v2'

let cache: MahalluDatabase | null = null

export function getDb(): MahalluDatabase {
  if (cache) return cache
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(DB_KEY)
      if (raw) {
        cache = JSON.parse(raw) as MahalluDatabase
        return cache
      }
    } catch {
      // ignore corrupted storage and reseed
    }
  }
  cache = createSeedDatabase()
  persistDb(cache)
  return cache
}

export function persistDb(db: MahalluDatabase): void {
  cache = db
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db))
    } catch {
      // storage quota exceeded
    }
  }
}

export function resetSeedDb(): MahalluDatabase {
  const fresh = createSeedDatabase()
  persistDb(fresh)
  return fresh
}

function appendAudit(
  db: MahalluDatabase,
  actor: UserProfile | null,
  entry: Omit<AuditLogEntry, 'id' | 'user_id' | 'user_name' | 'at'>
) {
  db.audit_log.unshift({
    id: generateId(),
    user_id: actor?.id ?? null,
    user_name: actor?.display_name ?? 'System',
    at: new Date().toISOString(),
    ...entry,
  })
}

export function getHouseholdStats(db: MahalluDatabase, householdId: string) {
  const dues = db.subscription_dues.filter((d) => d.household_id === householdId)
  const pendingDues = dues.filter((d) => d.status === 'due' || d.status === 'partial')
  const totalDue = pendingDues.reduce((sum, d) => sum + (d.amount - d.paid_amount), 0)
  const members = db.members.filter((m) => m.household_id === householdId && !m.deleted_at)
  const head = members.find((m) => m.id === db.households.find((h) => h.id === householdId)?.head_member_id) ?? members[0] ?? null
  const payments = db.payments
    .filter((p) => p.household_id === householdId && p.status === 'valid')
    .sort((a, b) => b.paid_at.localeCompare(a.paid_at))
  return {
    membersCount: members.length,
    head,
    monthsBehind: pendingDues.length,
    totalDue,
    lastPaymentAt: payments[0]?.paid_at ?? null,
    dues,
    payments,
  }
}

export function listVisibleHouseholds(user: UserProfile | null): Household[] {
  const db = getDb()
  return db.households.filter(
    (h) => (!h.deleted_at || user?.role === 'super_admin') && canAccessHousehold(user, h.id, h.area_id)
  )
}

export function listVisibleMembers(user: UserProfile | null): Member[] {
  const db = getDb()
  const allowedIds = new Set(listVisibleHouseholds(user).map((h) => h.id))
  return db.members.filter((m) => !m.deleted_at && allowedIds.has(m.household_id))
}

export function listDirectoryPeople(user: UserProfile | null): Person[] {
  const db = getDb()
  return db.people
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((p) => {
      const showContact = canSeeVisibility(user, p.phone_visibility)
      return {
        ...p,
        phone: showContact ? p.phone : null,
        whatsapp: showContact ? p.whatsapp : null,
        email: showContact ? p.email : null,
      }
    })
}

export function saveHousehold(
  actor: UserProfile | null,
  input: Partial<Household> & { house_name: string; area_id: string; fee_category_id: string },
  existingId?: string
): Household {
  const db = getDb()
  const now = new Date().toISOString()

  if (existingId) {
    const idx = db.households.findIndex((h) => h.id === existingId)
    if (idx === -1) throw new Error('Household not found')
    const before = { ...db.households[idx] }
    const updated: Household = {
      ...before,
      ...input,
      updated_at: now,
    }
    db.households[idx] = updated
    appendAudit(db, actor, {
      action: 'UPDATE',
      table_name: 'households',
      record_id: updated.id,
      record_label: `${updated.house_code} ${updated.house_name}`,
      before: { house_name: before.house_name, area_id: before.area_id, status: before.status },
      after: { house_name: updated.house_name, area_id: updated.area_id, status: updated.status },
    })
    persistDb(db)
    return updated
  }

  const nextNum = db.households.length + 141
  const houseCode = input.house_code?.trim() || `PMC-${String(nextNum).padStart(3, '0')}`
  if (db.households.some((h) => h.house_code.toLowerCase() === houseCode.toLowerCase() && !h.deleted_at)) {
    throw new Error(`House code ${houseCode} already exists`)
  }

  const created: Household = {
    id: generateId(),
    house_code: houseCode,
    house_name: input.house_name,
    house_name_ml: input.house_name_ml ?? '',
    head_member_id: null,
    area_id: input.area_id,
    address_line: input.address_line ?? '',
    landmark: input.landmark ?? '',
    post_office: input.post_office ?? 'Poocholamad',
    pincode: input.pincode ?? '676505',
    lat: input.lat ?? null,
    lng: input.lng ?? null,
    ration_card_type: input.ration_card_type ?? 'APL',
    ownership: input.ownership ?? 'own',
    fee_category_id: input.fee_category_id,
    custom_monthly_fee: input.custom_monthly_fee ?? null,
    status: input.status ?? 'active',
    joined_on: input.joined_on ?? now.slice(0, 10),
    left_on: null,
    notes: input.notes ?? '',
    qr_token: `qr-${houseCode.toLowerCase()}`,
    consent_given_at: input.consent_given_at ?? now,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  }
  db.households.unshift(created)
  appendAudit(db, actor, {
    action: 'INSERT',
    table_name: 'households',
    record_id: created.id,
    record_label: `${created.house_code} ${created.house_name}`,
    before: null,
    after: { house_code: created.house_code, house_name: created.house_name, area_id: created.area_id },
  })
  persistDb(db)
  return created
}

export function saveMember(
  actor: UserProfile | null,
  input: Omit<Member, 'id' | 'deleted_at' | 'created_at'>,
  existingId?: string
): Member {
  const db = getDb()
  const now = new Date().toISOString()

  if (existingId) {
    const idx = db.members.findIndex((m) => m.id === existingId)
    if (idx === -1) throw new Error('Member not found')
    const before = { ...db.members[idx] }
    const updated: Member = { ...before, ...input }
    if (updated.relation_to_head === 'head' && updated.is_alive) {
      db.members.forEach((m) => {
        if (m.household_id === updated.household_id && m.id !== updated.id && m.relation_to_head === 'head') {
          m.relation_to_head = 'member'
        }
      })
      const hh = db.households.find((h) => h.id === updated.household_id)
      if (hh) hh.head_member_id = updated.id
    }
    db.members[idx] = updated
    appendAudit(db, actor, {
      action: 'UPDATE',
      table_name: 'members',
      record_id: updated.id,
      record_label: updated.full_name,
      before: { full_name: before.full_name, occupation: before.occupation, phone: before.phone },
      after: { full_name: updated.full_name, occupation: updated.occupation, phone: updated.phone },
    })
    persistDb(db)
    return updated
  }

  const created: Member = {
    ...input,
    id: generateId(),
    deleted_at: null,
    created_at: now,
  }
  if (created.relation_to_head === 'head' && created.is_alive) {
    db.members.forEach((m) => {
      if (m.household_id === created.household_id && m.relation_to_head === 'head') {
        m.relation_to_head = 'member'
      }
    })
    const hh = db.households.find((h) => h.id === created.household_id)
    if (hh) hh.head_member_id = created.id
  }
  db.members.push(created)
  appendAudit(db, actor, {
    action: 'INSERT',
    table_name: 'members',
    record_id: created.id,
    record_label: created.full_name,
    before: null,
    after: { full_name: created.full_name, household_id: created.household_id, relation: created.relation_to_head },
  })
  persistDb(db)
  return created
}

export function submitChangeRequest(
  actor: UserProfile,
  payload: Pick<ChangeRequest, 'household_id' | 'entity' | 'entity_id' | 'action' | 'old_data' | 'new_data'>
): ChangeRequest {
  const db = getDb()
  const req: ChangeRequest = {
    id: generateId(),
    ...payload,
    requested_by: actor.id,
    requested_by_name: actor.display_name,
    status: 'pending',
    reviewer_id: null,
    reviewed_at: null,
    review_note: null,
    created_at: new Date().toISOString(),
  }
  db.change_requests.unshift(req)

  // Notify committee admins
  const hh = db.households.find((h) => h.id === req.household_id)
  db.users
    .filter((u) => u.role === 'super_admin' || u.role === 'committee_admin')
    .forEach((admin) => {
      db.notifications.unshift({
        id: generateId(),
        profile_id: admin.id,
        title_en: `New change request from ${hh?.house_code ?? ''}`,
        title_ml: `${hh?.house_code ?? ''} പുതിയ മാറ്റ അപേക്ഷ`,
        body_en: `${actor.display_name} submitted a ${req.action} request on ${req.entity}.`,
        body_ml: `${actor.display_name} വിവരങ്ങൾ പുതുക്കാൻ അപേക്ഷ സമർപ്പിച്ചു.`,
        link: `/admin/approvals?selected=${req.id}`,
        is_read: false,
        created_at: new Date().toISOString(),
      })
    })

  appendAudit(db, actor, {
    action: 'INSERT',
    table_name: 'change_requests',
    record_id: req.id,
    record_label: `${hh?.house_code ?? ''} (${req.entity} ${req.action})`,
    before: req.old_data,
    after: req.new_data,
  })
  persistDb(db)
  return req
}

export function reviewChangeRequest(
  reviewer: UserProfile,
  reqId: string,
  decision: 'approved' | 'rejected',
  reviewNote: string
): ChangeRequest {
  const db = getDb()
  const req = db.change_requests.find((c) => c.id === reqId)
  if (!req || req.status !== 'pending') throw new Error('Request already processed')

  const now = new Date().toISOString()
  const hh = db.households.find((h) => h.id === req.household_id)

  if (decision === 'approved') {
    if (req.entity === 'household' && hh) {
      Object.assign(hh, req.new_data, { updated_at: now })
    } else if (req.entity === 'member' && req.action === 'create') {
      const nd = req.new_data as Record<string, unknown>
      const newMem: Member = {
        id: generateId(),
        household_id: req.household_id,
        full_name: String(nd.full_name ?? 'New Member'),
        full_name_ml: String(nd.full_name_ml ?? ''),
        relation_to_head: String(nd.relation_to_head ?? 'member'),
        gender: (nd.gender as Member['gender']) ?? 'male',
        dob: (nd.dob as string) || null,
        blood_group: (nd.blood_group as string) || null,
        phone: (nd.phone as string) || null,
        phone_visibility: 'private',
        email: null,
        education: (nd.education as string) || null,
        occupation: (nd.occupation as string) || null,
        workplace: null,
        is_abroad: Boolean(nd.is_abroad),
        abroad_country: (nd.abroad_country as string) || null,
        marital_status: (nd.marital_status as Member['marital_status']) ?? 'single',
        is_alive: true,
        date_of_death: null,
        photo_url: null,
        skills: [],
        is_blood_donor: Boolean(nd.is_blood_donor),
        is_volunteer: Boolean(nd.is_volunteer),
        aadhaar_last4: null,
        notes: '',
        deleted_at: null,
        created_at: now,
      }
      db.members.push(newMem)
      if (nd.life_event_type) {
        db.life_events.unshift({
          id: generateId(),
          household_id: req.household_id,
          member_id: newMem.id,
          type: nd.life_event_type as 'birth' | 'nikah' | 'moved_in',
          event_date: String(nd.dob || now.slice(0, 10)),
          details: { note: reviewNote || 'Added via approved family change request' },
          created_at: now,
        })
      }
    } else if (req.entity === 'member' && req.action === 'update' && req.entity_id) {
      const mem = db.members.find((m) => m.id === req.entity_id)
      if (mem) Object.assign(mem, req.new_data)
    }
  }

  req.status = decision
  req.reviewer_id = reviewer.id
  req.reviewed_at = now
  req.review_note = reviewNote

  db.notifications.unshift({
    id: generateId(),
    profile_id: req.requested_by,
    title_en: decision === 'approved' ? 'Change request approved' : 'Change request rejected',
    title_ml: decision === 'approved' ? 'മാറ്റ അപേക്ഷ അംഗീകരിച്ചു' : 'മാറ്റ അപേക്ഷ നിരസിച്ചു',
    body_en: reviewNote || `Your ${req.entity} update was ${decision}.`,
    body_ml: reviewNote || `നിങ്ങളുടെ അപേക്ഷ ${decision === 'approved' ? 'അംഗീകരിച്ചു' : 'നിരസിച്ചു'}.`,
    link: '/my/requests',
    is_read: false,
    created_at: now,
  })

  appendAudit(db, reviewer, {
    action: decision === 'approved' ? 'APPROVE' : 'REJECT',
    table_name: 'change_requests',
    record_id: req.household_id,
    record_label: `${hh?.house_code ?? ''} ${hh?.house_name ?? ''}`,
    before: req.old_data,
    after: req.new_data,
  })

  persistDb(db)
  return req
}

export function updateSettings(actor: UserProfile, patch: Partial<MahalluSettings>): MahalluSettings {
  const db = getDb()
  const before = { ...db.settings }
  db.settings = { ...db.settings, ...patch }
  appendAudit(db, actor, {
    action: 'UPDATE',
    table_name: 'mahallu_settings',
    record_id: db.settings.id,
    record_label: 'Mahallu Settings',
    before: { name_en: before.name_en, jumuah_time: before.jumuah_time, due_day: before.due_day },
    after: { name_en: db.settings.name_en, jumuah_time: db.settings.jumuah_time, due_day: db.settings.due_day },
  })
  persistDb(db)
  return db.settings
}

export function saveArea(actor: UserProfile, area: Partial<Area> & { code: string; name_en: string; name_ml: string }, existingId?: string): Area {
  const db = getDb()
  if (existingId) {
    const idx = db.areas.findIndex((a) => a.id === existingId)
    if (idx === -1) throw new Error('Area not found')
    const updated = { ...db.areas[idx], ...area }
    db.areas[idx] = updated
    appendAudit(db, actor, {
      action: 'UPDATE',
      table_name: 'areas',
      record_id: updated.id,
      record_label: `${updated.code} ${updated.name_en}`,
      before: null,
      after: { name_en: updated.name_en, name_ml: updated.name_ml },
    })
    persistDb(db)
    return updated
  }
  const created: Area = {
    id: generateId(),
    code: area.code.toUpperCase(),
    name_en: area.name_en,
    name_ml: area.name_ml,
    description: area.description ?? '',
    sort_order: db.areas.length + 1,
    is_active: true,
    coordinator_ids: area.coordinator_ids ?? [],
  }
  db.areas.push(created)
  appendAudit(db, actor, {
    action: 'INSERT',
    table_name: 'areas',
    record_id: created.id,
    record_label: `${created.code} ${created.name_en}`,
    before: null,
    after: { code: created.code, name_en: created.name_en },
  })
  persistDb(db)
  return created
}

export function saveFeeCategory(actor: UserProfile, cat: Omit<FeeCategory, 'id'>, existingId?: string): FeeCategory {
  const db = getDb()
  if (existingId) {
    const idx = db.fee_categories.findIndex((f) => f.id === existingId)
    if (idx === -1) throw new Error('Fee category not found')
    const updated = { ...db.fee_categories[idx], ...cat }
    db.fee_categories[idx] = updated
    appendAudit(db, actor, {
      action: 'UPDATE',
      table_name: 'fee_categories',
      record_id: updated.id,
      record_label: updated.name_en,
      before: null,
      after: { monthly_amount: updated.monthly_amount },
    })
    persistDb(db)
    return updated
  }
  const created: FeeCategory = { id: generateId(), ...cat }
  db.fee_categories.push(created)
  persistDb(db)
  return created
}

export function savePerson(actor: UserProfile, person: Omit<Person, 'id'>, existingId?: string): Person {
  const db = getDb()
  if (existingId) {
    const idx = db.people.findIndex((p) => p.id === existingId)
    if (idx === -1) throw new Error('Person not found')
    const updated = { ...db.people[idx], ...person }
    db.people[idx] = updated
    appendAudit(db, actor, {
      action: 'UPDATE',
      table_name: 'people',
      record_id: updated.id,
      record_label: updated.name,
      before: null,
      after: { role_title: updated.role_title, phone_visibility: updated.phone_visibility },
    })
    persistDb(db)
    return updated
  }
  const created: Person = { id: generateId(), ...person }
  db.people.push(created)
  appendAudit(db, actor, {
    action: 'INSERT',
    table_name: 'people',
    record_id: created.id,
    record_label: created.name,
    before: null,
    after: { role_title: created.role_title, category: created.category },
  })
  persistDb(db)
  return created
}

export function saveCommittee(actor: UserProfile, committee: Omit<Committee, 'id'>, existingId?: string): Committee {
  const db = getDb()
  if (committee.is_current) {
    db.committees.forEach((c) => {
      c.is_current = false
    })
  }
  if (existingId) {
    const idx = db.committees.findIndex((c) => c.id === existingId)
    if (idx === -1) throw new Error('Committee not found')
    db.committees[idx] = { ...db.committees[idx], ...committee }
    persistDb(db)
    return db.committees[idx]
  }
  const created: Committee = { id: generateId(), ...committee }
  db.committees.unshift(created)
  appendAudit(db, actor, {
    action: 'INSERT',
    table_name: 'committees',
    record_id: created.id,
    record_label: created.name,
    before: null,
    after: { name: created.name, is_current: created.is_current },
  })
  persistDb(db)
  return created
}

export function saveUserProfile(actor: UserProfile, user: Omit<UserProfile, 'id'>, existingId?: string): UserProfile {
  const db = getDb()
  if (existingId) {
    const idx = db.users.findIndex((u) => u.id === existingId)
    if (idx === -1) throw new Error('User not found')
    const updated = { ...db.users[idx], ...user }
    db.users[idx] = updated
    appendAudit(db, actor, {
      action: 'UPDATE',
      table_name: 'profiles',
      record_id: updated.id,
      record_label: updated.display_name,
      before: null,
      after: { role: updated.role, is_active: updated.is_active, area_ids: updated.area_ids },
    })
    persistDb(db)
    return updated
  }
  const created: UserProfile = { id: generateId(), ...user }
  db.users.push(created)
  appendAudit(db, actor, {
    action: 'INSERT',
    table_name: 'profiles',
    record_id: created.id,
    record_label: created.display_name,
    before: null,
    after: { phone: created.phone, role: created.role },
  })
  persistDb(db)
  return created
}

export function importHouseholdsBatch(
  actor: UserProfile,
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
): Household[] {
  const db = getDb()
  const created: Household[] = []
  for (const row of rows) {
    const area =
      db.areas.find((a) => a.code.toLowerCase() === row.area_code.toLowerCase()) ?? db.areas[0]
    const hh = saveHousehold(actor, {
      house_code: row.house_code,
      house_name: row.house_name,
      house_name_ml: row.house_name_ml ?? '',
      area_id: area.id,
      fee_category_id: db.fee_categories[0].id,
      ration_card_type: row.ration_card_type ?? 'APL',
      ownership: row.ownership ?? 'own',
    })
    if (row.head_name) {
      saveMember(actor, {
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
  appendAudit(db, actor, {
    action: 'IMPORT',
    table_name: 'households',
    record_id: null,
    record_label: `CSV Import (${created.length} households)`,
    before: null,
    after: { imported_count: created.length },
  })
  persistDb(db)
  return created
}

export function runGlobalSearch(user: UserProfile | null, rawQuery: string): GlobalSearchResult[] {
  const q = rawQuery.trim().toLowerCase()
  if (q.length < 2 || !user || !isAdminRole(user.role)) return []
  const db = getDb()
  const results: GlobalSearchResult[] = []

  // Households (scoped to user role/areas)
  const visibleHH = listVisibleHouseholds(user)
  const hhMap = new Map(visibleHH.map((h) => [h.id, h]))
  const areaMap = new Map(db.areas.map((a) => [a.id, a]))

  visibleHH
    .filter(
      (h) =>
        h.house_code.toLowerCase().includes(q) ||
        h.house_name.toLowerCase().includes(q) ||
        h.house_name_ml.toLowerCase().includes(q)
    )
    .slice(0, 6)
    .forEach((h) => {
      const area = areaMap.get(h.area_id)
      results.push({
        entity_type: 'household',
        entity_id: h.id,
        title: `${h.house_code} — ${h.house_name}`,
        subtitle: `${h.house_name_ml || ''} · ${area?.name_en ?? ''}`,
        url: `/admin/households/${h.id}`,
      })
    })

  // Members (Malayalam + English + phone)
  listVisibleMembers(user)
    .filter(
      (m) =>
        m.full_name.toLowerCase().includes(q) ||
        m.full_name_ml.toLowerCase().includes(q) ||
        (m.phone ?? '').toLowerCase().includes(q)
    )
    .slice(0, 6)
    .forEach((m) => {
      const hh = hhMap.get(m.household_id)
      results.push({
        entity_type: 'member',
        entity_id: m.id,
        title: `${m.full_name}${m.full_name_ml ? ` (${m.full_name_ml})` : ''}`,
        subtitle: `${hh?.house_code ?? ''} · ${m.phone ?? m.relation_to_head}`,
        url: `/admin/members/${m.id}`,
      })
    })

  // Receipts
  db.payments
    .filter(
      (p) =>
        (p.receipt_no.toLowerCase().includes(q) || p.payer_name.toLowerCase().includes(q)) &&
        (!p.household_id || hhMap.has(p.household_id))
    )
    .slice(0, 4)
    .forEach((p) => {
      results.push({
        entity_type: 'payment',
        entity_id: p.id,
        title: p.receipt_no,
        subtitle: `${p.payer_name} · ₹${p.amount}`,
        url: `/admin/payments/${p.id}`,
      })
    })

  // Vouchers (admin/treasurer)
  if (user.role !== 'coordinator') {
    db.transactions
      .filter(
        (t) =>
          t.voucher_no.toLowerCase().includes(q) ||
          t.party_name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((t) => {
        results.push({
          entity_type: 'transaction',
          entity_id: t.id,
          title: t.voucher_no,
          subtitle: `${t.party_name} · ₹${t.amount}`,
          url: `/admin/accounts/transactions/${t.id}`,
        })
      })
  }

  // People directory
  db.people
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.name_ml.toLowerCase().includes(q) ||
        p.role_title.toLowerCase().includes(q)
    )
    .slice(0, 4)
    .forEach((p) => {
      results.push({
        entity_type: 'person',
        entity_id: p.id,
        title: p.name,
        subtitle: `${p.role_title} · ${p.category}`,
        url: `/admin/people/${p.id}`,
      })
    })

  // Posts
  db.posts
    .filter(
      (p) => p.title_en.toLowerCase().includes(q) || p.title_ml.toLowerCase().includes(q)
    )
    .slice(0, 4)
    .forEach((p) => {
      results.push({
        entity_type: 'post',
        entity_id: p.id,
        title: p.title_en,
        subtitle: p.title_ml,
        url: `/news/${p.id}`,
      })
    })

  return results
}

export function verifyPublicToken(token: string) {
  const db = getDb()
  const pay = db.payments.find(
    (p) => p.verify_token.toLowerCase() === token.toLowerCase() || p.receipt_no.toLowerCase() === token.toLowerCase()
  )
  if (pay) {
    return {
      valid: pay.status === 'valid',
      kind: 'receipt' as const,
      number: pay.receipt_no,
      name: pay.payer_name,
      amount: pay.amount,
      date: pay.paid_at,
      status: pay.status,
    }
  }
  const hh = db.households.find((h) => h.qr_token.toLowerCase() === token.toLowerCase())
  if (hh) {
    return {
      valid: hh.status === 'active',
      kind: 'household' as const,
      number: hh.house_code,
      name: hh.house_name,
      amount: null,
      date: hh.joined_on,
      status: hh.status,
    }
  }
  return { valid: false as const }
}
