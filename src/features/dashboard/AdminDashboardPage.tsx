import React, { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Home,
  Users,
  Wallet,
  AlertCircle,
  ClipboardCheck,
  Landmark,
  ArrowUpRight,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts'
import { useAuth } from '@/features/auth/AuthContext'
import { useMahalluDb, useVisibleHouseholds, useVisibleMembers } from '@/lib/queries'
import { getHouseholdStats } from '@/lib/store'
import { formatDate, formatINR, formatIndianNumber } from '@/lib/formatters'
import { EntityLink } from '@/components/ui/EntityLink'
import { Badge, Card, CardContent, CardHeader } from '@/components/ui/primitives'

export const AdminDashboardPage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { data: db } = useMahalluDb()
  const { data: households = [] } = useVisibleHouseholds()
  const { data: members = [] } = useVisibleMembers()
  const navigate = useNavigate()
  const lang = i18n.language === 'en' ? 'en' : 'ml'

  const metrics = useMemo(() => {
    if (!db) return null
    const activeHH = households.filter((h) => h.status === 'active')
    const hhStats = activeHH.map((h) => ({
      household: h,
      ...getHouseholdStats(db, h.id),
    }))
    const pendingHH = hhStats.filter((x) => x.monthsBehind >= 1)
    const totalPendingAmount = pendingHH.reduce((s, x) => s + x.totalDue, 0)

    const currentPeriod = '2026-12-01'
    const visibleIds = new Set(activeHH.map((h) => h.id))
    const monthDues = db.subscription_dues.filter(
      (d) => d.period === currentPeriod && visibleIds.has(d.household_id)
    )
    const expectedMonth = monthDues.reduce((s, d) => s + d.amount, 0)
    const collectedMonth = monthDues.reduce((s, d) => s + d.paid_amount, 0)

    const pendingApprovals = db.change_requests.filter(
      (c) => c.status === 'pending' && visibleIds.has(c.household_id)
    )
    const totalFundBalance = db.funds.reduce((s, f) => s + f.current_balance, 0)

    const areaChart = db.areas
      .filter((a) => user?.role !== 'coordinator' || user.area_ids.includes(a.id))
      .map((a) => {
        const areaHH = activeHH.filter((h) => h.area_id === a.id)
        const areaIds = new Set(areaHH.map((h) => h.id))
        const dues = db.subscription_dues.filter((d) => areaIds.has(d.household_id))
        const exp = dues.reduce((s, d) => s + d.amount, 0)
        const col = dues.reduce((s, d) => s + d.paid_amount, 0)
        const pct = exp > 0 ? Math.round((col / exp) * 100) : 100
        return {
          id: a.id,
          code: a.code,
          name: lang === 'ml' ? a.name_ml : a.name_en,
          pct,
          households: areaHH.length,
        }
      })

    const recentPayments = db.payments
      .filter((p) => !p.household_id || visibleIds.has(p.household_id))
      .sort((a, b) => b.paid_at.localeCompare(a.paid_at))
      .slice(0, 6)

    return {
      activeCount: activeHH.length,
      membersCount: members.length,
      expectedMonth,
      collectedMonth,
      pendingHH,
      totalPendingAmount,
      pendingApprovals,
      totalFundBalance,
      areaChart,
      recentPayments,
    }
  }, [db, households, members, user, lang])

  if (!db || !metrics) return null

  const kpis = [
    {
      label: t('dashboard.activeHouseholds'),
      value: formatIndianNumber(metrics.activeCount),
      sub: `${user?.role === 'coordinator' ? 'Assigned areas' : 'All 8 areas'}`,
      to: '/admin/households?status=active',
      icon: Home,
      accent: 'text-[#0E8A62] bg-[#0E8A62]/10',
    },
    {
      label: t('dashboard.totalMembers'),
      value: formatIndianNumber(metrics.membersCount),
      sub: `${members.filter((m) => m.is_abroad).length} abroad · ${members.filter((m) => m.is_blood_donor).length} donors`,
      to: '/admin/members',
      icon: Users,
      accent: 'text-[#2F80ED] bg-[#2F80ED]/10',
    },
    {
      label: t('dashboard.collectedMonth'),
      value: formatINR(metrics.collectedMonth),
      sub: `of ${formatINR(metrics.expectedMonth)} expected`,
      to: '/admin/subscriptions',
      icon: Wallet,
      accent: 'text-[#073B33] bg-[#073B33]/10',
    },
    {
      label: t('dashboard.pendingHouseholds'),
      value: formatIndianNumber(metrics.pendingHH.length),
      sub: `${formatINR(metrics.totalPendingAmount)} total due`,
      to: '/admin/households?behind=1',
      icon: AlertCircle,
      accent: 'text-[#EF6B4F] bg-[#EF6B4F]/12',
    },
    {
      label: t('dashboard.pendingApprovals'),
      value: formatIndianNumber(metrics.pendingApprovals.length),
      sub: 'Family update queue',
      to: '/admin/approvals',
      icon: ClipboardCheck,
      accent: 'text-[#6D5BD0] bg-[#6D5BD0]/12',
    },
    {
      label: t('dashboard.fundBalance'),
      value: formatINR(metrics.totalFundBalance),
      sub: `${db.funds.length} funds active`,
      to: '/admin/accounts',
      icon: Landmark,
      accent: 'text-[#9E6B0C] bg-[#E9A93A]/20',
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.dashboard')}</h1>
          <p className="text-sm text-[#5A6D66]">
            {lang === 'ml' ? db.settings.name_ml : db.settings.name_en} — Click any metric, bar or row to drill down.
          </p>
        </div>
        {user?.role === 'coordinator' && (
          <Badge tone="sky">
            Area-scoped view: {db.areas.filter((a) => user.area_ids.includes(a.id)).map((a) => a.code).join(', ')}
          </Badge>
        )}
      </div>

      {/* Clickable KPI grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon
          return (
            <Link key={k.label} to={k.to} className="group block">
              <Card className="h-full hover:border-[#0E8A62] hover:shadow-md transition-all">
                <CardContent className="p-5 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-sm text-[#5A6D66] font-medium">{k.label}</div>
                    <div className="text-2xl font-bold text-[#073B33]">{k.value}</div>
                    <div className="text-xs text-[#6B7E77]">{k.sub}</div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${k.accent}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[#9AA8A2] group-hover:text-[#0E8A62]" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

      {/* Chart + Pending Approvals */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <h2 className="font-bold text-[#073B33]">{t('dashboard.areaCollection')} (%)</h2>
              <p className="text-xs text-[#6B7E77]">Click any area bar to inspect its households & collection</p>
            </div>
            <Link to="/admin/areas" className="text-xs font-semibold text-[#0E8A62] hover:underline">
              {t('common.viewAll')}
            </Link>
          </CardHeader>
          <CardContent className="h-72 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.areaChart} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#4A5E57' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#4A5E57' }} unit="%" />
                <Tooltip
                  formatter={(v: number) => [`${v}%`, 'Collected']}
                  labelFormatter={(label) => {
                    const found = metrics.areaChart.find((a) => a.code === label)
                    return found ? `${found.code} — ${found.name} (${found.households} houses)` : label
                  }}
                />
                <Bar
                  dataKey="pct"
                  radius={[8, 8, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    if (entry?.id) navigate(`/admin/areas/${entry.id}`)
                  }}
                >
                  {metrics.areaChart.map((entry) => (
                    <Cell key={entry.id} fill={entry.pct >= 85 ? '#0E8A62' : entry.pct >= 70 ? '#E9A93A' : '#EF6B4F'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <h2 className="font-bold text-[#073B33]">{t('dashboard.pendingApprovals')}</h2>
            <Link to="/admin/approvals" className="text-xs font-semibold text-[#0E8A62] hover:underline">
              {t('common.viewAll')}
            </Link>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-[#F2ECE0]">
            {metrics.pendingApprovals.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#6B7E77]">All requests reviewed!</div>
            ) : (
              metrics.pendingApprovals.slice(0, 5).map((req) => {
                const hh = db.households.find((h) => h.id === req.household_id)
                return (
                  <div key={req.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FBF8F1]">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#073B33] truncate">
                        <EntityLink
                          type="change_request"
                          id={req.id}
                          label={`${hh?.house_code ?? ''} · ${req.action} ${req.entity}`}
                        />
                      </div>
                      <div className="text-xs text-[#6B7E77] truncate">
                        By {req.requested_by_name} · {formatDate(req.created_at)}
                      </div>
                    </div>
                    <Badge tone="gold">Pending</Badge>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Defaulters & Recent Payments */}
      <div className="grid lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <h2 className="font-bold text-[#073B33]">{t('dashboard.topDefaulters')}</h2>
            <Link to="/admin/households?behind=1" className="text-xs font-semibold text-[#0E8A62] hover:underline">
              {t('common.viewAll')}
            </Link>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-[#F2ECE0]">
            {metrics.pendingHH
              .sort((a, b) => b.totalDue - a.totalDue)
              .slice(0, 6)
              .map(({ household, head, monthsBehind, totalDue }) => {
                const area = db.areas.find((a) => a.id === household.area_id)
                return (
                  <div key={household.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <EntityLink
                        type="household"
                        id={household.id}
                        label={`${household.house_code} — ${household.house_name}`}
                      />
                      <div className="text-xs text-[#6B7E77] truncate">
                        {head?.full_name ?? '—'} ·{' '}
                        {area && <EntityLink type="area" id={area.id} label={area.name_en} subtle />}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold text-[#EF6B4F]">{formatINR(totalDue)}</div>
                      <Badge tone="coral">{monthsBehind} mo</Badge>
                    </div>
                  </div>
                )
              })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="font-bold text-[#073B33]">{t('dashboard.recentPayments')}</h2>
            <Link to="/admin/payments" className="text-xs font-semibold text-[#0E8A62] hover:underline">
              {t('common.viewAll')}
            </Link>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-[#F2ECE0]">
            {metrics.recentPayments.map((pay) => (
              <div key={pay.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono text-sm">
                    <EntityLink type="payment" id={pay.id} label={pay.receipt_no} />
                  </div>
                  <div className="text-xs text-[#6B7E77] truncate">
                    {pay.household_id ? (
                      <EntityLink type="household" id={pay.household_id} label={pay.payer_name} subtle />
                    ) : (
                      pay.payer_name
                    )}{' '}
                    · {formatDate(pay.paid_at)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold text-[#0E8A62]">{formatINR(pay.amount)}</div>
                  <Badge tone="neutral" className="uppercase">{pay.method}</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
