import React, { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Edit3,
  UserPlus,
  QrCode,
  MapPin,
  Wallet,
  MessageSquare,
  CheckCircle2,
  Clock,
  ShieldAlert,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthContext'
import { useMahalluDb, useInvalidateMahallu } from '@/lib/queries'
import { getHouseholdStats } from '@/lib/store'
import { apiSaveMember } from '@/lib/api'
import { can, canAccessHousehold } from '@/lib/permissions'
import { useUrlParam } from '@/lib/urlState'
import { calculateAge, formatDate, formatINR, formatMonthPeriod, formatPhoneDisplay } from '@/lib/formatters'
import { NoPermissionPage, NotFoundPage } from '@/features/common/StatusPages'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { RelatedPanel } from '@/components/ui/RelatedPanel'
import { Can } from '@/components/ui/Can'
import { Badge, Button, Card, CardContent, CardHeader, Input, Label, Select } from '@/components/ui/primitives'

export const HouseholdDetailPage: React.FC = () => {
  const { id = '' } = useParams()
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const { user } = useAuth()
  const { data: db } = useMahalluDb()
  const invalidate = useInvalidateMahallu()
  const [activeTab, setActiveTab] = useUrlParam('tab', 'members')
  const [addingMember, setAddingMember] = useState(false)

  // Quick Add Member state
  const [mName, setMName] = useState('')
  const [mNameMl, setMNameMl] = useState('')
  const [mRel, setMRel] = useState('son')
  const [mGender, setMGender] = useState<'male' | 'female'>('male')
  const [mDob, setMDob] = useState('')
  const [mPhone, setMPhone] = useState('')
  const [mBlood, setMBlood] = useState('O+')

  if (!db) return null

  const household = db.households.find((h) => h.id === id)
  if (!household) return <NotFoundPage />
  if (!canAccessHousehold(user, household.id, household.area_id)) return <NoPermissionPage />

  const area = db.areas.find((a) => a.id === household.area_id)
  const feeCat = db.fee_categories.find((f) => f.id === household.fee_category_id)
  const stats = getHouseholdStats(db, household.id)
  const members = db.members.filter((m) => m.household_id === household.id && !m.deleted_at)
  const lifeEvents = db.life_events.filter((e) => e.household_id === household.id)
  const requests = db.change_requests.filter((c) => c.household_id === household.id)
  const linkedLogins = db.users.filter((u) => u.household_id === household.id)
  const audits = db.audit_log.filter((a) => a.record_id === household.id)
  const coordinators = db.users.filter((u) => u.role === 'coordinator' && u.area_ids.includes(household.area_id))
  const nearbyHouseholds = db.households
    .filter((h) => h.area_id === household.area_id && h.id !== household.id)
    .slice(0, 5)

  const tabs = [
    { key: 'members', label: `${t('household.tabs.members')} (${members.length})` },
    { key: 'dues', label: t('household.tabs.dues') },
    { key: 'events', label: `${t('household.tabs.events')} (${lifeEvents.length})` },
    { key: 'requests', label: `${t('household.tabs.requests')} (${requests.length})` },
    { key: 'certificates', label: t('household.tabs.certificates') },
    ...(can(user, 'view', 'welfare') ? [{ key: 'welfare', label: t('household.tabs.welfare') }] : []),
    { key: 'whatsapp', label: t('household.tabs.whatsapp') },
    { key: 'logins', label: `${t('household.tabs.logins')} (${linkedLogins.length})` },
    { key: 'audit', label: `${t('household.tabs.audit')} (${audits.length})` },
  ]

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mName.trim()) return
    try {
      await apiSaveMember(user, {
        household_id: household.id,
        full_name: mName.trim(),
        full_name_ml: mNameMl.trim(),
        relation_to_head: mRel,
        gender: mGender,
        dob: mDob || null,
        blood_group: mBlood,
        phone: mPhone.trim() || null,
        phone_visibility: 'private',
        email: null,
        education: null,
        occupation: null,
        workplace: null,
        is_abroad: false,
        abroad_country: null,
        marital_status: 'single',
        is_alive: true,
        date_of_death: null,
        photo_url: null,
        skills: [],
        is_blood_donor: false,
        is_volunteer: false,
        aadhaar_last4: null,
        notes: '',
      })
      invalidate()
      setMName('')
      setMNameMl('')
      setMPhone('')
      setMDob('')
      setAddingMember(false)
      toast.success('Member added to household')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add member')
    }
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { label: t('nav.dashboard'), to: '/admin' },
          { label: t('nav.areas'), to: '/admin/areas' },
          ...(area ? [{ label: `${area.code} ${area.name_en}`, to: `/admin/areas/${area.id}` }] : []),
          { label: `${household.house_code} ${household.house_name}` },
        ]}
      />

      {/* 360 Header Card */}
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="dark" className="font-mono text-sm px-3">{household.house_code}</Badge>
                <Badge tone={household.status === 'active' ? 'green' : 'neutral'}>{household.status}</Badge>
                {stats.monthsBehind > 0 ? (
                  <Badge tone={stats.monthsBehind >= 3 ? 'coral' : 'gold'}>
                    {stats.monthsBehind} {t('common.monthsBehind')} · {formatINR(stats.totalDue)}
                  </Badge>
                ) : (
                  <Badge tone="green">{t('common.upToDate')}</Badge>
                )}
              </div>
              <h1 className="text-2xl font-bold text-[#073B33]">
                {household.house_name}{' '}
                {household.house_name_ml && (
                  <span className="font-normal text-[#5A6D66] text-xl">({household.house_name_ml})</span>
                )}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#5A6D66]">
                {area && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-4 h-4 text-[#0E8A62]" />
                    <EntityLink type="area" id={area.id} label={`${area.code} — ${lang === 'ml' ? area.name_ml : area.name_en}`} />
                  </span>
                )}
                {stats.head && (
                  <span>
                    Head: <EntityLink type="member" id={stats.head.id} label={stats.head.full_name} />
                  </span>
                )}
                <span>Ration: <strong>{household.ration_card_type}</strong></span>
                <span>Fee: <strong>{feeCat?.name_en} (₹{household.custom_monthly_fee ?? feeCat?.monthly_amount ?? 0}/mo)</strong></span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Can action="create" resource="payments">
                <Link to={`/admin/subscriptions/record?household=${household.id}`}>
                  <Button size="sm"><Wallet className="w-4 h-4" /> Record Payment</Button>
                </Link>
              </Can>
              <Can action="create" resource="members">
                <Button size="sm" variant="outline" onClick={() => { setActiveTab('members'); setAddingMember(true) }}>
                  <UserPlus className="w-4 h-4" /> Add Member
                </Button>
              </Can>
              <Can action="edit" resource="households">
                <Link to={`/admin/households/${household.id}/edit`}>
                  <Button size="sm" variant="outline"><Edit3 className="w-4 h-4" /> {t('common.edit')}</Button>
                </Link>
              </Can>
              <Link to={`/verify/${household.qr_token}`}>
                <Button size="sm" variant="ghost"><QrCode className="w-4 h-4" /> QR Verify</Button>
              </Link>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 pt-3 border-t border-[#F0EAE0] text-sm">
            <div><span className="text-[#6B7E77]">Address:</span> {household.address_line || '—'}</div>
            <div><span className="text-[#6B7E77]">Landmark:</span> {household.landmark || '—'}</div>
            <div><span className="text-[#6B7E77]">Joined:</span> {formatDate(household.joined_on)}</div>
          </div>
        </CardContent>
      </Card>

      {/* Main 2-col layout: Tabs + Related Side Panel */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          {/* Tab strip */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {tabs.map((tb) => (
              <button
                key={tb.key}
                type="button"
                onClick={() => setActiveTab(tb.key)}
                className={`px-3.5 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors min-h-[40px] ${
                  activeTab === tb.key
                    ? 'bg-[#073B33] text-white'
                    : 'bg-white border border-[#E7E0D3] text-[#455650] hover:bg-[#F5EFE3]'
                }`}
              >
                {tb.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Members */}
          {activeTab === 'members' && (
            <Card>
              <CardHeader>
                <h2 className="font-bold text-[#073B33]">{t('household.tabs.members')}</h2>
                <Can action="create" resource="members">
                  <Button size="sm" variant="outline" onClick={() => setAddingMember((v) => !v)}>
                    <UserPlus className="w-4 h-4" /> {addingMember ? 'Close' : 'Add Member'}
                  </Button>
                </Can>
              </CardHeader>
              <CardContent className="space-y-4">
                {addingMember && (
                  <form onSubmit={handleAddMember} className="p-4 rounded-xl bg-[#FBF8F1] border border-[#E7E0D3] space-y-3">
                    <div className="font-semibold text-sm text-[#073B33]">New Family Member</div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <Label>Full Name (English) *</Label>
                        <Input value={mName} onChange={(e) => setMName(e.target.value)} required />
                      </div>
                      <div>
                        <Label>Full Name (Malayalam)</Label>
                        <Input value={mNameMl} onChange={(e) => setMNameMl(e.target.value)} />
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-4 gap-3">
                      <div>
                        <Label>Relation</Label>
                        <Select value={mRel} onChange={(e) => setMRel(e.target.value)}>
                          <option value="head">Head</option>
                          <option value="spouse">Spouse</option>
                          <option value="son">Son</option>
                          <option value="daughter">Daughter</option>
                          <option value="parent">Parent</option>
                          <option value="member">Other</option>
                        </Select>
                      </div>
                      <div>
                        <Label>Gender</Label>
                        <Select value={mGender} onChange={(e) => setMGender(e.target.value as 'male' | 'female')}>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </Select>
                      </div>
                      <div>
                        <Label>DOB</Label>
                        <Input type="date" max={new Date().toISOString().slice(0, 10)} value={mDob} onChange={(e) => setMDob(e.target.value)} />
                      </div>
                      <div>
                        <Label>Blood Group</Label>
                        <Select value={mBlood} onChange={(e) => setMBlood(e.target.value)}>
                          {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => (
                            <option key={b} value={b}>{b}</option>
                          ))}
                        </Select>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="flex-1 min-w-[180px]">
                        <Label>Phone</Label>
                        <Input value={mPhone} onChange={(e) => setMPhone(e.target.value)} placeholder="+91..." />
                      </div>
                      <Button type="submit" size="sm">Save Member</Button>
                    </div>
                  </form>
                )}

                <div className="divide-y divide-[#F0EAE0]">
                  {members.map((m) => (
                    <div key={m.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <EntityLink type="member" id={m.id} label={m.full_name} />
                          {m.full_name_ml && <span className="text-xs text-[#6B7E77]">({m.full_name_ml})</span>}
                          {m.relation_to_head === 'head' && <Badge tone="green">Head</Badge>}
                        </div>
                        <div className="text-xs text-[#5A6D66] mt-0.5 capitalize">
                          {m.relation_to_head} · {m.gender} · {calculateAge(m.dob) ?? '—'} yrs · {m.blood_group ?? '—'} ·{' '}
                          {m.occupation ?? '—'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        {m.is_abroad && <Badge tone="sky">{m.abroad_country}</Badge>}
                        {m.is_blood_donor && <Badge tone="coral">Donor</Badge>}
                        {m.phone && <span className="font-mono text-[#073B33]">{formatPhoneDisplay(m.phone)}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Tab 2: Dues & Payments */}
          {activeTab === 'dues' && (
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <h2 className="font-bold text-[#073B33]">Subscription Dues Grid</h2>
                  <Badge tone={stats.totalDue === 0 ? 'green' : 'coral'}>
                    Total Pending: {formatINR(stats.totalDue)}
                  </Badge>
                </CardHeader>
                <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {stats.dues.map((d) => (
                    <div
                      key={d.id}
                      className={`p-3.5 rounded-xl border ${
                        d.status === 'paid'
                          ? 'bg-[#0E8A62]/8 border-[#0E8A62]/25'
                          : 'bg-[#EF6B4F]/8 border-[#EF6B4F]/25'
                      }`}
                    >
                      <div className="text-sm font-semibold text-[#073B33]">{formatMonthPeriod(d.period)}</div>
                      <div className="text-base font-bold mt-0.5">{formatINR(d.amount)}</div>
                      <Badge tone={d.status === 'paid' ? 'green' : 'coral'} className="mt-1">
                        {d.status === 'paid' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        {d.status}
                      </Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><h2 className="font-bold text-[#073B33]">Payment History</h2></CardHeader>
                <CardContent className="divide-y divide-[#F0EAE0] p-0">
                  {stats.payments.length === 0 ? (
                    <div className="p-6 text-center text-sm text-[#6B7E77]">No payments recorded yet.</div>
                  ) : (
                    stats.payments.map((p) => (
                      <div key={p.id} className="px-5 py-3.5 flex items-center justify-between">
                        <div>
                          <EntityLink type="payment" id={p.id} label={p.receipt_no} className="font-mono" />
                          <div className="text-xs text-[#6B7E77]">{formatDate(p.paid_at)} · {p.method.toUpperCase()}</div>
                        </div>
                        <div className="font-bold text-[#0E8A62]">{formatINR(p.amount)}</div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Tab 3: Life Events */}
          {activeTab === 'events' && (
            <Card>
              <CardHeader><h2 className="font-bold text-[#073B33]">Life Events</h2></CardHeader>
              <CardContent className="space-y-3">
                {lifeEvents.length === 0 ? (
                  <p className="text-sm text-[#6B7E77]">No life events recorded for this household yet.</p>
                ) : (
                  lifeEvents.map((ev) => (
                    <div key={ev.id} className="p-4 rounded-xl bg-[#FBF8F1] border border-[#EFE9DD] flex items-center justify-between">
                      <div>
                        <Badge tone="violet" className="capitalize">{ev.type}</Badge>
                        <p className="text-sm font-medium text-[#073B33] mt-1">{ev.details.note || ev.details.venue}</p>
                      </div>
                      <span className="text-xs text-[#6B7E77]">{formatDate(ev.event_date)}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {/* Tab 4: Change Requests */}
          {activeTab === 'requests' && (
            <Card>
              <CardHeader><h2 className="font-bold text-[#073B33]">Change Requests</h2></CardHeader>
              <CardContent className="divide-y divide-[#F0EAE0] p-0">
                {requests.length === 0 ? (
                  <div className="p-6 text-sm text-[#6B7E77]">No change requests for this household.</div>
                ) : (
                  requests.map((r) => (
                    <div key={r.id} className="px-5 py-4 flex items-center justify-between gap-3">
                      <div>
                        <EntityLink type="change_request" id={r.id} label={`${r.action.toUpperCase()} ${r.entity}`} />
                        <div className="text-xs text-[#6B7E77]">By {r.requested_by_name} · {formatDate(r.created_at)}</div>
                      </div>
                      <Badge tone={r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'coral' : 'gold'}>
                        {r.status}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {/* Tab 5: Certificates */}
          {activeTab === 'certificates' && (
            <Card>
              <CardContent className="p-6 text-sm text-[#5A6D66]">
                Certificates issued for this household (Residence, Membership, NOC, Nikah) will appear here in Phase 4.
              </CardContent>
            </Card>
          )}

          {/* Tab 6: Welfare (permission-gated) */}
          {activeTab === 'welfare' && (
            <Card>
              <CardContent className="p-6 space-y-2 text-sm text-[#5A6D66]">
                <div className="flex items-center gap-2 text-[#073B33] font-semibold">
                  <ShieldAlert className="w-4 h-4 text-[#EF6B4F]" /> Private Welfare Record
                </div>
                <p>No welfare cases recorded yet. This tab is strictly hidden from unauthorized roles.</p>
              </CardContent>
            </Card>
          )}

          {/* Tab 7: WhatsApp */}
          {activeTab === 'whatsapp' && (
            <Card>
              <CardContent className="p-6 space-y-3 text-sm text-[#5A6D66]">
                <div className="flex items-center gap-2 text-[#073B33] font-semibold">
                  <MessageSquare className="w-4 h-4 text-[#0E8A62]" /> WhatsApp Message Log
                </div>
                <p>Automated receipts, reminders and broadcasts sent to this household will be tracked here in Phase 3.</p>
              </CardContent>
            </Card>
          )}

          {/* Tab 8: Linked Logins */}
          {activeTab === 'logins' && (
            <Card>
              <CardHeader>
                <h2 className="font-bold text-[#073B33]">Linked Phone Logins</h2>
                <Badge tone="neutral">{linkedLogins.length} / 3 max</Badge>
              </CardHeader>
              <CardContent className="divide-y divide-[#F0EAE0] p-0">
                {linkedLogins.length === 0 ? (
                  <div className="p-6 text-sm text-[#6B7E77]">No login phones linked yet. Assign in Users & Roles.</div>
                ) : (
                  linkedLogins.map((u) => (
                    <div key={u.id} className="px-5 py-3.5 flex items-center justify-between text-sm">
                      <div>
                        <div className="font-medium text-[#073B33]">{u.display_name}</div>
                        <div className="text-xs font-mono text-[#6B7E77]">{formatPhoneDisplay(u.phone)}</div>
                      </div>
                      <Badge tone={u.is_active ? 'green' : 'neutral'}>{u.role}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {/* Tab 9: Audit */}
          {activeTab === 'audit' && (
            <Card>
              <CardHeader><h2 className="font-bold text-[#073B33]">Audit History</h2></CardHeader>
              <CardContent className="divide-y divide-[#F0EAE0] p-0">
                {audits.length === 0 ? (
                  <div className="p-6 text-sm text-[#6B7E77]">No audit entries recorded yet.</div>
                ) : (
                  audits.map((a) => (
                    <div key={a.id} className="px-5 py-3.5 text-sm">
                      <div className="flex items-center justify-between">
                        <Badge tone="neutral">{a.action}</Badge>
                        <span className="text-xs text-[#6B7E77]">{formatDate(a.at)} · {a.user_name}</span>
                      </div>
                      <div className="text-xs text-[#5A6D66] mt-1 font-mono">
                        {JSON.stringify(a.after)}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Related Side Panel */}
        <div className="lg:col-span-4">
          <RelatedPanel
            title={t('common.related')}
            sections={[
              {
                heading: 'Area & Coordinators',
                items: [
                  ...(area
                    ? [{ label: `${area.code} — ${area.name_en}`, sublabel: area.name_ml, to: `/admin/areas/${area.id}` }]
                    : []),
                  ...coordinators.map((c) => ({
                    label: c.display_name,
                    sublabel: formatPhoneDisplay(c.phone),
                    to: '/admin/users',
                    badge: 'Coord',
                  })),
                ],
              },
              {
                heading: 'Other Households in Same Area',
                items: nearbyHouseholds.map((nh) => ({
                  label: `${nh.house_code} — ${nh.house_name}`,
                  sublabel: nh.house_name_ml,
                  to: `/admin/households/${nh.id}`,
                })),
              },
            ]}
          />
        </div>
      </div>
    </div>
  )
}
