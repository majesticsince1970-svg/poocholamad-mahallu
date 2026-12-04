import React, { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search, Download, X, Edit3, Users } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthContext'
import { useMahalluDb, useVisibleMembers, useInvalidateMahallu } from '@/lib/queries'
import { canAccessHousehold } from '@/lib/permissions'
import { apiSaveMember } from '@/lib/api'
import { useUrlFilters } from '@/lib/urlState'
import { calculateAge, formatDate, formatPhoneDisplay } from '@/lib/formatters'
import { exportToCsv, exportToExcel } from '@/lib/exportUtils'
import { NoPermissionPage, NotFoundPage } from '@/features/common/StatusPages'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { RelatedPanel } from '@/components/ui/RelatedPanel'
import { Can } from '@/components/ui/Can'
import { Badge, Button, Card, CardContent, CardHeader, EmptyState, Input, Label, Select } from '@/components/ui/primitives'

export const MembersListPage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const { data: db } = useMahalluDb()
  const { data: members = [] } = useVisibleMembers()
  const { searchParams, setFilter, clearAll, activeEntries } = useUrlFilters()

  const q = searchParams.get('q') ?? ''
  const areaFilter = searchParams.get('area') ?? 'all'
  const genderFilter = searchParams.get('gender') ?? 'all'
  const bloodFilter = searchParams.get('blood') ?? 'all'
  const abroadFilter = searchParams.get('abroad') ?? 'all'
  const donorFilter = searchParams.get('donor') ?? 'all'
  const page = Math.max(1, Number(searchParams.get('page') ?? '1'))
  const pageSize = 20

  const hhMap = useMemo(() => new Map((db?.households ?? []).map((h) => [h.id, h])), [db])
  const areaMap = useMemo(() => new Map((db?.areas ?? []).map((a) => [a.id, a])), [db])

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase()
    return members.filter((m) => {
      const hh = hhMap.get(m.household_id)
      if (query) {
        const hay = `${m.full_name} ${m.full_name_ml} ${m.phone ?? ''} ${m.occupation ?? ''} ${hh?.house_code ?? ''}`.toLowerCase()
        if (!hay.includes(query)) return false
      }
      if (areaFilter !== 'all' && hh?.area_id !== areaFilter) return false
      if (genderFilter !== 'all' && m.gender !== genderFilter) return false
      if (bloodFilter !== 'all' && m.blood_group !== bloodFilter) return false
      if (abroadFilter === 'yes' && !m.is_abroad) return false
      if (donorFilter === 'yes' && !m.is_blood_donor) return false
      return true
    })
  }, [members, hhMap, q, areaFilter, genderFilter, bloodFilter, abroadFilter, donorFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize)

  const handleExport = (fmt: 'csv' | 'xlsx') => {
    const rows = filtered.map((m) => {
      const hh = hhMap.get(m.household_id)
      return {
        Name: m.full_name,
        NameML: m.full_name_ml,
        HouseCode: hh?.house_code ?? '',
        HouseName: hh?.house_name ?? '',
        Relation: m.relation_to_head,
        Gender: m.gender,
        Age: calculateAge(m.dob) ?? '',
        BloodGroup: m.blood_group ?? '',
        Phone: m.phone ?? '',
        Occupation: m.occupation ?? '',
        Abroad: m.is_abroad ? m.abroad_country : 'No',
        BloodDonor: m.is_blood_donor ? 'Yes' : 'No',
      }
    })
    if (fmt === 'csv') exportToCsv(rows, 'poocholamad-members')
    else exportToExcel(rows, 'poocholamad-members', 'Members')
  }

  if (!db) return null

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: t('nav.dashboard'), to: '/admin' }, { label: t('nav.members') }]} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#073B33]">
            {t('nav.members')} ({filtered.length})
          </h1>
          <p className="text-sm text-[#5A6D66]">Individual census directory across households</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
            <Download className="w-4 h-4" /> CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
            <Download className="w-4 h-4" /> Excel
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2 relative">
              <Search className="w-4 h-4 text-[#7A8C85] absolute left-3.5 top-3.5" />
              <Input
                value={q}
                onChange={(e) => setFilter('q', e.target.value)}
                placeholder="Search name (EN/ML), phone, occupation..."
                className="pl-10"
              />
            </div>
            <Select value={areaFilter} onChange={(e) => setFilter('area', e.target.value)}>
              <option value="all">All Areas</option>
              {db.areas.map((a) => (
                <option key={a.id} value={a.id}>{a.code} — {lang === 'ml' ? a.name_ml : a.name_en}</option>
              ))}
            </Select>
            <Select value={genderFilter} onChange={(e) => setFilter('gender', e.target.value)}>
              <option value="all">All Genders</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </Select>
            <Select value={bloodFilter} onChange={(e) => setFilter('blood', e.target.value)}>
              <option value="all">All Blood Groups</option>
              {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </Select>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFilter('abroad', abroadFilter === 'yes' ? null : 'yes')}
                className={`flex-1 text-xs py-2.5 rounded-xl border font-medium ${
                  abroadFilter === 'yes' ? 'bg-[#2F80ED] text-white border-[#2F80ED]' : 'bg-white border-[#D8CFC0]'
                }`}
              >
                NRI
              </button>
              <button
                type="button"
                onClick={() => setFilter('donor', donorFilter === 'yes' ? null : 'yes')}
                className={`flex-1 text-xs py-2.5 rounded-xl border font-medium ${
                  donorFilter === 'yes' ? 'bg-[#EF6B4F] text-white border-[#EF6B4F]' : 'bg-white border-[#D8CFC0]'
                }`}
              >
                Donors
              </button>
            </div>
          </div>

          {activeEntries.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {activeEntries.map(([k, v]) => (
                <span key={k} className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-[#0E8A62]/10 text-[#073B33]">
                  {k}: <strong>{v}</strong>
                  <button type="button" onClick={() => setFilter(k, null)}><X className="w-3 h-3" /></button>
                </span>
              ))}
              <button type="button" onClick={clearAll} className="text-xs text-[#EF6B4F] font-medium hover:underline">
                {t('common.clearFilters')}
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        {paginated.length === 0 ? (
          <EmptyState icon={<Users className="w-6 h-6" />} title={t('common.noResults')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FBF8F1] border-b border-[#E7E0D3] text-xs uppercase text-[#5A6D66]">
                <tr>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Household</th>
                  <th className="py-3 px-4">Area</th>
                  <th className="py-3 px-4">Age / Gender</th>
                  <th className="py-3 px-4">Blood</th>
                  <th className="py-3 px-4">Occupation & Tags</th>
                  <th className="py-3 px-4">Phone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE0]">
                {paginated.map((m) => {
                  const hh = hhMap.get(m.household_id)
                  const area = hh ? areaMap.get(hh.area_id) : undefined
                  return (
                    <tr key={m.id} className="hover:bg-[#FBF8F1]/70">
                      <td className="py-3.5 px-4">
                        <EntityLink type="member" id={m.id} label={m.full_name} />
                        {m.full_name_ml && <div className="text-xs text-[#6B7E77]">{m.full_name_ml}</div>}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {hh && <EntityLink type="household" id={hh.id} label={`${hh.house_code} · ${hh.house_name}`} subtle />}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {area && <EntityLink type="area" id={area.id} label={area.code} />}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap capitalize">
                        {calculateAge(m.dob) ?? '—'} yrs · {m.gender}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge tone={m.is_blood_donor ? 'coral' : 'neutral'}>{m.blood_group ?? '—'}</Badge>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-[#073B33]">{m.occupation ?? '—'}</div>
                        <div className="flex flex-wrap gap-1 mt-0.5">
                          {m.is_abroad && <Badge tone="sky">{m.abroad_country}</Badge>}
                          {m.is_volunteer && <Badge tone="violet">Volunteer</Badge>}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs whitespace-nowrap">{formatPhoneDisplay(m.phone)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#F0EAE0] flex items-center justify-between text-sm">
            <span className="text-[#5A6D66]">Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setFilter('page', String(page - 1))}>Previous</Button>
              <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setFilter('page', String(page + 1))}>Next</Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

export const MemberDetailPage: React.FC = () => {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const { user } = useAuth()
  const { data: db } = useMahalluDb()
  const invalidate = useInvalidateMahallu()
  const [editing, setEditing] = useState(false)

  const member = db?.members.find((m) => m.id === id)
  const household = db?.households.find((h) => h.id === member?.household_id)

  const [phone, setPhone] = useState(member?.phone ?? '')
  const [occupation, setOccupation] = useState(member?.occupation ?? '')
  const [education, setEducation] = useState(member?.education ?? '')
  const [isAbroad, setIsAbroad] = useState(Boolean(member?.is_abroad))
  const [abroadCountry, setAbroadCountry] = useState(member?.abroad_country ?? '')

  if (!db) return null
  if (!member || !household) return <NotFoundPage />
  if (!canAccessHousehold(user, household.id, household.area_id)) return <NoPermissionPage />

  const area = db.areas.find((a) => a.id === household.area_id)
  const familyMembers = db.members.filter((m) => m.household_id === household.id && m.id !== member.id && !m.deleted_at)
  const linkedPerson = db.people.find((p) => p.member_id === member.id)
  const events = db.life_events.filter((e) => e.member_id === member.id)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await apiSaveMember(
        user,
        {
          ...member,
          phone: phone.trim() || null,
          occupation: occupation.trim() || null,
          education: education.trim() || null,
          is_abroad: isAbroad,
          abroad_country: isAbroad ? abroadCountry.trim() || null : null,
        },
        member.id
      )
      invalidate()
      setEditing(false)
      toast.success('Member record updated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update member')
    }
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { label: t('nav.dashboard'), to: '/admin' },
          { label: t('nav.households'), to: '/admin/households' },
          { label: `${household.house_code} ${household.house_name}`, to: `/admin/households/${household.id}` },
          { label: member.full_name },
        ]}
      />

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          <Card>
            <CardHeader>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="green" className="capitalize">{member.relation_to_head}</Badge>
                  {member.blood_group && <Badge tone="coral">{member.blood_group}</Badge>}
                  {member.is_abroad && <Badge tone="sky">NRI · {member.abroad_country}</Badge>}
                </div>
                <h1 className="text-2xl font-bold text-[#073B33] mt-1.5">
                  {member.full_name}{' '}
                  {member.full_name_ml && <span className="font-normal text-[#5A6D66]">({member.full_name_ml})</span>}
                </h1>
              </div>
              <Can action="edit" resource="members">
                <Button size="sm" variant="outline" onClick={() => setEditing((v) => !v)}>
                  <Edit3 className="w-4 h-4" /> {editing ? 'Cancel' : 'Edit'}
                </Button>
              </Can>
            </CardHeader>
            <CardContent className="space-y-4">
              {editing ? (
                <form onSubmit={handleSave} className="space-y-4">
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <Label>Phone</Label>
                      <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </div>
                    <div>
                      <Label>Education</Label>
                      <Input value={education} onChange={(e) => setEducation(e.target.value)} />
                    </div>
                    <div>
                      <Label>Occupation</Label>
                      <Input value={occupation} onChange={(e) => setOccupation(e.target.value)} />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={isAbroad} onChange={(e) => setIsAbroad(e.target.checked)} className="w-4 h-4 accent-[#0E8A62]" />
                      Living / Working Abroad
                    </label>
                    {isAbroad && (
                      <Input className="max-w-xs" placeholder="Country" value={abroadCountry} onChange={(e) => setAbroadCountry(e.target.value)} />
                    )}
                  </div>
                  <Button type="submit" size="sm">Save Changes</Button>
                </form>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <div><span className="text-[#6B7E77]">Household:</span> <EntityLink type="household" id={household.id} label={`${household.house_code} — ${household.house_name}`} /></div>
                  <div><span className="text-[#6B7E77]">Area:</span> {area ? <EntityLink type="area" id={area.id} label={area.name_en} /> : '—'}</div>
                  <div><span className="text-[#6B7E77]">Gender / Marital:</span> <strong className="capitalize">{member.gender} · {member.marital_status}</strong></div>
                  <div><span className="text-[#6B7E77]">DOB / Age:</span> <strong>{formatDate(member.dob)} ({calculateAge(member.dob) ?? '—'} yrs)</strong></div>
                  <div><span className="text-[#6B7E77]">Phone:</span> <strong className="font-mono">{formatPhoneDisplay(member.phone)}</strong></div>
                  <div><span className="text-[#6B7E77]">Education:</span> <strong>{member.education ?? '—'}</strong></div>
                  <div><span className="text-[#6B7E77]">Occupation:</span> <strong>{member.occupation ?? '—'}</strong></div>
                  <div><span className="text-[#6B7E77]">Aadhaar (Last 4):</span> <strong className="font-mono">{member.aadhaar_last4 ? `XXXX-${member.aadhaar_last4}` : '—'}</strong></div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><h2 className="font-bold text-[#073B33]">Life Events ({events.length})</h2></CardHeader>
            <CardContent className="space-y-2">
              {events.length === 0 ? (
                <p className="text-sm text-[#6B7E77]">No life events recorded for this member.</p>
              ) : (
                events.map((ev) => (
                  <div key={ev.id} className="p-3.5 rounded-xl bg-[#FBF8F1] flex items-center justify-between text-sm">
                    <div>
                      <Badge tone="violet" className="capitalize">{ev.type}</Badge>
                      <span className="ml-2 text-[#073B33]">{ev.details.note || ev.details.venue}</span>
                    </div>
                    <span className="text-xs text-[#6B7E77]">{formatDate(ev.event_date)}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-4">
          <RelatedPanel
            title={t('common.related')}
            sections={[
              {
                heading: 'Household & Directory',
                items: [
                  { label: `${household.house_code} — ${household.house_name}`, sublabel: household.house_name_ml, to: `/admin/households/${household.id}` },
                  ...(linkedPerson
                    ? [{ label: linkedPerson.role_title, sublabel: 'People Directory Entry', to: `/admin/people/${linkedPerson.id}`, badge: linkedPerson.category }]
                    : []),
                ],
              },
              {
                heading: 'Other Family Members',
                items: familyMembers.map((fm) => ({
                  label: fm.full_name,
                  sublabel: fm.relation_to_head,
                  to: `/admin/members/${fm.id}`,
                })),
              },
            ]}
          />
        </div>
      </div>
    </div>
  )
}
