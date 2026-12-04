import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Phone, KeyRound, ShieldCheck, ArrowRight, UserCheck, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from './AuthContext'
import { isAdminRole, ROLE_LABELS } from '@/lib/permissions'
import { isSupabaseConfigured } from '@/lib/supabase'
import { getDb } from '@/lib/store'
import { Button, Card, CardContent, Input, Label, Badge } from '@/components/ui/primitives'

export const LoginPage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const { requestOtp, quickDemoLogin } = useAuth()
  const navigate = useNavigate()
  const [phone, setPhone] = useState('+91')
  const [submitting, setSubmitting] = useState(false)
  const lang = i18n.language === 'en' ? 'en' : 'ml'

  const demoUsers = !isSupabaseConfigured ? getDb().users.filter((u) => u.is_active) : []

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const res = await requestOtp(phone)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      if (!isSupabaseConfigured && res.demoOtp) {
        toast.success(`Demo OTP sent! (Demo OTP: ${res.demoOtp})`)
      } else {
        toast.success(
          res.channel === 'sms_fallback'
            ? 'OTP sent via SMS to your mobile number.'
            : 'OTP sent via WhatsApp to your mobile number.'
        )
      }
      navigate('/login/verify')
    } finally {
      setSubmitting(false)
    }
  }

  const handleQuickLogin = (userId: string) => {
    const logged = quickDemoLogin(userId)
    if (logged) {
      toast.success(`Signed in as ${logged.display_name}`)
      navigate(isAdminRole(logged.role) ? '/admin' : '/my')
    }
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-10 space-y-6">
      <Card>
        <CardContent className="p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <img src="/icon.svg" alt="" className="w-14 h-14 mx-auto rounded-2xl shadow-sm" />
            <h1 className="text-2xl font-bold text-[#073B33]">{t('auth.loginTitle')}</h1>
            <p className="text-sm text-[#5A6D66]">{t('auth.loginSubtitle')}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="phone">{t('auth.phoneLabel')}</Label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#0E8A62] absolute left-3.5 top-3.5" />
                <Input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98470 20001"
                  className="pl-10"
                  required
                />
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>{t('auth.sendOtp')}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Demo accounts are NEVER rendered when Supabase is configured */}
      {!isSupabaseConfigured && (
        <Card>
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#073B33]">
              <UserCheck className="w-4 h-4 text-[#0E8A62]" />
              <span>{t('auth.quickDemoLogin')}</span>
            </div>
            <p className="text-xs text-[#5A6D66]">
              Demo Mode (no Supabase env configured) — Demo OTP:{' '}
              <code className="font-mono font-bold text-[#073B33]">123456</code> · Admin PIN:{' '}
              <code className="font-mono font-bold text-[#073B33]">1234</code>
            </p>
            <div className="grid gap-2">
              {demoUsers.slice(0, 6).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleQuickLogin(u.id)}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl border border-[#E7E0D3] hover:border-[#0E8A62] hover:bg-[#FBF8F1] transition-colors text-left"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#073B33] truncate">{u.display_name}</div>
                    <div className="text-xs text-[#60736C] font-mono">{u.phone}</div>
                  </div>
                  <Badge tone={u.role === 'household' ? 'violet' : u.role === 'coordinator' ? 'sky' : 'green'}>
                    {lang === 'ml' ? ROLE_LABELS[u.role].ml : ROLE_LABELS[u.role].en}
                  </Badge>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export const VerifyOtpPage: React.FC = () => {
  const { t } = useTranslation()
  const { pendingOtp, verifyOtpAndLogin } = useAuth()
  const navigate = useNavigate()
  const [otp, setOtp] = useState('')
  const [pin, setPin] = useState('')
  const [verifying, setVerifying] = useState(false)

  if (!pendingOtp) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-[#5A6D66]">No active OTP session.</p>
        <Button onClick={() => navigate('/login')}>{t('nav.login')}</Button>
      </div>
    )
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setVerifying(true)
    try {
      const res = await verifyOtpAndLogin(otp, pin)
      if (!res.ok || !res.user) {
        toast.error(res.error ?? 'Verification failed')
        return
      }
      toast.success(`Welcome, ${res.user.display_name}`)
      navigate(isAdminRole(res.user.role) ? '/admin' : '/my')
    } finally {
      setVerifying(false)
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <Card>
        <CardContent className="p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-1">
            <div className="w-12 h-12 rounded-2xl bg-[#0E8A62]/10 text-[#0E8A62] flex items-center justify-center mx-auto mb-2">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#073B33]">{t('auth.otpTitle')}</h1>
            <p className="text-sm text-[#5A6D66]">
              OTP sent to <span className="font-mono font-semibold">{pendingOtp.phone}</span>
            </p>
            {!isSupabaseConfigured && (
              <p className="text-xs text-[#0E8A62] bg-[#0E8A62]/10 rounded-lg py-1.5 px-3">
                Demo OTP: <strong>123456</strong> {pendingOtp.needsPin ? '· Admin PIN: 1234' : ''}
              </p>
            )}
          </div>

          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <Label htmlFor="otp">{t('auth.otpLabel')}</Label>
              <Input
                id="otp"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="••••••"
                className="text-center tracking-[0.35em] font-mono text-lg"
                required
              />
            </div>

            {pendingOtp.needsPin && (
              <div>
                <Label htmlFor="pin" className="flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[#E9A93A]" />
                  {pendingOtp.mustSetPin ? 'Set New 4-Digit Admin PIN' : t('auth.pinLabel')}
                </Label>
                <Input
                  id="pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="••••"
                  className="text-center tracking-[0.4em] font-mono text-lg"
                  required
                />
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={verifying}>
              {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {t('auth.verifyLogin')}
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => navigate('/login')}>
              {t('common.back')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
