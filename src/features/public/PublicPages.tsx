import React from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Clock,
  MapPin,
  Phone,
  Building2,
  Calendar,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Shield,
  MessageCircle,
  Copy,
} from 'lucide-react'
import { toast } from 'sonner'
import { useMahalluDb, useVerifyToken } from '@/lib/queries'
import { formatDate, formatDateTime, formatINR, formatPhoneDisplay } from '@/lib/formatters'
import { Badge, Button, Card, CardContent, CardHeader } from '@/components/ui/primitives'

export const PublicHomePage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const { data: db } = useMahalluDb()
  const lang = i18n.language === 'en' ? 'en' : 'ml'

  if (!db) return null
  const s = db.settings
  const publicPosts = db.posts
    .filter((p) => p.visibility === 'public')
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publish_at.localeCompare(a.publish_at))
    .slice(0, 3)

  const publicPeople = db.people
    .filter((p) => p.is_current && (p.category === 'committee' || p.category === 'staff'))
    .slice(0, 6)

  const prayers = [
    { key: 'Fajr / സുബ്ഹി', time: s.prayer_times.fajr },
    { key: 'Dhuhr / ളുഹ്ർ', time: s.prayer_times.dhuhr },
    { key: 'Asr / അസർ', time: s.prayer_times.asr },
    { key: 'Maghrib / മഗ്‌രിബ്', time: s.prayer_times.maghrib },
    { key: 'Isha / ഇഷാഅ്', time: s.prayer_times.isha },
    { key: `${t('public.jumuah')} / ജുമുഅ`, time: s.jumuah_time, highlight: true },
  ]

  return (
    <div className="space-y-10 pb-6">
      {/* Hero */}
      <section className="bg-gradient-to-br from-[#073B33] via-[#0B5544] to-[#0E8A62] text-white">
        <div className="max-w-6xl mx-auto px-4 py-12 sm:py-16 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <Badge className="bg-white/15 text-[#FBF8F1] border-white/25">
              {s.registration_no}
            </Badge>
            <h1 className="text-3xl sm:text-4xl font-bold leading-tight">
              {lang === 'ml' ? s.mosque_name_ml : s.mosque_name_en}
            </h1>
            <p className="text-base sm:text-lg text-[#D5EBE2] max-w-2xl">
              {lang === 'ml' ? s.name_ml : s.name_en} — {lang === 'ml' ? s.address_ml : s.address_en}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/login">
                <Button variant="gold" size="lg">
                  {t('public.memberPortalCta')}
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/about">
                <Button
                  variant="outline"
                  size="lg"
                  className="bg-white/10 text-white border-white/30 hover:bg-white/20"
                >
                  {t('public.donateBank')}
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="bg-white/10 border-white/20 text-white backdrop-blur">
              <CardHeader className="border-white/15">
                <div className="flex items-center gap-2 font-semibold">
                  <Clock className="w-5 h-5 text-[#E9A93A]" />
                  <span>{t('public.prayerTimes')}</span>
                </div>
                <span className="text-xs text-[#D5EBE2]">Asia/Kolkata</span>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-2.5 p-4">
                {prayers.map((p) => (
                  <div
                    key={p.key}
                    className={`rounded-xl px-3.5 py-2.5 ${
                      p.highlight ? 'bg-[#E9A93A] text-[#073B33]' : 'bg-white/10 text-white'
                    }`}
                  >
                    <div className={`text-xs ${p.highlight ? 'text-[#073B33]/80 font-semibold' : 'text-[#CFE6DC]'}`}>
                      {p.key}
                    </div>
                    <div className="text-base font-bold mt-0.5">{p.time}</div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Latest Public News */}
      <section className="max-w-6xl mx-auto px-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-[#073B33]">{t('public.latestNews')}</h2>
          <Link to="/news" className="text-sm font-semibold text-[#0E8A62] hover:underline inline-flex items-center gap-1">
            {t('common.viewAll')} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {publicPosts.map((post) => (
            <Link key={post.id} to={`/news/${post.id}`} className="group block">
              <Card className="h-full hover:border-[#0E8A62] transition-colors">
                <CardContent className="p-5 flex flex-col h-full justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={post.pinned ? 'gold' : 'green'}>{post.type}</Badge>
                      <span className="text-xs text-[#6B7E77]">{formatDate(post.publish_at)}</span>
                    </div>
                    <h3 className="text-lg font-bold text-[#073B33] group-hover:text-[#0E8A62] transition-colors">
                      {lang === 'ml' ? post.title_ml : post.title_en}
                    </h3>
                    <p className="text-sm text-[#4A5E57] line-clamp-3">
                      {lang === 'ml' ? post.body_ml : post.body_en}
                    </p>
                  </div>
                  {post.event_at && (
                    <div className="pt-2 border-t border-[#F0EAE0] flex items-center gap-1.5 text-xs text-[#0E8A62] font-medium">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{formatDateTime(post.event_at)}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Committee & Mosque Staff (Public Contacts Only) */}
      <section className="max-w-6xl mx-auto px-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-[#073B33]">{t('public.committeeTitle')}</h2>
          <Link to="/committee" className="text-sm font-semibold text-[#0E8A62] hover:underline inline-flex items-center gap-1">
            {t('common.viewAll')} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {publicPeople.map((person) => {
            const publicPhone = person.phone_visibility === 'public' ? person.phone : null
            return (
              <Card key={person.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#073B33]">
                        {lang === 'ml' ? person.name_ml : person.name}
                      </div>
                      <div className="text-sm text-[#0E8A62] font-medium">
                        {lang === 'ml' ? person.role_title_ml : person.role_title}
                      </div>
                    </div>
                    <Badge tone={person.category === 'committee' ? 'green' : 'sky'}>
                      {person.category}
                    </Badge>
                  </div>
                  {publicPhone ? (
                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href={`tel:${publicPhone}`}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#073B33] bg-[#FBF8F1] hover:bg-[#0E8A62]/10 px-3 py-2 rounded-xl border border-[#E7E0D3]"
                      >
                        <Phone className="w-4 h-4 text-[#0E8A62]" />
                        {formatPhoneDisplay(publicPhone)}
                      </a>
                    </div>
                  ) : (
                    <p className="text-xs text-[#7A8C85]">
                      Contact visible to logged-in Mahallu members
                    </p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export const PublicNewsListPage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const { data: db } = useMahalluDb()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const posts = (db?.posts ?? [])
    .filter((p) => p.visibility === 'public')
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publish_at.localeCompare(a.publish_at))

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-5">
      <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.news')}</h1>
      <div className="space-y-4">
        {posts.map((post) => (
          <Link key={post.id} to={`/news/${post.id}`} className="block group">
            <Card className="hover:border-[#0E8A62] transition-colors">
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center gap-2">
                  <Badge tone={post.pinned ? 'gold' : 'green'}>{post.type}</Badge>
                  <span className="text-xs text-[#6B7E77]">{formatDate(post.publish_at)}</span>
                  {post.location && (
                    <span className="text-xs text-[#5A6D66] inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {post.location}
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-bold text-[#073B33] group-hover:text-[#0E8A62]">
                  {lang === 'ml' ? post.title_ml : post.title_en}
                </h2>
                <p className="text-sm text-[#4A5E57]">
                  {lang === 'ml' ? post.body_ml : post.body_en}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}

export const PublicNewsDetailPage: React.FC = () => {
  const { id } = useParams()
  const { i18n, t } = useTranslation()
  const { data: db } = useMahalluDb()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const post = db?.posts.find((p) => p.id === id && p.visibility === 'public')

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-[#5A6D66]">{t('common.noResults')}</p>
        <Link to="/news"><Button variant="outline">{t('common.back')}</Button></Link>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
      <Link to="/news" className="text-sm text-[#0E8A62] font-medium hover:underline">
        ← {t('nav.news')}
      </Link>
      <Card>
        <CardContent className="p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={post.pinned ? 'gold' : 'green'}>{post.type}</Badge>
            <span className="text-xs text-[#6B7E77]">{formatDate(post.publish_at)}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#073B33]">
            {lang === 'ml' ? post.title_ml : post.title_en}
          </h1>
          <div className="text-base text-[#233831] leading-relaxed whitespace-pre-line">
            {lang === 'ml' ? post.body_ml : post.body_en}
          </div>
          {(post.event_at || post.location) && (
            <div className="bg-[#FBF8F1] rounded-xl p-4 border border-[#E7E0D3] flex flex-wrap gap-4 text-sm">
              {post.event_at && (
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#0E8A62]" />
                  <span>{formatDateTime(post.event_at)}</span>
                </div>
              )}
              {post.location && (
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#0E8A62]" />
                  <span>{post.location}</span>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export const PublicCommitteePage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const { data: db } = useMahalluDb()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const currentCommittee = db?.committees.find((c) => c.is_current)
  const people = (db?.people ?? []).filter((p) => p.is_current).sort((a, b) => a.sort_order - b.sort_order)

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div>
        <Badge tone="green">{currentCommittee ? (lang === 'ml' ? currentCommittee.name_ml : currentCommittee.name) : ''}</Badge>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#073B33] mt-2">{t('public.committeeTitle')}</h1>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {people.map((person) => {
          const publicPhone = person.phone_visibility === 'public' ? person.phone : null
          return (
            <Card key={person.id}>
              <CardContent className="p-5 space-y-3">
                <div>
                  <Badge tone={person.category === 'committee' ? 'green' : person.category === 'service' ? 'coral' : 'sky'}>
                    {person.category}
                  </Badge>
                  <h2 className="text-lg font-bold text-[#073B33] mt-2">
                    {lang === 'ml' ? person.name_ml : person.name}
                  </h2>
                  <p className="text-sm text-[#0E8A62] font-medium">
                    {lang === 'ml' ? person.role_title_ml : person.role_title}
                  </p>
                </div>
                {publicPhone ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <a
                      href={`tel:${publicPhone}`}
                      className="inline-flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-xl bg-[#0E8A62] text-white"
                    >
                      <Phone className="w-4 h-4" />
                      {formatPhoneDisplay(publicPhone)}
                    </a>
                    {person.whatsapp && (
                      <a
                        href={`https://wa.me/${person.whatsapp.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-xl border border-[#0E8A62] text-[#0E8A62]"
                      >
                        <MessageCircle className="w-4 h-4" />
                        WhatsApp
                      </a>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#6B7E77]">Sign in as a Mahallu member to view member-level contacts.</p>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

export const PublicAboutPage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const { data: db } = useMahalluDb()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  if (!db) return null
  const s = db.settings

  const copyUpi = () => {
    navigator.clipboard?.writeText(s.upi_id)
    toast.success('UPI ID copied')
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <Card>
        <CardContent className="p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2 text-[#0E8A62] font-semibold text-sm">
            <Building2 className="w-4 h-4" />
            <span>{s.registration_no}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#073B33]">
            {lang === 'ml' ? s.name_ml : s.name_en}
          </h1>
          <p className="text-base text-[#233831] leading-relaxed">
            {lang === 'ml' ? s.about_ml : s.about_en}
          </p>
          <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-[#F0EAE0] text-sm">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-5 h-5 text-[#0E8A62] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#073B33]">Address</div>
                <div className="text-[#4A5E57]">{lang === 'ml' ? s.address_ml : s.address_en}</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Phone className="w-5 h-5 text-[#0E8A62] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#073B33]">Office Contact</div>
                <div className="text-[#4A5E57]">{formatPhoneDisplay(s.phone)}</div>
                <div className="text-[#6B7E77]">{s.email}</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-lg font-bold text-[#073B33]">{t('public.donateBank')}</h2>
          <Badge tone="gold">Verified Account</Badge>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-6">
          <div className="space-y-2 text-sm">
            <div><span className="text-[#6B7E77]">Account Name:</span> <strong>{s.name_en}</strong></div>
            <div><span className="text-[#6B7E77]">Bank:</span> <strong>{s.bank_name} ({s.bank_branch})</strong></div>
            <div><span className="text-[#6B7E77]">Account No:</span> <strong className="font-mono">{s.bank_account_no}</strong></div>
            <div><span className="text-[#6B7E77]">IFSC:</span> <strong className="font-mono">{s.bank_ifsc}</strong></div>
          </div>
          <div className="bg-[#FBF8F1] rounded-xl p-4 border border-[#E7E0D3] flex flex-col justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase text-[#5A6D66]">Official UPI ID</div>
              <div className="font-mono font-bold text-[#073B33] text-base mt-1">{s.upi_id}</div>
            </div>
            <Button variant="outline" size="sm" onClick={copyUpi}>
              <Copy className="w-4 h-4" /> Copy UPI ID
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export const VerifyTokenPage: React.FC = () => {
  const { token = '' } = useParams()
  const { t } = useTranslation()
  const { data: result, isLoading } = useVerifyToken(token)

  if (isLoading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 text-center text-sm text-[#5A6D66]">
        {t('common.loading')}
      </div>
    )
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <Card>
        <CardContent className="p-8 text-center space-y-4">
          {result?.valid ? (
            <>
              <div className="w-16 h-16 rounded-2xl bg-[#0E8A62]/15 text-[#0E8A62] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <Badge tone="green">Verified Official Record</Badge>
              <h1 className="text-2xl font-bold text-[#073B33]">{t('public.verifyTitle')}</h1>
              <div className="bg-[#FBF8F1] rounded-xl p-4 border border-[#E7E0D3] text-left space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-[#6B7E77]">Type:</span> <strong className="capitalize">{result.kind}</strong></div>
                <div className="flex justify-between"><span className="text-[#6B7E77]">Number:</span> <strong className="font-mono">{result.number}</strong></div>
                <div className="flex justify-between"><span className="text-[#6B7E77]">Name:</span> <strong>{result.name}</strong></div>
                {result.amount != null && (
                  <div className="flex justify-between"><span className="text-[#6B7E77]">Amount:</span> <strong>{formatINR(result.amount)}</strong></div>
                )}
                <div className="flex justify-between"><span className="text-[#6B7E77]">Date:</span> <strong>{formatDate(result.date)}</strong></div>
              </div>
            </>
          ) : (
            <>
              <div className="w-16 h-16 rounded-2xl bg-[#EF6B4F]/15 text-[#EF6B4F] flex items-center justify-center mx-auto">
                <XCircle className="w-9 h-9" />
              </div>
              <h1 className="text-2xl font-bold text-[#073B33]">Invalid or Unknown Token</h1>
              <p className="text-sm text-[#5A6D66]">
                We could not verify token <code className="font-mono">{token}</code>. Please confirm the QR code or contact the Mahallu Office.
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export const PrivacyPage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const { data: db } = useMahalluDb()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  if (!db) return null

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <Card>
        <CardContent className="p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-[#0E8A62]">
            <Shield className="w-5 h-5" />
            <span className="text-sm font-semibold">Data Protection & Privacy</span>
          </div>
          <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.privacy')}</h1>
          <div className="space-y-4 text-base text-[#233831]">
            <p>{lang === 'ml' ? db.settings.privacy_text_ml : db.settings.privacy_text_en}</p>
            <div className="p-4 rounded-xl bg-[#FBF8F1] border border-[#E7E0D3] text-sm">
              <div className="font-semibold text-[#073B33] mb-1">Consent Notice</div>
              <p>{lang === 'ml' ? db.settings.consent_text_ml : db.settings.consent_text_en}</p>
            </div>
            <p className="text-sm text-[#5A6D66]">
              {lang === 'ml' ? db.settings.privacy_text_en : db.settings.privacy_text_ml}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
