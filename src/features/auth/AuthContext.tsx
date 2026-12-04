import React, { createContext, useContext, useEffect, useState } from 'react'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { getDb, persistDb } from '@/lib/store'
import { normalizeIndianPhone } from '@/lib/formatters'
import { setAppLanguage } from '@/lib/i18n'
import type { UserProfile } from '@/types/domain'

const DEMO_SESSION_KEY = 'pmc_demo_session_user_id'

interface PendingOtp {
  phone: string
  needsPin: boolean
  mustSetPin?: boolean
  channel?: string
  demoUserId?: string
  demoOtp?: string
  expiresAt: number
}

interface RequestOtpResult {
  ok: boolean
  error?: string
  needsPin?: boolean
  mustSetPin?: boolean
  channel?: string
  demoOtp?: string
}

interface VerifyOtpResult {
  ok: boolean
  error?: string
  user?: UserProfile
}

interface AuthContextValue {
  user: UserProfile | null
  loading: boolean
  pendingOtp: PendingOtp | null
  requestOtp: (rawPhone: string) => Promise<RequestOtpResult>
  verifyOtpAndLogin: (otp: string, pin?: string) => Promise<VerifyOtpResult>
  quickDemoLogin: (userId: string) => UserProfile | null
  updateUserLanguage: (lang: 'ml' | 'en') => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function loadSupabaseProfile(userId: string): Promise<UserProfile | null> {
  if (!supabase) return null
  const { data: prof, error } = await supabase
    .from('profiles')
    .select('id, phone, display_name, role, household_id, is_active, language, last_login_at')
    .eq('id', userId)
    .eq('is_active', true)
    .is('deleted_at', null)
    .single()

  if (error || !prof) return null

  const { data: areaRows } = await supabase
    .from('profile_areas')
    .select('area_id')
    .eq('profile_id', userId)

  return {
    id: prof.id,
    phone: prof.phone,
    display_name: prof.display_name,
    role: prof.role,
    household_id: prof.household_id,
    area_ids: (areaRows ?? []).map((r: { area_id: string }) => r.area_id),
    is_active: prof.is_active,
    pin: null, // PIN hashes never leave the server
    language: prof.language === 'en' ? 'en' : 'ml',
    last_login_at: prof.last_login_at,
  }
}

async function functionErrorMessage(error: unknown): Promise<string | undefined> {
  const ctx = (error as { context?: Response } | null)?.context
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = await ctx.clone().json()
      if (body?.error) return String(body.error)
    } catch {
      /* ignore */
    }
  }
  return undefined
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => {
    if (isSupabaseConfigured || typeof window === 'undefined') return null
    const id = localStorage.getItem(DEMO_SESSION_KEY)
    if (!id) return null
    const db = getDb()
    return db.users.find((u) => u.id === id && u.is_active) ?? null
  })
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)
  const [pendingOtp, setPendingOtp] = useState<PendingOtp | null>(null)

  // Hydrate real Supabase Auth session and listen to auth state changes
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false)
      return
    }

    let active = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      if (data.session?.user?.id) {
        const prof = await loadSupabaseProfile(data.session.user.id)
        if (active) setUser(prof)
      } else {
        setUser(null)
      }
      if (active) setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!active) return
      if (session?.user?.id) {
        const prof = await loadSupabaseProfile(session.user.id)
        if (active) setUser(prof)
      } else {
        setUser(null)
      }
      if (active) setLoading(false)
    })

    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (user?.language) {
      setAppLanguage(user.language)
    }
  }, [user?.id, user?.language])

  const requestOtp = async (rawPhone: string): Promise<RequestOtpResult> => {
    const phone = normalizeIndianPhone(rawPhone)

    // Real Supabase mode: invoke wa-otp Edge Function
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.functions.invoke('wa-otp', {
        body: { action: 'send', phone },
      })
      if (error || !data?.ok) {
        return {
          ok: false,
          error: data?.error ?? (await functionErrorMessage(error)) ?? error?.message ?? 'Could not send OTP. Please check your registered phone number.',
        }
      }
      setPendingOtp({
        phone,
        needsPin: Boolean(data.needsPin),
        mustSetPin: Boolean(data.mustSetPin),
        channel: data.channel,
        expiresAt: Date.now() + 5 * 60 * 1000,
      })
      return {
        ok: true,
        needsPin: Boolean(data.needsPin),
        mustSetPin: Boolean(data.mustSetPin),
        channel: data.channel,
      }
    }

    // Demo Mode fallback (only when VITE_SUPABASE_URL is missing)
    const db = getDb()
    const found = db.users.find((u) => normalizeIndianPhone(u.phone) === phone && u.is_active)
    if (!found) {
      return {
        ok: false,
        error: 'Phone number is not registered. Contact the Mahallu Office or use a Demo Account below.',
      }
    }
    const demoOtp = '123456'
    setPendingOtp({
      phone,
      needsPin: Boolean(found.pin),
      demoUserId: found.id,
      demoOtp,
      expiresAt: Date.now() + 5 * 60 * 1000,
    })
    return { ok: true, demoOtp, needsPin: Boolean(found.pin), channel: 'demo' }
  }

  const verifyOtpAndLogin = async (otp: string, pin?: string): Promise<VerifyOtpResult> => {
    if (!pendingOtp) {
      return { ok: false, error: 'OTP session expired. Please request a new OTP.' }
    }
    if (Date.now() > pendingOtp.expiresAt) {
      return { ok: false, error: 'OTP expired. Please request a new OTP.' }
    }

    // Real Supabase mode: verify OTP & PIN server-side, then exchange token_hash for real JWT session
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.functions.invoke('wa-otp', {
        body: {
          action: 'verify',
          phone: pendingOtp.phone,
          otp: otp.trim(),
          pin: pin?.trim() || undefined,
        },
      })
      if (error || !data?.ok || !data?.token_hash) {
        return {
          ok: false,
          error: data?.error ?? (await functionErrorMessage(error)) ?? error?.message ?? 'OTP or PIN verification failed.',
        }
      }

      const { data: sessionData, error: verifyErr } = await supabase.auth.verifyOtp({
        token_hash: data.token_hash,
        type: 'magiclink',
      })
      if (verifyErr || !sessionData.user) {
        return {
          ok: false,
          error: verifyErr?.message ?? 'Failed to establish authenticated session.',
        }
      }

      const prof = await loadSupabaseProfile(sessionData.user.id)
      if (!prof) {
        return { ok: false, error: 'Active Mahallu profile not found.' }
      }
      setUser(prof)
      setPendingOtp(null)
      return { ok: true, user: prof }
    }

    // Demo Mode fallback
    if (otp.trim() !== pendingOtp.demoOtp) {
      return { ok: false, error: 'Invalid OTP. For demo mode, enter 123456.' }
    }
    const db = getDb()
    const idx = db.users.findIndex((u) => u.id === pendingOtp.demoUserId)
    if (idx === -1) return { ok: false, error: 'Account unavailable.' }
    const target = db.users[idx]
    if (target.pin && pin?.trim() !== target.pin) {
      return { ok: false, error: 'Invalid 4-digit Admin PIN. For demo mode, enter 1234.' }
    }
    target.last_login_at = new Date().toISOString()
    persistDb(db)
    setUser({ ...target })
    localStorage.setItem(DEMO_SESSION_KEY, target.id)
    setPendingOtp(null)
    return { ok: true, user: target }
  }

  const quickDemoLogin = (userId: string) => {
    if (isSupabaseConfigured) return null // Strictly disabled when connected to Supabase
    const db = getDb()
    const found = db.users.find((u) => u.id === userId && u.is_active)
    if (!found) return null
    found.last_login_at = new Date().toISOString()
    persistDb(db)
    setUser({ ...found })
    localStorage.setItem(DEMO_SESSION_KEY, found.id)
    return found
  }

  const updateUserLanguage = async (lang: 'ml' | 'en') => {
    setAppLanguage(lang)
    if (!user) return
    if (isSupabaseConfigured && supabase) {
      await supabase.from('profiles').update({ language: lang }).eq('id', user.id)
      setUser({ ...user, language: lang })
      return
    }
    const db = getDb()
    const idx = db.users.findIndex((u) => u.id === user.id)
    if (idx !== -1) {
      db.users[idx].language = lang
      persistDb(db)
      setUser({ ...db.users[idx] })
    }
  }

  const logout = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut()
    } else {
      localStorage.removeItem(DEMO_SESSION_KEY)
    }
    setUser(null)
    setPendingOtp(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        pendingOtp,
        requestOtp,
        verifyOtpAndLogin,
        quickDemoLogin,
        updateUserLanguage,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
