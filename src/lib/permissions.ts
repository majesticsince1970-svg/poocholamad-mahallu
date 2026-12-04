import type { AppRole, UserProfile, VisibilityLevel } from '@/types/domain'

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'manage'
  | 'export'

export type PermissionResource =
  | 'admin_panel'
  | 'dashboard'
  | 'households'
  | 'members'
  | 'approvals'
  | 'areas'
  | 'people'
  | 'committees'
  | 'subscriptions'
  | 'payments'
  | 'accounts'
  | 'posts'
  | 'whatsapp'
  | 'reports'
  | 'settings'
  | 'settings_finance'
  | 'users'
  | 'audit'
  | 'import'
  | 'welfare'
  | 'records'

const ROLE_PERMISSIONS: Record<AppRole, Partial<Record<PermissionResource, PermissionAction[]>>> = {
  super_admin: {
    admin_panel: ['view'],
    dashboard: ['view'],
    households: ['view', 'create', 'edit', 'delete', 'export'],
    members: ['view', 'create', 'edit', 'delete', 'export'],
    approvals: ['view', 'approve'],
    areas: ['view', 'create', 'edit', 'delete'],
    people: ['view', 'create', 'edit', 'delete'],
    committees: ['view', 'create', 'edit', 'delete'],
    subscriptions: ['view', 'create', 'edit', 'manage', 'export'],
    payments: ['view', 'create', 'edit', 'delete', 'export'],
    accounts: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
    posts: ['view', 'create', 'edit', 'delete'],
    whatsapp: ['view', 'create', 'manage'],
    reports: ['view', 'export'],
    settings: ['view', 'edit', 'manage'],
    settings_finance: ['view', 'edit', 'manage'],
    users: ['view', 'create', 'edit', 'delete', 'manage'],
    audit: ['view', 'export'],
    import: ['view', 'create'],
    welfare: ['view', 'create', 'edit', 'delete'],
    records: ['view', 'create', 'edit', 'delete', 'approve'],
  },
  committee_admin: {
    admin_panel: ['view'],
    dashboard: ['view'],
    households: ['view', 'create', 'edit', 'export'],
    members: ['view', 'create', 'edit', 'export'],
    approvals: ['view', 'approve'],
    areas: ['view', 'create', 'edit'],
    people: ['view', 'create', 'edit', 'delete'],
    committees: ['view', 'create', 'edit'],
    subscriptions: ['view', 'export'],
    payments: ['view'],
    accounts: ['view'],
    posts: ['view', 'create', 'edit', 'delete'],
    whatsapp: ['view', 'create'],
    reports: ['view', 'export'],
    settings: ['view', 'edit'],
    audit: ['view'],
    import: ['view', 'create'],
    welfare: ['view', 'create', 'edit'],
    records: ['view', 'create', 'edit', 'approve'],
  },
  treasurer: {
    admin_panel: ['view'],
    dashboard: ['view'],
    households: ['view', 'export'],
    members: ['view'],
    areas: ['view'],
    people: ['view'],
    committees: ['view'],
    subscriptions: ['view', 'create', 'edit', 'manage', 'export'],
    payments: ['view', 'create', 'edit', 'delete', 'export'],
    accounts: ['view', 'create', 'edit', 'export'],
    reports: ['view', 'export'],
    settings: ['view'],
    settings_finance: ['view', 'edit'],
    audit: ['view'],
  },
  coordinator: {
    admin_panel: ['view'],
    dashboard: ['view'],
    households: ['view', 'edit'], // area-scoped + proposals
    members: ['view'],
    approvals: ['view'],
    areas: ['view'],
    people: ['view'],
    subscriptions: ['view'],
    payments: ['view', 'create'], // cash in assigned area
  },
  household: {},
  public: {},
}

export function can(
  user: UserProfile | null | undefined,
  action: PermissionAction,
  resource: PermissionResource
): boolean {
  const role: AppRole = user?.is_active ? user.role : 'public'
  const allowed = ROLE_PERMISSIONS[role]?.[resource]
  return Boolean(allowed && allowed.includes(action))
}

export function isAdminRole(role: AppRole | undefined): boolean {
  return (
    role === 'super_admin' ||
    role === 'committee_admin' ||
    role === 'treasurer' ||
    role === 'coordinator'
  )
}

export function canSeeVisibility(
  user: UserProfile | null | undefined,
  visibility: VisibilityLevel
): boolean {
  if (visibility === 'public') return true
  if (!user || !user.is_active) return false
  if (visibility === 'members') return true
  return isAdminRole(user.role)
}

export function canAccessHousehold(
  user: UserProfile | null | undefined,
  householdId: string,
  householdAreaId?: string
): boolean {
  if (!user || !user.is_active) return false
  if (user.role === 'super_admin' || user.role === 'committee_admin' || user.role === 'treasurer') {
    return true
  }
  if (user.role === 'coordinator') {
    return Boolean(householdAreaId && user.area_ids.includes(householdAreaId))
  }
  if (user.role === 'household') {
    return user.household_id === householdId
  }
  return false
}

export const ROLE_LABELS: Record<AppRole, { en: string; ml: string; badge: string }> = {
  super_admin: { en: 'Super Admin', ml: 'സൂപ്പർ അഡ്മിൻ', badge: 'bg-[#073B33] text-white' },
  committee_admin: { en: 'Committee Admin', ml: 'കമ്മിറ്റി അഡ്മിൻ', badge: 'bg-[#0E8A62] text-white' },
  treasurer: { en: 'Treasurer', ml: 'ട്രഷറർ', badge: 'bg-[#E9A93A] text-[#073B33]' },
  coordinator: { en: 'Area Coordinator', ml: 'ഏരിയ കോർഡിനേറ്റർ', badge: 'bg-[#2F80ED] text-white' },
  household: { en: 'Household Member', ml: 'കുടുംബാംഗം', badge: 'bg-[#6D5BD0] text-white' },
  public: { en: 'Public', ml: 'പൊതുജനം', badge: 'bg-slate-200 text-slate-700' },
}
