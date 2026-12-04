import React from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MapPin, Users, Home, ArrowRight } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { useMahalluDb } from '@/lib/queries'
import { getHouseholdStats } from '@/lib/store'
import { formatINR } from '@/lib/formatters'
import { NotFoundPage, NoPermissionPage } from '@/features/common/StatusPages'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { Badge, Card, CardContent, CardHeader } from '@/components/ui/primitives'

export const AreasListPage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const { user } = useAuth()
  const { data: db } = useMahalluDb()

  if (!db) return null

  const areas = db.areas.filter(
    (a) => user?.role !== 'coordinator' || user.area_ids.includes(a.id)
  )

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: t('nav.dashboard'), to: '/admin' }, { label: t('nav.areas') }]} />

      <div>
        <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.areas')}</h1>
        <p className="text-sm text-[#5A6D66]">Mahallu wards, assigned coordinators, households & collection health</p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {areas.map((area) => {
          const areaHH = db.households.filter((h) => h.area_id === area.id && !h.deleted_at)
          const areaIds = new Set(areaHH.map((h) => h.id))
          const memCount = db.members.filter((m) => areaIds.has(m.household_id) && !m.deleted_at).length
          const dues = db.subscription_dues.filter((d) => areaIds.has(d.household_id))
          const exp = dues.reduce((s, d) => s + d.amount, 0)
          const col = dues.reduce((s, d) => s + d.paid_amount, 0)
          const pct = exp > 0 ? Math.round((col / exp) * 100) : 100
          const coords = db.users.filter((u) => u.role === 'coordinator' && u.area_ids.includes(area.id))

          return (
            <Link key={area.id} to={`/admin/areas/${area.id}`} className="group block">
              <Card className="h-full hover:border-[#0E8A62] hover:shadow-md transition-all">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge tone="dark" className="font-mono">{area.code}</Badge>
                    <Badge tone={pct >= 85 ? 'green' : pct >= 70 ? 'gold' : 'coral'}>{pct}% collected</Badge>
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#073B33] group-hover:text-[#0E8A62]">
                      {lang === 'ml' ? area.name_ml : area.name_en}
                    </h2>
                    <p className="text-xs text-[#6B7E77]">{lang === 'ml' ? area.name_en : area.name_ml}</p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-[#4A5E57]">
                    <span className="inline-flex items-center gap-1"><Home className="w-3.5 h-3.5 text-[#0E8A62]" /> {areaHH.length} houses</span>
                    <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5 text-[#2F80ED]" /> {memCount} members</span>
                  </div>
                  <div className="pt-2 border-t border-[#F0EAE0] flex items-center justify-between text-xs text-[#5A6D66]">
                    <span className="truncate">{coords[0]?.display_name ?? 'No coordinator'}</span>
                    <ArrowRight className="w-4 h-4 text-[#0E8A62] shrink-0" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

export const AreaDetailPage: React.FC = () => {
  const { id = '' } = useParams()
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const { user } = useAuth()
  const { data: db } = useMahalluDb()

  if (!db) return null
  const area = db.areas.find((a) => a.id === id)
  if (!area) return <NotFoundPage />
  if (user?.role === 'coordinator' && !user.area_ids.includes(area.id)) return <NoPermissionPage />

  const households = db.households.filter((h) => h.area_id === area.id && !h.deleted_at)
  const hhIds = new Set(households.map((h) => h.id))
  const members = db.members.filter((m) => hhIds.has(m.household_id) && !m.deleted_at)
  const coordinators = db.users.filter((u) => u.role === 'coordinator' && u.area_ids.includes(area.id))
  const dues = db.subscription_dues.filter((d) => hhIds.has(d.household_id))
  const expected = dues.reduce((s, d) => s + d.amount, 0)
  const collected = dues.reduce((s, d) => s + d.paid_amount, 0)
  const pct = expected > 0 ? Math.round((collected / expected) * 100) : 100

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { label: t('nav.dashboard'), to: '/admin' },
          { label: t('nav.areas'), to: '/admin/areas' },
          { label: `${area.code} — ${area.name_en}` },
        ]}
      />

      <Card>
        <CardContent className="p-6 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge tone="dark" className="font-mono">{area.code}</Badge>
              <Badge tone="green">{pct}% collected</Badge>
            </div>
            <h1 className="text-2xl font-bold text-[#073B33]">
              {lang === 'ml' ? area.name_ml : area.name_en}{' '}
              <span className="text-lg font-normal text-[#6B7E77]">({lang === 'ml' ? area.name_en : area.name_ml})</span>
            </h1>
            <p className="text-sm text-[#5A6D66]">{area.description}</p>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="p-3 rounded-xl bg-[#FBF8F1]">
              <div className="text-xl font-bold text-[#073B33]">{households.length}</div>
              <div className="text-xs text-[#6B7E77]">Households</div>
            </div>
            <div className="p-3 rounded-xl bg-[#FBF8F1]">
              <div className="text-xl font-bold text-[#073B33]">{members.length}</div>
              <div className="text-xs text-[#6B7E77]">Members</div>
            </div>
            <div className="p-3 rounded-xl bg-[#FBF8F1]">
              <div className="text-xl font-bold text-[#0E8A62]">{formatINR(collected)}</div>
              <div className="text-xs text-[#6B7E77]">of {formatINR(expected)}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {coordinators.length > 0 && (
        <Card>
          <CardHeader><h2 className="font-bold text-[#073B33]">Area Coordinators</h2></CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {coordinators.map((c) => (
              <div key={c.id} className="px-4 py-2.5 rounded-xl bg-[#FBF8F1] border border-[#E7E0D3] text-sm flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#0E8A62]" />
                <strong>{c.display_name}</strong>
                <span className="text-xs font-mono text-[#6B7E77]">{c.phone}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="overflow-hidden">
        <CardHeader>
          <h2 className="font-bold text-[#073B33]">Households in {area.code}</h2>
          <Link to={`/admin/households?area=${area.id}`} className="text-xs font-semibold text-[#0E8A62] hover:underline">
            Open in Households Table →
          </Link>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FBF8F1] border-b border-[#E7E0D3] text-xs uppercase text-[#5A6D66]">
              <tr>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">House & Head</th>
                <th className="py-3 px-4">Members</th>
                <th className="py-3 px-4">Dues Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAE0]">
              {households.map((h) => {
                const st = getHouseholdStats(db, h.id)
                return (
                  <tr key={h.id} className="hover:bg-[#FBF8F1]/70">
                    <td className="py-3 px-4 font-mono">
                      <EntityLink type="household" id={h.id} label={h.house_code} />
                    </td>
                    <td className="py-3 px-4">
                      <EntityLink type="household" id={h.id} label={h.house_name} subtle />
                      <div className="text-xs text-[#6B7E77]">{st.head?.full_name ?? '—'}</div>
                    </td>
                    <td className="py-3 px-4">{st.membersCount}</td>
                    <td className="py-3 px-4">
                      {st.monthsBehind > 0 ? (
                        <Badge tone="coral">{st.monthsBehind} mo ({formatINR(st.totalDue)})</Badge>
                      ) : (
                        <Badge tone="green">Up to date</Badge>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
