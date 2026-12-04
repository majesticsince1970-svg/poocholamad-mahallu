import { usePayment } from '@/lib/finance'
import { ReceiptView } from '@/features/finance/PaymentPages'
import React, { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Users,
  Wallet,
  PlusCircle,
  Phone,
  MessageCircle,
  Globe,
  LogOut,
  FileCheck2,
  CheckCircle2,
  Clock,
  ArrowRight,
  Edit3,
  Receipt,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthContext'
import { useMahalluDb, useInvalidateMahallu, useDirectoryPeople } from '@/lib/queries'
import { getHouseholdStats } from '@/lib/store'
import { apiSubmitChangeRequest } from '@/lib/api'
import { calculateAge, formatDate, formatINR, formatMonthPeriod, formatPhoneDisplay } from '@/lib/formatters'
import { NoPermissionPage } from '@/features/common/StatusPages'
import { Badge, Button, Card, CardContent, CardHeader, Input, Label, Select, Textarea } from '@/components/ui/primitives'

function useMyHousehold() {
  const { user } = useAuth()
  const { data: db } = useMahalluDb()
  const household = db?.households.find((h) => h.id === user?.household_id) ?? null
  const area = db?.areas.find((a) => a.id === household?.area_id) ?? null
  const members = (db?.members ?? []).filter((m) => m.household_id === household?.id && !m.deleted_at)
  const stats = db && household ? getHouseholdStats(db, household.id) : null
  return { user, db, household, area, members, stats }
}

export const MyHomePage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const { db, household, area, members, stats } = useMyHousehold()

  if (!db || !household || !stats) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <p className="text-[#5A6D66]">No household linked to this account yet.</p>
        </CardContent>
      </Card>
    )
  }

  const latestNews = db.posts
    .filter(
      (p) =>
        p.visibility !== 'private' &&
        (p.audience === 'all' || (p.audience === 'areas' && p.audience_area_ids.includes(household.area_id)))
    )
    .slice(0, 3)

  return (
    <div className="space-y-5">
      {/* Greeting & Family Card */}
      <Card className="bg-gradient-to-br from-[#073B33] to-[#0E8A62] text-white border-0">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#E9A93A] font-semibold">
                {t('my.welcome')}
              </p>
              <h1 className="text-2xl font-bold mt-1">
                {lang === 'ml' && household.house_name_ml ? household.house_name_ml : household.house_name}
              </h1>
              <p className="text-sm text-[#D5EBE2]">
                {household.house_code} · {area ? (lang === 'ml' ? area.name_ml : area.name_en) : ''}
              </p>
            </div>
            <Link to="/my/family">
              <Button variant="gold" size="sm">
                <Users className="w-4 h-4" />
                {members.length} {t('common.membersCount')}
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <Link to="/my/dues" className="rounded-xl bg-white/12 hover:bg-white/20 p-3.5 transition-colors">
              <div className="text-xs text-[#CFE6DC]">{t('my.duesCard')}</div>
              <div className="text-xl font-bold mt-0.5">
                {stats.totalDue === 0 ? t('common.upToDate') : formatINR(stats.totalDue)}
              </div>
              <div className="text-xs text-[#E9A93A] mt-0.5">
                {stats.monthsBehind > 0 ? `${stats.monthsBehind} ${t('common.monthsBehind')}` : '✓ All cleared'}
              </div>
            </Link>
            <Link to="/my/requests" className="rounded-xl bg-white/12 hover:bg-white/20 p-3.5 transition-colors">
              <div className="text-xs text-[#CFE6DC]">{t('nav.requests')}</div>
              <div className="text-xl font-bold mt-0.5">
                {db.change_requests.filter((c) => c.household_id === household.id).length}
              </div>
              <div className="text-xs text-[#CFE6DC] mt-0.5">
                {db.change_requests.filter((c) => c.household_id === household.id && c.status === 'pending').length}{' '}
                {t('common.pending')}
              </div>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Link to="/my/family/request/new?mode=add_member">
          <Card className="hover:border-[#0E8A62] transition-colors h-full">
            <CardContent className="p-4 flex flex-col items-center text-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-[#0E8A62]/10 text-[#0E8A62] flex items-center justify-center">
                <PlusCircle className="w-5 h-5" />
              </div>
              <span className="text-sm font-semibold text-[#073B33]">{t('my.addMember')}</span>
            </CardContent>
          </Card>
        </Link>
        <Link to="/my/family/request/new?mode=edit_house">
          <Card className="hover:border-[#0E8A62] transition-colors h-full">
            <CardContent className="p-4 flex flex-col items-center text-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-[#E9A93A]/20 text-[#8A5A08] flex items-center justify-center">
                <Edit3 className="w-5 h-5" />
              </div>
              <span className="text-sm font-semibold text-[#073B33]">{t('my.requestChange')}</span>
            </CardContent>
          </Card>
        </Link>
        <Link to="/my/dues" className="col-span-2 sm:col-span-1">
          <Card className="hover:border-[#0E8A62] transition-colors h-full">
            <CardContent className="p-4 flex flex-col items-center text-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-[#2F80ED]/12 text-[#2F80ED] flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
              <span className="text-sm font-semibold text-[#073B33]">{t('nav.dues')}</span>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Latest Notices */}
      <Card>
        <CardHeader>
          <h2 className="font-bold text-[#073B33]">{t('public.latestNews')}</h2>
          <Link to="/my/news" className="text-sm font-medium text-[#0E8A62] hover:underline inline-flex items-center gap-1">
            {t('common.viewAll')} <ArrowRight className="w-4 h-4" />
          </Link>
        </CardHeader>
        <CardContent className="divide-y divide-[#F2ECE0] p-0">
          {latestNews.map((post) => (
            <Link
              key={post.id}
              to={`/my/news/${post.id}`}
              className="block px-5 py-4 hover:bg-[#FBF8F1] transition-colors"
            >
              <div className="flex items-center gap-2 mb-1">
                <Badge tone={post.pinned ? 'gold' : 'green'}>{post.type}</Badge>
                <span className="text-xs text-[#6B7E77]">{formatDate(post.publish_at)}</span>
              </div>
              <div className="font-semibold text-[#073B33]">
                {lang === 'ml' ? post.title_ml : post.title_en}
              </div>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

export const MyFamilyPage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const { household, area, members } = useMyHousehold()

  if (!household) return null

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.family')}</h1>
          <p className="text-sm text-[#5A6D66]">
            {household.house_code} · {household.house_name} ({household.house_name_ml})
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/my/family/request/new?mode=edit_house">
            <Button variant="outline" size="sm">
              <Edit3 className="w-4 h-4" /> {t('common.edit')}
            </Button>
          </Link>
          <Link to="/my/family/request/new?mode=add_member">
            <Button size="sm">
              <PlusCircle className="w-4 h-4" /> {t('my.addMember')}
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardContent className="p-5 grid sm:grid-cols-2 gap-4 text-sm">
          <div><span className="text-[#6B7E77]">{t('common.area')}:</span> <strong>{area ? (lang === 'ml' ? area.name_ml : area.name_en) : '—'}</strong></div>
          <div><span className="text-[#6B7E77]">{t('common.rationCard')}:</span> <strong>{household.ration_card_type}</strong></div>
          <div><span className="text-[#6B7E77]">{t('household.address')}:</span> <strong>{household.address_line}</strong></div>
          <div><span className="text-[#6B7E77]">{t('household.landmark')}:</span> <strong>{household.landmark}</strong></div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-[#073B33]">
          {t('common.membersCount')} ({members.length})
        </h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {members.map((m) => (
            <Link key={m.id} to={`/my/family/members/${m.id}`} className="block group">
              <Card className="hover:border-[#0E8A62] transition-colors">
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-[#073B33] group-hover:text-[#0E8A62] truncate">
                      {lang === 'ml' && m.full_name_ml ? m.full_name_ml : m.full_name}
                    </div>
                    <div className="text-xs text-[#5A6D66] mt-0.5 capitalize">
                      {m.relation_to_head} · {calculateAge(m.dob) ? `${calculateAge(m.dob)} yrs` : '—'} · {m.blood_group ?? '—'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {m.is_abroad && <Badge tone="sky">{m.abroad_country}</Badge>}
                    <ArrowRight className="w-4 h-4 text-[#9AA8A2]" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}

export const MyMemberDetailPage: React.FC = () => {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const { db, household, members } = useMyHousehold()

  // Security check: household users can ONLY view members in their own household
  const member = members.find((m) => m.id === id)
  if (!member) {
    return <NoPermissionPage />
  }

  const events = (db?.life_events ?? []).filter((e) => e.member_id === member.id)

  return (
    <div className="space-y-5">
      <Link to="/my/family" className="text-sm font-medium text-[#0E8A62] hover:underline">
        ← {t('nav.family')}
      </Link>

      <Card>
        <CardHeader>
          <div>
            <h1 className="text-xl font-bold text-[#073B33]">
              {lang === 'ml' && member.full_name_ml ? member.full_name_ml : member.full_name}
            </h1>
            <p className="text-sm text-[#5A6D66] capitalize">
              {member.relation_to_head} · {household?.house_code}
            </p>
          </div>
          <Link to={`/my/family/request/new?mode=edit_member&memberId=${member.id}`}>
            <Button size="sm" variant="outline">
              <Edit3 className="w-4 h-4" /> Request Edit
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-4 text-sm">
          <div><span className="text-[#6B7E77]">DOB:</span> <strong>{formatDate(member.dob)} ({calculateAge(member.dob) ?? '—'} yrs)</strong></div>
          <div><span className="text-[#6B7E77]">Blood Group:</span> <strong>{member.blood_group ?? '—'}</strong></div>
          <div><span className="text-[#6B7E77]">Phone:</span> <strong>{formatPhoneDisplay(member.phone)}</strong></div>
          <div><span className="text-[#6B7E77]">Education:</span> <strong>{member.education ?? '—'}</strong></div>
          <div><span className="text-[#6B7E77]">Occupation:</span> <strong>{member.occupation ?? '—'}</strong></div>
          <div><span className="text-[#6B7E77]">Abroad:</span> <strong>{member.is_abroad ? member.abroad_country : 'No'}</strong></div>
        </CardContent>
      </Card>

      {events.length > 0 && (
        <Card>
          <CardHeader><h2 className="font-bold text-[#073B33]">Life Events</h2></CardHeader>
          <CardContent className="space-y-2">
            {events.map((ev) => (
              <div key={ev.id} className="flex items-center justify-between text-sm p-3 rounded-xl bg-[#FBF8F1]">
                <span className="capitalize font-medium text-[#073B33]">{ev.type} — {ev.details.note}</span>
                <span className="text-xs text-[#6B7E77]">{formatDate(ev.event_date)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export const MyChangeRequestNewPage: React.FC = () => {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const invalidate = useInvalidateMahallu()
  const { user, household, members } = useMyHousehold()

  const initialMode = params.get('mode') || 'edit_house'
  const memberId = params.get('memberId') || ''
  const targetMember = members.find((m) => m.id === memberId) ?? members[0]

  const [mode, setMode] = useState<'edit_house' | 'add_member' | 'edit_member'>(
    initialMode === 'add_member' || initialMode === 'edit_member' ? initialMode : 'edit_house'
  )

  // House edit fields
  const [address, setAddress] = useState(household?.address_line ?? '')
  const [landmark, setLandmark] = useState(household?.landmark ?? '')
  const [ration, setRation] = useState(household?.ration_card_type ?? 'APL')

  // Member fields
  const [fullName, setFullName] = useState(mode === 'edit_member' ? targetMember?.full_name ?? '' : '')
  const [fullNameMl, setFullNameMl] = useState(mode === 'edit_member' ? targetMember?.full_name_ml ?? '' : '')
  const [relation, setRelation] = useState(mode === 'edit_member' ? targetMember?.relation_to_head ?? 'son' : 'son')
  const [gender, setGender] = useState<'male' | 'female'>('male')
  const [dob, setDob] = useState('')
  const [phone, setPhone] = useState(mode === 'edit_member' ? targetMember?.phone ?? '' : '')
  const [occupation, setOccupation] = useState(mode === 'edit_member' ? targetMember?.occupation ?? '' : '')
  const [bloodGroup, setBloodGroup] = useState(mode === 'edit_member' ? targetMember?.blood_group ?? 'O+' : 'O+')
  const [isAbroad, setIsAbroad] = useState(mode === 'edit_member' ? Boolean(targetMember?.is_abroad) : false)
  const [abroadCountry, setAbroadCountry] = useState(mode === 'edit_member' ? targetMember?.abroad_country ?? '' : '')

  if (!user || !household) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (mode === 'edit_house') {
        await apiSubmitChangeRequest(user, {
          household_id: household.id,
          entity: 'household',
          entity_id: household.id,
          action: 'update',
          old_data: {
            address_line: household.address_line,
            landmark: household.landmark,
            ration_card_type: household.ration_card_type,
          },
          new_data: {
            address_line: address,
            landmark,
            ration_card_type: ration,
          },
        })
      } else if (mode === 'add_member') {
        await apiSubmitChangeRequest(user, {
          household_id: household.id,
          entity: 'member',
          entity_id: null,
          action: 'create',
          old_data: {},
          new_data: {
            full_name: fullName,
            full_name_ml: fullNameMl,
            relation_to_head: relation,
            gender,
            dob: dob || null,
            phone: phone || null,
            occupation: occupation || null,
            blood_group: bloodGroup || null,
            is_abroad: isAbroad,
            abroad_country: isAbroad ? abroadCountry : null,
          },
        })
      } else if (targetMember) {
        await apiSubmitChangeRequest(user, {
          household_id: household.id,
          entity: 'member',
          entity_id: targetMember.id,
          action: 'update',
          old_data: {
            full_name: targetMember.full_name,
            phone: targetMember.phone,
            occupation: targetMember.occupation,
            blood_group: targetMember.blood_group,
            is_abroad: targetMember.is_abroad,
            abroad_country: targetMember.abroad_country,
          },
          new_data: {
            full_name: fullName || targetMember.full_name,
            phone: phone || null,
            occupation: occupation || null,
            blood_group: bloodGroup || null,
            is_abroad: isAbroad,
            abroad_country: isAbroad ? abroadCountry : null,
          },
        })
      }

      invalidate()
      toast.success('Change request submitted for committee approval!')
      navigate('/my/requests')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not submit request')
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-[#073B33]">Request Family / Census Update</h1>

      <div className="flex flex-wrap gap-2">
        {(['edit_house', 'add_member', 'edit_member'] as const).map((m) => (
          <Button
            key={m}
            size="sm"
            variant={mode === m ? 'primary' : 'outline'}
            onClick={() => setMode(m)}
          >
            {m === 'edit_house' ? 'Edit House Details' : m === 'add_member' ? 'Add Family Member' : 'Update Member'}
          </Button>
        ))}
      </div>

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'edit_house' ? (
              <>
                <div>
                  <Label>Address Line</Label>
                  <Textarea value={address} onChange={(e) => setAddress(e.target.value)} required />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Landmark</Label>
                    <Input value={landmark} onChange={(e) => setLandmark(e.target.value)} />
                  </div>
                  <div>
                    <Label>Ration Card Type</Label>
                    <Select value={ration} onChange={(e) => setRation(e.target.value as typeof ration)}>
                      <option value="APL">APL</option>
                      <option value="BPL">BPL</option>
                      <option value="AAY">AAY</option>
                      <option value="none">None</option>
                    </Select>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Full Name (English)</Label>
                    <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                  </div>
                  <div>
                    <Label>Full Name (Malayalam)</Label>
                    <Input value={fullNameMl} onChange={(e) => setFullNameMl(e.target.value)} />
                  </div>
                </div>
                {mode === 'add_member' && (
                  <div className="grid sm:grid-cols-3 gap-4">
                    <div>
                      <Label>Relation to Head</Label>
                      <Select value={relation} onChange={(e) => setRelation(e.target.value)}>
                        <option value="son">Son</option>
                        <option value="daughter">Daughter</option>
                        <option value="spouse">Spouse</option>
                        <option value="parent">Parent</option>
                        <option value="grandchild">Grandchild</option>
                      </Select>
                    </div>
                    <div>
                      <Label>Gender</Label>
                      <Select value={gender} onChange={(e) => setGender(e.target.value as 'male' | 'female')}>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                      </Select>
                    </div>
                    <div>
                      <Label>Date of Birth</Label>
                      <Input type="date" max={new Date().toISOString().slice(0, 10)} value={dob} onChange={(e) => setDob(e.target.value)} />
                    </div>
                  </div>
                )}
                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <Label>Phone</Label>
                    <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+9198470..." />
                  </div>
                  <div>
                    <Label>Occupation</Label>
                    <Input value={occupation} onChange={(e) => setOccupation(e.target.value)} />
                  </div>
                  <div>
                    <Label>Blood Group</Label>
                    <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                      {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={isAbroad} onChange={(e) => setIsAbroad(e.target.checked)} className="w-4 h-4 accent-[#0E8A62]" />
                    Working / Living Abroad (NRI)
                  </label>
                  {isAbroad && (
                    <Input
                      className="max-w-xs"
                      placeholder="Country (e.g. UAE)"
                      value={abroadCountry}
                      onChange={(e) => setAbroadCountry(e.target.value)}
                    />
                  )}
                </div>
              </>
            )}

            <div className="flex gap-3 pt-2">
              <Button type="submit">Submit for Approval</Button>
              <Button type="button" variant="outline" onClick={() => navigate(-1)}>Cancel</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

export const MyRequestsPage: React.FC = () => {
  const { db, household } = useMyHousehold()
  const requests = (db?.change_requests ?? []).filter((r) => r.household_id === household?.id)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#073B33]">My Change Requests</h1>
        <Link to="/my/family/request/new">
          <Button size="sm"><PlusCircle className="w-4 h-4" /> New Request</Button>
        </Link>
      </div>

      <div className="space-y-3">
        {requests.map((r) => (
          <Card key={r.id}>
            <CardContent className="p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-[#073B33] capitalize">
                  {r.action} {r.entity}
                </div>
                <Badge tone={r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'coral' : 'gold'}>
                  {r.status}
                </Badge>
              </div>
              <div className="text-xs text-[#6B7E77]">Submitted {formatDate(r.created_at)}</div>
              <pre className="text-xs bg-[#FBF8F1] p-3 rounded-xl overflow-x-auto border border-[#EFE9DD]">
                {JSON.stringify(r.new_data, null, 2)}
              </pre>
              {r.review_note && (
                <div className="text-xs text-[#0A6A4B] font-medium">Committee note: {r.review_note}</div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export const MyDuesPage: React.FC = () => {
  const { db, household, stats } = useMyHousehold()
  if (!db || !household || !stats) return null

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#073B33]">Subscription Dues (Varisankhya)</h1>
          <p className="text-sm text-[#5A6D66]">{household.house_code} · FY 2026–27</p>
        </div>
        <Badge tone={stats.totalDue === 0 ? 'green' : 'coral'} className="text-sm px-3 py-1">
          {stats.totalDue === 0 ? 'All Paid' : `Pending: ${formatINR(stats.totalDue)}`}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-bold text-[#073B33]">Monthly Status</h2>
          <span className="text-xs text-[#6B7E77]">UPI: {db.settings.upi_id}</span>
        </CardHeader>
        <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {stats.dues.map((due) => (
            <div
              key={due.id}
              className={`p-4 rounded-xl border ${
                due.status === 'paid'
                  ? 'bg-[#0E8A62]/8 border-[#0E8A62]/30'
                  : 'bg-[#EF6B4F]/8 border-[#EF6B4F]/30'
              }`}
            >
              <div className="text-sm font-semibold text-[#073B33]">{formatMonthPeriod(due.period)}</div>
              <div className="text-lg font-bold mt-1">{formatINR(due.amount)}</div>
              <div className="mt-1.5">
                <Badge tone={due.status === 'paid' ? 'green' : 'coral'}>
                  {due.status === 'paid' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                  {due.status}
                </Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-bold text-[#073B33]">Receipts</h2>
        </CardHeader>
        <CardContent className="divide-y divide-[#F0EAE0] p-0">
          {stats.payments.map((pay) => (
            <Link
              key={pay.id}
              to={`/my/receipts/${pay.id}`}
              className="flex items-center justify-between px-5 py-4 hover:bg-[#FBF8F1]"
            >
              <div className="flex items-center gap-3">
                <Receipt className="w-5 h-5 text-[#0E8A62]" />
                <div>
                  <div className="font-mono font-semibold text-[#073B33]">{pay.receipt_no}</div>
                  <div className="text-xs text-[#6B7E77]">{formatDate(pay.paid_at)} · {pay.method.toUpperCase()}</div>
                </div>
              </div>
              <div className="font-bold text-[#0E8A62]">{formatINR(pay.amount)}</div>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

export const MyReceiptDetailPage: React.FC = () => {
  const { id } = useParams()
  const { household } = useMyHousehold()
  const q = usePayment(id)
  if (q.isLoading) return null
  if (!q.data || !household || q.data.payment.household_id !== household.id) return <NoPermissionPage />
  const months = [...q.data.dues].sort((a, b) => a.period.localeCompare(b.period)).map((d) => formatMonthPeriod(d.period))

  return (
    <div className="space-y-5">
      <Link to="/my/dues" className="text-sm font-medium text-[#0E8A62] hover:underline print:hidden">← Back to Dues</Link>
      <ReceiptView payment={q.data.payment} months={months} houseLabel={`${household.house_code} — ${household.house_name}`} />
      <button onClick={() => window.print()} className="print:hidden px-4 py-2.5 rounded-xl bg-[#0E8A62] text-white font-medium">Print / Save PDF</button>
    </div>
  )
}

export const MyNewsPage: React.FC = () => {
  const { i18n, t } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const { db, household } = useMyHousehold()
  const posts = (db?.posts ?? []).filter(
    (p) =>
      p.visibility !== 'private' &&
      (p.audience === 'all' || (household && p.audience_area_ids.includes(household.area_id)))
  )
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.news')}</h1>
      {posts.map((post) => (
        <Card key={post.id}>
          <CardContent className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <Badge tone={post.visibility === 'members' ? 'violet' : 'green'}>{post.visibility}</Badge>
              <Badge tone="neutral">{post.type}</Badge>
              <span className="text-xs text-[#6B7E77]">{formatDate(post.publish_at)}</span>
            </div>
            <h2 className="text-lg font-bold text-[#073B33]">
              {lang === 'ml' ? post.title_ml : post.title_en}
            </h2>
            <p className="text-sm text-[#4A5E57]">{lang === 'ml' ? post.body_ml : post.body_en}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export const MyContactsPage: React.FC = () => {
  const { i18n, t } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const { data: people = [] } = useDirectoryPeople()

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.contacts')}</h1>
        <p className="text-sm text-[#5A6D66]">Committee, Masjid Staff & Mahallu Services (Public + Members contacts)</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {people.filter((p) => p.is_current).map((person) => (
          <Card key={person.id}>
            <CardContent className="p-4 space-y-2.5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-bold text-[#073B33]">{lang === 'ml' ? person.name_ml : person.name}</div>
                  <div className="text-sm text-[#0E8A62]">{lang === 'ml' ? person.role_title_ml : person.role_title}</div>
                </div>
                <Badge tone={person.category === 'service' ? 'coral' : 'green'}>{person.category}</Badge>
              </div>
              {person.phone ? (
                <div className="flex gap-2">
                  <a href={`tel:${person.phone}`} className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#0E8A62] text-white text-sm font-medium">
                    <Phone className="w-4 h-4" /> {t('common.call')}
                  </a>
                  {person.whatsapp && (
                    <a
                      href={`https://wa.me/${person.whatsapp.replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[#0E8A62] text-[#0E8A62] text-sm font-medium"
                    >
                      <MessageCircle className="w-4 h-4" /> WhatsApp
                    </a>
                  )}
                </div>
              ) : (
                <div className="text-xs text-[#7B8D86]">Private contact (Committee internal)</div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export const MyProfilePage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const { user, logout, updateUserLanguage } = useAuth()
  const { db, household } = useMyHousehold()
  const navigate = useNavigate()
  const lang = i18n.language === 'en' ? 'en' : 'ml'

  const linkedPhones = (db?.users ?? []).filter((u) => household && u.household_id === household.id)

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.profile')}</h1>

      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-bold text-lg text-[#073B33]">{user?.display_name}</div>
              <div className="text-sm text-[#5A6D66] font-mono">{user?.phone}</div>
            </div>
            <Badge tone="violet">{user?.role}</Badge>
          </div>

          <div className="pt-3 border-t border-[#F0EAE0] flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Globe className="w-4 h-4 text-[#0E8A62]" /> Language / ഭാഷ
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant={lang === 'ml' ? 'primary' : 'outline'} onClick={() => updateUserLanguage('ml')}>
                മലയാളം
              </Button>
              <Button size="sm" variant={lang === 'en' ? 'primary' : 'outline'} onClick={() => updateUserLanguage('en')}>
                English
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-bold text-[#073B33]">{t('my.linkedPhones')}</h2>
          <Badge tone="neutral">{linkedPhones.length} / 3</Badge>
        </CardHeader>
        <CardContent className="space-y-2">
          {linkedPhones.map((lp) => (
            <div key={lp.id} className="flex items-center justify-between p-3 rounded-xl bg-[#FBF8F1] text-sm">
              <span>{lp.display_name}</span>
              <span className="font-mono text-[#073B33]">{formatPhoneDisplay(lp.phone)}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-3">
        <Link to="/privacy" className="text-sm text-[#0E8A62] underline inline-flex items-center gap-1.5">
          <FileCheck2 className="w-4 h-4" /> {t('nav.privacy')}
        </Link>
        <Button
          variant="danger"
          onClick={() => {
            logout()
            navigate('/')
          }}
        >
          <LogOut className="w-4 h-4" /> {t('nav.logout')}
        </Button>
      </div>
    </div>
  )
}
