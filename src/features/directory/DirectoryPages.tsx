import React, { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Plus, Shield, Phone, Eye } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthContext'
import { useMahalluDb, useInvalidateMahallu } from '@/lib/queries'
import { apiSaveCommittee, apiSavePerson } from '@/lib/api'
import { useUrlParam } from '@/lib/urlState'
import { formatDate, formatPhoneDisplay } from '@/lib/formatters'
import { NotFoundPage } from '@/features/common/StatusPages'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { RelatedPanel } from '@/components/ui/RelatedPanel'
import { Can } from '@/components/ui/Can'
import { Badge, Button, Card, CardContent, CardHeader, Input, Label, Select } from '@/components/ui/primitives'
import type { PersonCategory, VisibilityLevel } from '@/types/domain'

export const PeopleListPage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const { user } = useAuth()
  const { data: db } = useMahalluDb()
  const invalidate = useInvalidateMahallu()
  const [catFilter, setCatFilter] = useUrlParam('category', 'all')
  const [showAdd, setShowAdd] = useState(false)

  const [name, setName] = useState('')
  const [nameMl, setNameMl] = useState('')
  const [category, setCategory] = useState<PersonCategory>('committee')
  const [roleTitle, setRoleTitle] = useState('')
  const [roleTitleMl, setRoleTitleMl] = useState('')
  const [phone, setPhone] = useState('')
  const [visibility, setVisibility] = useState<VisibilityLevel>('members')

  if (!db) return null

  const filtered = db.people
    .filter((p) => catFilter === 'all' || p.category === catFilter)
    .sort((a, b) => Number(b.is_current) - Number(a.is_current) || a.sort_order - b.sort_order)

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !name.trim() || !roleTitle.trim()) return
    try {
      const currentCom = db.committees.find((c) => c.is_current)
      await apiSavePerson(user, {
        member_id: null,
        committee_id: category === 'committee' ? currentCom?.id ?? null : null,
        name: name.trim(),
        name_ml: nameMl.trim() || name.trim(),
        category,
        role_title: roleTitle.trim(),
        role_title_ml: roleTitleMl.trim() || roleTitle.trim(),
        phone: phone.trim() || null,
        phone_visibility: visibility,
        whatsapp: phone.trim() || null,
        email: null,
        term_start: new Date().toISOString().slice(0, 10),
        term_end: null,
        is_current: true,
        sort_order: db.people.length + 1,
        notes: '',
      })
      invalidate()
      setShowAdd(false)
      setName('')
      setNameMl('')
      setRoleTitle('')
      setRoleTitleMl('')
      setPhone('')
      toast.success('Person added to directory')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add person')
    }
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: t('nav.dashboard'), to: '/admin' }, { label: t('nav.people') }]} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.people')}</h1>
          <p className="text-sm text-[#5A6D66]">Committee office bearers, Masjid & Madrasa staff, and emergency services with field-level visibility</p>
        </div>
        <Can action="create" resource="people">
          <Button size="sm" onClick={() => setShowAdd((v) => !v)}>
            <Plus className="w-4 h-4" /> {showAdd ? 'Close' : 'Add Person'}
          </Button>
        </Can>
      </div>

      {showAdd && (
        <Card>
          <CardContent className="p-5">
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3">
                <div><Label>Name (English) *</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
                <div><Label>Name (Malayalam)</Label><Input value={nameMl} onChange={(e) => setNameMl(e.target.value)} /></div>
                <div>
                  <Label>Category</Label>
                  <Select value={category} onChange={(e) => setCategory(e.target.value as PersonCategory)}>
                    <option value="committee">Committee</option>
                    <option value="staff">Staff (Imam / Muezzin / Madrasa)</option>
                    <option value="service">Service (Ambulance / Utility)</option>
                    <option value="other">Other</option>
                  </Select>
                </div>
              </div>
              <div className="grid sm:grid-cols-4 gap-3">
                <div><Label>Role Title (EN) *</Label><Input value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder="e.g. Secretary" required /></div>
                <div><Label>Role Title (ML)</Label><Input value={roleTitleMl} onChange={(e) => setRoleTitleMl(e.target.value)} /></div>
                <div><Label>Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91..." /></div>
                <div>
                  <Label>Phone Visibility</Label>
                  <Select value={visibility} onChange={(e) => setVisibility(e.target.value as VisibilityLevel)}>
                    <option value="public">Public (Everyone)</option>
                    <option value="members">Members Only</option>
                    <option value="private">Private (Committee Only)</option>
                  </Select>
                </div>
              </div>
              <Button type="submit" size="sm">Save Entry</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {(['all', 'committee', 'staff', 'service'] as const).map((cat) => (
          <Button key={cat} size="sm" variant={catFilter === cat ? 'primary' : 'outline'} onClick={() => setCatFilter(cat)} className="capitalize">
            {cat}
          </Button>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FBF8F1] border-b border-[#E7E0D3] text-xs uppercase text-[#5A6D66]">
              <tr>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Phone & Visibility</th>
                <th className="py-3 px-4">Census Link</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAE0]">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-[#FBF8F1]/70">
                  <td className="py-3.5 px-4">
                    <EntityLink type="person" id={p.id} label={lang === 'ml' ? p.name_ml : p.name} />
                    <div className="text-xs text-[#6B7E77]">{lang === 'ml' ? p.name : p.name_ml}</div>
                  </td>
                  <td className="py-3.5 px-4 font-medium text-[#073B33]">
                    {lang === 'ml' ? p.role_title_ml : p.role_title}
                  </td>
                  <td className="py-3.5 px-4 capitalize">
                    <Badge tone={p.category === 'committee' ? 'green' : p.category === 'service' ? 'coral' : 'sky'}>
                      {p.category}
                    </Badge>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="font-mono text-xs">{formatPhoneDisplay(p.phone)}</div>
                    <Badge tone={p.phone_visibility === 'public' ? 'green' : p.phone_visibility === 'members' ? 'violet' : 'neutral'} className="mt-1">
                      <Eye className="w-3 h-3" /> {p.phone_visibility}
                    </Badge>
                  </td>
                  <td className="py-3.5 px-4">
                    {p.member_id ? <EntityLink type="member" id={p.member_id} label="View Member →" /> : <span className="text-xs text-[#7B8D86]">External</span>}
                  </td>
                  <td className="py-3.5 px-4">
                    <Badge tone={p.is_current ? 'green' : 'neutral'}>{p.is_current ? 'Current' : 'Past'}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

export const PersonDetailPage: React.FC = () => {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const { data: db } = useMahalluDb()

  if (!db) return null
  const person = db.people.find((p) => p.id === id)
  if (!person) return <NotFoundPage />

  const linkedMember = person.member_id ? db.members.find((m) => m.id === person.member_id) : null
  const linkedHH = linkedMember ? db.households.find((h) => h.id === linkedMember.household_id) : null
  const committee = person.committee_id ? db.committees.find((c) => c.id === person.committee_id) : null

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { label: t('nav.dashboard'), to: '/admin' },
          { label: t('nav.people'), to: '/admin/people' },
          { label: person.name },
        ]}
      />

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-8">
          <CardHeader>
            <div>
              <div className="flex items-center gap-2">
                <Badge tone="green" className="capitalize">{person.category}</Badge>
                <Badge tone={person.phone_visibility === 'public' ? 'green' : person.phone_visibility === 'members' ? 'violet' : 'neutral'}>
                  Phone: {person.phone_visibility}
                </Badge>
              </div>
              <h1 className="text-2xl font-bold text-[#073B33] mt-1.5">{person.name}</h1>
              <p className="text-sm text-[#0E8A62] font-medium">{person.role_title} ({person.role_title_ml})</p>
            </div>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4 text-sm">
            <div><span className="text-[#6B7E77]">Phone:</span> <strong className="font-mono">{formatPhoneDisplay(person.phone)}</strong></div>
            <div><span className="text-[#6B7E77]">Email:</span> <strong>{person.email ?? '—'}</strong></div>
            <div><span className="text-[#6B7E77]">Term Start:</span> <strong>{formatDate(person.term_start)}</strong></div>
            <div><span className="text-[#6B7E77]">Term End:</span> <strong>{formatDate(person.term_end)}</strong></div>
            {person.notes && <div className="sm:col-span-2"><span className="text-[#6B7E77]">Notes:</span> {person.notes}</div>}
          </CardContent>
        </Card>

        <div className="lg:col-span-4">
          <RelatedPanel
            title={t('common.related')}
            sections={[
              {
                heading: 'Linked Records',
                items: [
                  ...(committee ? [{ label: committee.name, sublabel: 'Committee Term', to: `/admin/committees/${committee.id}` }] : []),
                  ...(linkedMember ? [{ label: linkedMember.full_name, sublabel: 'Census Member', to: `/admin/members/${linkedMember.id}` }] : []),
                  ...(linkedHH ? [{ label: `${linkedHH.house_code} — ${linkedHH.house_name}`, sublabel: 'Household', to: `/admin/households/${linkedHH.id}` }] : []),
                ],
              },
            ]}
          />
        </div>
      </div>
    </div>
  )
}

export const CommitteesListPage: React.FC = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { data: db } = useMahalluDb()
  const invalidate = useInvalidateMahallu()
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('2028-04-01')

  if (!db) return null

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !name.trim()) return
    try {
      await apiSaveCommittee(user, { name: name.trim(), name_ml: name.trim(), start_date: startDate, end_date: null, is_current: false })
      invalidate()
      setName('')
      toast.success('Committee term added')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add committee term')
    }
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: t('nav.dashboard'), to: '/admin' }, { label: t('nav.committees') }]} />
      <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.committees')}</h1>

      <div className="grid md:grid-cols-2 gap-4">
        {db.committees.map((com) => {
          const bearers = db.people.filter((p) => p.committee_id === com.id)
          return (
            <Card key={com.id}>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-[#0E8A62]" />
                  <div>
                    <EntityLink type="committee" id={com.id} label={com.name} className="text-base font-bold" />
                    <div className="text-xs text-[#6B7E77]">{formatDate(com.start_date)} – {formatDate(com.end_date)}</div>
                  </div>
                </div>
                <Badge tone={com.is_current ? 'green' : 'neutral'}>{com.is_current ? 'Current' : 'History'}</Badge>
              </CardHeader>
              <CardContent className="space-y-2">
                {bearers.map((b) => (
                  <div key={b.id} className="flex items-center justify-between text-sm py-1.5 border-b border-[#F5EFE3] last:border-0">
                    <EntityLink type="person" id={b.id} label={b.name} subtle />
                    <Badge tone="neutral">{b.role_title}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Can action="create" resource="committees">
        <Card>
          <CardHeader><h2 className="font-bold text-[#073B33]">Add Committee Term</h2></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[200px]">
                <Label>Term Name</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Committee 2028–2031" required />
              </div>
              <div>
                <Label>Start Date</Label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
              </div>
              <Button type="submit">Add Term</Button>
            </form>
          </CardContent>
        </Card>
      </Can>
    </div>
  )
}

export const CommitteeDetailPage: React.FC = () => {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const { data: db } = useMahalluDb()
  if (!db) return null
  const committee = db.committees.find((c) => c.id === id)
  if (!committee) return <NotFoundPage />
  const bearers = db.people.filter((p) => p.committee_id === committee.id)

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { label: t('nav.dashboard'), to: '/admin' },
          { label: t('nav.committees'), to: '/admin/committees' },
          { label: committee.name },
        ]}
      />
      <Card>
        <CardHeader>
          <div>
            <h1 className="text-2xl font-bold text-[#073B33]">{committee.name}</h1>
            <p className="text-sm text-[#5A6D66]">{formatDate(committee.start_date)} – {formatDate(committee.end_date)}</p>
          </div>
          <Badge tone={committee.is_current ? 'green' : 'neutral'}>{committee.is_current ? 'Current Term' : 'Past Term'}</Badge>
        </CardHeader>
        <CardContent className="divide-y divide-[#F0EAE0]">
          {bearers.map((b) => (
            <div key={b.id} className="py-3.5 flex items-center justify-between gap-3">
              <div>
                <EntityLink type="person" id={b.id} label={b.name} />
                <div className="text-xs text-[#6B7E77]">{b.role_title} ({b.role_title_ml})</div>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono text-[#073B33]">
                <Phone className="w-3.5 h-3.5 text-[#0E8A62]" />
                {formatPhoneDisplay(b.phone)}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
