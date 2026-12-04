import React from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Home, Wallet, Newspaper, PhoneCall, UserCircle, Globe, LayoutDashboard } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { isAdminRole } from '@/lib/permissions'
import { isSupabaseConfigured } from '@/lib/supabase'
import { useRealtimeSync } from '@/lib/queries'

export const HouseholdLayout: React.FC = () => {
  const { t, i18n } = useTranslation()
  const { user, updateUserLanguage } = useAuth()
  useRealtimeSync()
  const lang = i18n.language === 'en' ? 'en' : 'ml'

  const bottomTabs = [
    { to: '/my', label: t('nav.home'), icon: Home, end: true },
    { to: '/my/dues', label: t('nav.dues'), icon: Wallet },
    { to: '/my/news', label: t('nav.news'), icon: Newspaper },
    { to: '/my/contacts', label: t('nav.contacts'), icon: PhoneCall },
    { to: '/my/profile', label: t('nav.profile'), icon: UserCircle },
  ]

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF8F1] pb-20 md:pb-8">
      {!isSupabaseConfigured && (
        <div className="bg-[#E9A93A] text-[#073B33] text-xs font-medium py-1 px-4 text-center">
          {t('common.demoModeBanner')}
        </div>
      )}
      <header className="sticky top-0 z-30 bg-[#073B33] text-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/my" className="flex items-center gap-2.5 min-w-0">
            <img src="/icon.svg" alt="" className="w-9 h-9 rounded-xl" />
            <div className="min-w-0">
              <div className="font-bold leading-tight truncate">{t('appName')}</div>
              <div className="text-xs text-[#B7CFC5] truncate">{user?.display_name}</div>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {user && isAdminRole(user.role) && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E9A93A] text-[#073B33] text-xs font-semibold"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                Admin
              </Link>
            )}
            <button
              type="button"
              onClick={() => updateUserLanguage(lang === 'ml' ? 'en' : 'ml')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium min-h-[40px]"
            >
              <Globe className="w-4 h-4 text-[#E9A93A]" />
              {lang === 'ml' ? 'EN' : 'മലയാളം'}
            </button>
          </div>
        </div>

        {/* Desktop horizontal nav inside household layout */}
        <nav className="hidden md:block bg-[#0A4D42] border-t border-white/10">
          <div className="max-w-4xl mx-auto px-4 flex items-center gap-1 py-1.5">
            {bottomTabs.map((tab) => {
              const Icon = tab.icon
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  end={tab.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                      isActive ? 'bg-white text-[#073B33]' : 'text-[#DCE9E3] hover:bg-white/10'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </NavLink>
              )
            })}
            <NavLink
              to="/my/family"
              className={({ isActive }) =>
                `inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                  isActive ? 'bg-white text-[#073B33]' : 'text-[#DCE9E3] hover:bg-white/10'
                }`
              }
            >
              {t('nav.family')}
            </NavLink>
            <NavLink
              to="/my/requests"
              className={({ isActive }) =>
                `inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                  isActive ? 'bg-white text-[#073B33]' : 'text-[#DCE9E3] hover:bg-white/10'
                }`
              }
            >
              {t('nav.requests')}
            </NavLink>
          </div>
        </nav>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-5">
        <Outlet />
      </main>

      {/* Mobile bottom navigation: Home · Dues · News · Contacts · Profile */}
      <nav
        aria-label="Household Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E2D9C9] shadow-lg"
      >
        <div className="grid grid-cols-5">
          {bottomTabs.map((tab) => {
            const Icon = tab.icon
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center py-2.5 min-h-[60px] text-[11px] font-medium transition-colors ${
                    isActive ? 'text-[#0E8A62] font-semibold' : 'text-[#5A6D66]'
                  }`
                }
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="truncate max-w-[70px]">{tab.label}</span>
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
