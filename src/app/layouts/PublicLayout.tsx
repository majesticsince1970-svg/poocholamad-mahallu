import React, { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Globe, LogIn, Menu, X, ShieldCheck, LayoutDashboard, Home } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { isAdminRole } from '@/lib/permissions'
import { isSupabaseConfigured } from '@/lib/supabase'
import { Button } from '@/components/ui/primitives'

export const PublicLayout: React.FC = () => {
  const { t, i18n } = useTranslation()
  const { user, updateUserLanguage } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const lang = i18n.language === 'en' ? 'en' : 'ml'

  const toggleLang = () => updateUserLanguage(lang === 'ml' ? 'en' : 'ml')

  const navItems = [
    { to: '/', label: t('nav.home'), end: true },
    { to: '/news', label: t('nav.news') },
    { to: '/committee', label: t('nav.committee') },
    { to: '/about', label: t('nav.about') },
    { to: '/privacy', label: t('nav.privacy') },
  ]

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF8F1]">
      {!isSupabaseConfigured && (
        <div className="bg-[#073B33] text-[#FBF8F1] text-xs py-1.5 px-4 text-center">
          {t('common.demoModeBanner')}
        </div>
      )}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E7E0D3]">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <img src="/icon.svg" alt="" className="w-9 h-9 rounded-xl shrink-0" />
            <div className="min-w-0">
              <div className="font-bold text-[#073B33] leading-tight truncate">{t('appName')}</div>
              <div className="text-[11px] text-[#5A6D66] hidden sm:block truncate">
                {lang === 'ml' ? 'Poocholamad Mahallu' : 'പൂച്ചോലമാട് മഹല്ല്'}
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
                    isActive ? 'bg-[#0E8A62]/12 text-[#0E8A62]' : 'text-[#314740] hover:bg-[#F5EFE3]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={toggleLang} aria-label="Toggle language">
              <Globe className="w-4 h-4 text-[#0E8A62]" />
              <span>{lang === 'ml' ? 'EN' : 'മലയാളം'}</span>
            </Button>

            {user ? (
              <Link to={isAdminRole(user.role) ? '/admin' : '/my'}>
                <Button variant="primary" size="sm">
                  {isAdminRole(user.role) ? (
                    <LayoutDashboard className="w-4 h-4" />
                  ) : (
                    <Home className="w-4 h-4" />
                  )}
                  <span className="hidden sm:inline">
                    {isAdminRole(user.role) ? t('nav.dashboard') : t('nav.family')}
                  </span>
                </Button>
              </Link>
            ) : (
              <Link to="/login">
                <Button variant="primary" size="sm">
                  <LogIn className="w-4 h-4" />
                  <span>{t('nav.login')}</span>
                </Button>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="md:hidden tap-target flex items-center justify-center rounded-xl hover:bg-[#F1ECE1]"
              aria-label="Toggle menu"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-[#EFE9DD] bg-white px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `block px-4 py-3 rounded-xl text-base font-medium ${
                    isActive ? 'bg-[#0E8A62]/12 text-[#0E8A62]' : 'text-[#073B33]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-[#073B33] text-[#DCE9E3] mt-12">
        <div className="max-w-6xl mx-auto px-4 py-10 grid sm:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <img src="/icon.svg" alt="" className="w-8 h-8 rounded-lg" />
              <span className="font-bold text-white text-lg">{t('appName')}</span>
            </div>
            <p className="text-sm text-[#B7CFC5]">{t('appTagline')}</p>
          </div>
          <div className="space-y-2 text-sm">
            <div className="font-semibold text-[#E9A93A]">Quick Links</div>
            <div className="flex flex-col gap-1.5">
              <Link to="/news" className="hover:text-white">{t('nav.news')}</Link>
              <Link to="/committee" className="hover:text-white">{t('nav.committee')}</Link>
              <Link to="/about" className="hover:text-white">{t('nav.about')}</Link>
              <Link to="/verify/verify-pmc-2026-27-1141" className="hover:text-white inline-flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-[#E9A93A]" /> {t('public.verifyTitle')}
              </Link>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="font-semibold text-[#E9A93A]">{t('nav.privacy')}</div>
            <p className="text-[#B7CFC5]">
              Poocholamad, Malappuram, Kerala 676505 · Reg: WAKF/MLP/1978/0412
            </p>
            <Link to="/privacy" className="inline-block underline text-[#E9A93A] hover:text-white">
              {t('nav.privacy')}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
