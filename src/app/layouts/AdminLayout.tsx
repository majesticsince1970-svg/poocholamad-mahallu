import React, { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  LayoutDashboard,
  Home,
  Users,
  ClipboardCheck,
  MapPin,
  Wallet,
  BookOpen,
  Contact,
  Shield,
  Newspaper,
  MessageSquare,
  FolderArchive,
  BarChart3,
  Settings,
  UserCog,
  History,
  Upload,
  Globe,
  Bell,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { can, ROLE_LABELS, type PermissionResource } from '@/lib/permissions'
import { useMahalluDb, useInvalidateMahallu, useRealtimeSync } from '@/lib/queries'
import { apiMarkAllNotificationsRead } from '@/lib/api'
import { isSupabaseConfigured } from '@/lib/supabase'
import { GlobalSearch } from '@/components/ui/GlobalSearch'
import { Badge } from '@/components/ui/primitives'

interface NavItem {
  to: string
  labelKey: string
  icon: React.ElementType
  resource: PermissionResource
  end?: boolean
  badge?: number
}

interface NavGroup {
  titleKey: string
  items: NavItem[]
}

export const AdminLayout: React.FC = () => {
  const { t, i18n } = useTranslation()
  const { user, logout, updateUserLanguage } = useAuth()
  useRealtimeSync()
  const { data: db } = useMahalluDb()
  const invalidate = useInvalidateMahallu()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const lang = i18n.language === 'en' ? 'en' : 'ml'

  const pendingApprovals = db?.change_requests.filter((c) => c.status === 'pending').length ?? 0
  const myNotifs = (db?.notifications ?? []).filter((n) => n.profile_id === user?.id)
  const unreadCount = myNotifs.filter((n) => !n.is_read).length

  const groups: NavGroup[] = [
    {
      titleKey: 'nav.dashboard',
      items: [
        { to: '/admin', labelKey: 'nav.dashboard', icon: LayoutDashboard, resource: 'dashboard', end: true },
      ],
    },
    {
      titleKey: 'nav.census',
      items: [
        { to: '/admin/households', labelKey: 'nav.households', icon: Home, resource: 'households' },
        { to: '/admin/members', labelKey: 'nav.members', icon: Users, resource: 'members' },
        { to: '/admin/approvals', labelKey: 'nav.approvals', icon: ClipboardCheck, resource: 'approvals', badge: pendingApprovals },
        { to: '/admin/areas', labelKey: 'nav.areas', icon: MapPin, resource: 'areas' },
      ],
    },
    {
      titleKey: 'nav.directory',
      items: [
        { to: '/admin/people', labelKey: 'nav.people', icon: Contact, resource: 'people' },
        { to: '/admin/committees', labelKey: 'nav.committees', icon: Shield, resource: 'committees' },
      ],
    },
    {
      titleKey: 'nav.subscriptions',
      items: [
        { to: '/admin/subscriptions', labelKey: 'nav.subscriptions', icon: Wallet, resource: 'subscriptions' },
        { to: '/admin/accounts', labelKey: 'nav.accounts', icon: BookOpen, resource: 'accounts' },
      ],
    },
    {
      titleKey: 'nav.communication',
      items: [
        { to: '/admin/posts', labelKey: 'nav.posts', icon: Newspaper, resource: 'posts' },
        { to: '/admin/whatsapp', labelKey: 'nav.whatsapp', icon: MessageSquare, resource: 'whatsapp' },
        { to: '/admin/records', labelKey: 'nav.records', icon: FolderArchive, resource: 'records' },
        { to: '/admin/reports', labelKey: 'nav.reports', icon: BarChart3, resource: 'reports' },
      ],
    },
    {
      titleKey: 'nav.system',
      items: [
        { to: '/admin/settings', labelKey: 'nav.settings', icon: Settings, resource: 'settings' },
        { to: '/admin/users', labelKey: 'nav.users', icon: UserCog, resource: 'users' },
        { to: '/admin/audit', labelKey: 'nav.audit', icon: History, resource: 'audit' },
        { to: '/admin/import', labelKey: 'nav.import', icon: Upload, resource: 'import' },
      ],
    },
  ]

  const markAllRead = async () => {
    if (!user) return
    await apiMarkAllNotificationsRead(user.id)
    invalidate()
  }

  const renderNav = (isMobile = false) => (
    <div className="flex flex-col h-full bg-[#073B33] text-[#DCE9E3]">
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <Link to="/admin" className="flex items-center gap-2.5 min-w-0">
          <img src="/icon.svg" alt="" className="w-8 h-8 rounded-lg shrink-0" />
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="font-bold text-white text-sm leading-tight truncate">{t('appName')}</div>
              <div className="text-[11px] text-[#E9A93A] truncate">Admin Console</div>
            </div>
          )}
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-2 rounded-lg hover:bg-white/10 text-white"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#B7CFC5]"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
        {groups.map((group) => {
          const visibleItems = group.items.filter((item) => can(user, 'view', item.resource))
          if (visibleItems.length === 0) return null
          return (
            <div key={group.titleKey}>
              {(!collapsed || isMobile) && (
                <div className="px-3 mb-1 text-[11px] font-semibold uppercase tracking-wider text-[#8FB5A8]">
                  {t(group.titleKey)}
                </div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => isMobile && setMobileOpen(false)}
                      title={collapsed && !isMobile ? t(item.labelKey) : undefined}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[42px] ${
                          isActive
                            ? 'bg-[#0E8A62] text-white shadow-sm'
                            : 'text-[#DCE9E3] hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {(!collapsed || isMobile) && (
                        <>
                          <span className="truncate flex-1">{t(item.labelKey)}</span>
                          {item.badge ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#E9A93A] text-[#073B33]">
                              {item.badge}
                            </span>
                          ) : null}
                        </>
                      )}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      <div className="p-3 border-t border-white/10 shrink-0 space-y-2">
        {user?.household_id && (!collapsed || isMobile) && (
          <Link
            to="/my"
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-white"
          >
            <Home className="w-4 h-4 text-[#E9A93A]" />
            <span>{t('nav.family')} Portal</span>
          </Link>
        )}
        <button
          type="button"
          onClick={() => {
            logout()
            navigate('/')
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#F5C5BB] hover:bg-[#EF6B4F]/20 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobile) && <span>{t('nav.logout')}</span>}
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-[#FBF8F1]">
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderNav(false)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[82vw] h-full shadow-2xl">{renderNav(true)}</div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {!isSupabaseConfigured && (
          <div className="bg-[#073B33] text-[#FBF8F1] text-xs py-1 px-4 text-center border-b border-white/10">
            {t('common.demoModeBanner')}
          </div>
        )}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-[#E7E0D3] px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden tap-target flex items-center justify-center rounded-xl hover:bg-[#F1ECE1]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5 text-[#073B33]" />
            </button>
            <GlobalSearch />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => updateUserLanguage(lang === 'ml' ? 'en' : 'ml')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2D9C9] bg-[#FBF8F1] hover:bg-[#F1ECE1] text-xs font-semibold text-[#073B33] min-h-[40px]"
            >
              <Globe className="w-4 h-4 text-[#0E8A62]" />
              <span>{lang === 'ml' ? 'EN' : 'മലയാളം'}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative tap-target flex items-center justify-center rounded-xl border border-[#E2D9C9] bg-white hover:bg-[#FBF8F1]"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4 text-[#073B33]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#EF6B4F] text-white text-[11px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-[#E2D9C9] shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#F0EAE0] flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#073B33]">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs text-[#0E8A62] font-medium hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#F5EFE3]">
                    {myNotifs.length === 0 ? (
                      <div className="p-6 text-center text-sm text-[#6B7E77]">No notifications</div>
                    ) : (
                      myNotifs.slice(0, 8).map((n) => (
                        <Link
                          key={n.id}
                          to={n.link}
                          onClick={() => setNotifOpen(false)}
                          className={`block px-4 py-3 hover:bg-[#FBF8F1] ${!n.is_read ? 'bg-[#0E8A62]/5' : ''}`}
                        >
                          <div className="text-sm font-medium text-[#073B33]">
                            {lang === 'ml' ? n.title_ml : n.title_en}
                          </div>
                          <div className="text-xs text-[#5A6D66] mt-0.5">
                            {lang === 'ml' ? n.body_ml : n.body_en}
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {user && (
              <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#E7E0D3]">
                <div className="text-right">
                  <div className="text-xs font-semibold text-[#073B33] leading-tight max-w-[150px] truncate">
                    {user.display_name}
                  </div>
                  <Badge tone="green" className="text-[10px] py-0 px-2 mt-0.5">
                    {lang === 'ml' ? ROLE_LABELS[user.role].ml : ROLE_LABELS[user.role].en}
                  </Badge>
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
