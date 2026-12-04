import React, { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { CalendarPlus, CheckCircle2, Download, MessageCircle, Search, Wallet } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { can } from '@/lib/permissions'
import { formatINR, formatMonthPeriod, formatPhoneDisplay, formatDate } from '@/lib/formatters'
import { exportToExcel } from '@/lib/exportUtils'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { Badge, Button, Card, CardContent, CardHeader, EmptyState, Input, Label, Select, Textarea } from '@/components/ui/primitives'
import {
  addMonths,
  currentPeriod,
  generateDues,
  recordPayment,
  useDues,
  useFinanceInvalidate,
  useHouseholdBalances,
  usePayments,
  waiveDues,
  type PayMethod,
} from '@/lib/finance'
import { ErrorBlock, LoadingBlock, NeedsLiveDb, StatCard, Td, Th, useLookups, waLink } from './shared'

// ---------------------------------------------------------------------------
// /admin/subscriptions — monthly overview by area
// ---------------------------------------------------------------------------
export const SubscriptionsOverviewPage: React.FC = () => {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const period = params.get('period') || currentPeriod()
  const { hh, areas, area } = useLookups()
  const dues = useDues({ period })
  const balances = useHouseholdBalances()
  const monthEnd = (() => { const [y, m] = period.split('-').map(Number); const d = new Date(y, m, 0); return `${y}-${String(m).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })()
  const payments = usePayments({ from: period, to: monthEnd })

  const stats = useMemo(() => {
    const rows = (dues.data ?? []).filter((d) => d.status !== 'waived')
    const expected = rows.reduce((s, d) => s + d.amount, 0)
    const collected = rows.reduce((s, d) => s + d.paid_amount, 0)
    const pendingHouses = rows.filter((d) => d.paid_amount < d.amount).length
    const byArea = new Map<string, { expected: number; collected: number; houses: number; pending: number }>()
    for (const d of rows) {
      const aId = hh.get(d.household_id)?.area_id ?? 'unknown'
      const cur = byArea.get(aId) ?? { expected: 0, collected: 0, houses: 0, pending: 0 }
      cur.expected += d.amount
      cur.collected += d.paid_amount
      cur.houses += 1
      if (d.paid_amount < d.amount) cur.pending += 1
      byArea.set(aId, cur)
    }
    return { expected, collected, pendingHouses, total: rows.length, byArea }
  }, [dues.data, hh])

  const behind = (balances.data ?? []).filter((b) => b.months_behind >= 1)
  const pct = stats.expected > 0 ? Math.round((stats.collected / stats.expected) * 100) : 0

  return (
    <NeedsLiveDb>
      <div className="space-y-5">
        <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Subscriptions' }]} />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#073B33]">Monthly Subscription <span className="text-base font-medium text-[#5A6D66]">· മാസ വരിസംഖ്യ</span></h1>
            <p className="text-sm text-[#5A6D66]">{formatMonthPeriod(period)} — expected, collected and pending by area</p>
          </div>
          <div className="flex flex-wrap gap-2 items-end">
            <div>
              <Label>Month</Label>
              <Input type="month" value={period.slice(0, 7)} onChange={(e) => setParams({ period: `${e.target.value}-01` })} className="w-44" />
            </div>
            {can(user, 'create', 'payments') && (
              <Link to="/admin/subscriptions/record"><Button><Wallet className="w-4 h-4" /> Record Payment</Button></Link>
            )}
            {can(user, 'manage', 'subscriptions') && (
              <Link to="/admin/subscriptions/generate"><Button variant="outline"><CalendarPlus className="w-4 h-4" /> Generate Dues</Button></Link>
            )}
          </div>
        </div>

        {dues.isLoading ? <LoadingBlock /> : dues.error ? <ErrorBlock error={dues.error} /> : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard label="Expected this month" value={formatINR(stats.expected)} sub={`${stats.total} households`} tone="dark" />
              <StatCard label="Collected" value={formatINR(stats.collected)} sub={`${pct}% collected`} tone="green" to={`/admin/payments?from=${period}`} />
              <StatCard label="Pending this month" value={formatINR(stats.expected - stats.collected)} sub={`${stats.pendingHouses} households`} tone="coral" to={`/admin/subscriptions/pending?min=1`} />
              <StatCard label="Behind 3+ months" value={behind.filter((b) => b.months_behind >= 3).length} sub="households" tone="gold" to="/admin/subscriptions/pending?min=3" />
            </div>

            {stats.total === 0 ? (
              <Card>
                <EmptyState
                  icon={<CalendarPlus className="w-6 h-6" />}
                  title={`No dues created for ${formatMonthPeriod(period)} yet`}
                  description="Dues are created automatically on the due day each month. You can also create them now. Make sure the monthly fee is set in Settings → Subscription Rules."
                  action={can(user, 'manage', 'subscriptions') ? <Link to={`/admin/subscriptions/generate?period=${period}`}><Button>Generate dues for this month</Button></Link> : undefined}
                />
              </Card>
            ) : (
              <Card>
                <CardHeader><h2 className="font-bold text-[#073B33]">Collection by area</h2></CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr><Th>Area</Th><Th className="text-right">Households</Th><Th className="text-right">Expected</Th><Th className="text-right">Collected</Th><Th className="text-right">Pending</Th><Th>Progress</Th></tr></thead>
                    <tbody>
                      {areas.map((a) => {
                        const r = stats.byArea.get(a.id)
                        if (!r) return null
                        const p = r.expected ? Math.round((r.collected / r.expected) * 100) : 0
                        return (
                          <tr key={a.id}>
                            <Td><EntityLink type="area" id={a.id} label={`${a.code} — ${a.name_en}`} /></Td>
                            <Td className="text-right">{r.houses}</Td>
                            <Td className="text-right">{formatINR(r.expected)}</Td>
                            <Td className="text-right text-[#0E8A62] font-medium">{formatINR(r.collected)}</Td>
                            <Td className="text-right">
                              <Link className="text-[#B43B22] hover:underline" to={`/admin/subscriptions/pending?area=${a.id}`}>{formatINR(r.expected - r.collected)} ({r.pending})</Link>
                            </Td>
                            <Td className="min-w-[140px]">
                              <div className="h-2.5 rounded-full bg-[#F1ECE1] overflow-hidden"><div className={`h-full ${p >= 80 ? 'bg-[#0E8A62]' : 'bg-[#E9A93A]'}`} style={{ width: `${p}%` }} /></div>
                              <div className="text-xs text-[#6B7E77] mt-1">{p}%</div>
                            </Td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            <Card>
              <CardHeader>
                <h2 className="font-bold text-[#073B33]">Receipts this month</h2>
                <Link to="/admin/payments" className="text-sm text-[#0E8A62] hover:underline">All receipts →</Link>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr><Th>Receipt</Th><Th>Household</Th><Th>Date</Th><Th>Method</Th><Th className="text-right">Amount</Th></tr></thead>
                  <tbody>
                    {(payments.data ?? []).slice(0, 10).map((p) => {
                      const h = p.household_id ? hh.get(p.household_id) : undefined
                      return (
                        <tr key={p.id} className={p.status === 'cancelled' ? 'opacity-50 line-through' : ''}>
                          <Td><EntityLink type="payment" id={p.id} label={p.receipt_no} className="font-mono" /></Td>
                          <Td>{h ? <EntityLink type="household" id={h.id} label={`${h.house_code} ${h.house_name}`} /> : p.payer_name}</Td>
                          <Td>{formatDate(p.paid_at)}</Td>
                          <Td className="uppercase text-xs">{p.method}</Td>
                          <Td className="text-right font-medium">{formatINR(p.amount)}</Td>
                        </tr>
                      )
                    })}
                    {(payments.data ?? []).length === 0 && <tr><Td colSpan={5} className="text-center text-[#6B7E77] py-6">No receipts yet this month</Td></tr>}
                  </tbody>
                </table>
              </div>
            </Card>
            {area.size === 0 && <p className="text-xs text-[#6B7E77]">Tip: add areas in Settings → Areas so collection can be shown by area.</p>}
          </>
        )}
      </div>
    </NeedsLiveDb>
  )
}

// ---------------------------------------------------------------------------
// /admin/subscriptions/pending — defaulters list with reminders
// ---------------------------------------------------------------------------
export const PendingDuesPage: React.FC = () => {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const min = Number(params.get('min') || 1)
  const areaId = params.get('area') || ''
  const q = (params.get('q') || '').toLowerCase()
  const { hh, areas, area, headOf, settings } = useLookups()
  const balances = useHouseholdBalances()

  const rows = useMemo(() => {
    return (balances.data ?? [])
      .filter((b) => b.months_behind >= min)
      .filter((b) => !areaId || b.area_id === areaId)
      .filter((b) => {
        if (!q) return true
        const head = headOf(b.household_id)
        return `${b.house_code} ${b.house_name} ${head?.full_name ?? ''} ${head?.phone ?? ''}`.toLowerCase().includes(q)
      })
      .filter((b) => hh.get(b.household_id)?.status === 'active')
      .sort((a, b) => b.months_behind - a.months_behind || b.total_due - a.total_due)
  }, [balances.data, min, areaId, q, hh, headOf])

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next)
  }

  const reminderText = (houseCode: string, months: number, due: number) =>
    `Assalamu alaikum. ${settings?.name_en ?? 'Mahallu Committee'}: ${houseCode} has ${months} month(s) of subscription pending, total ${formatINR(due)}. ` +
    (settings?.upi_id ? `You can pay by UPI to ${settings.upi_id} or ` : 'Please pay ') +
    'contact your area coordinator. JazakAllah khair.'

  const exportRows = () =>
    exportToExcel(
      rows.map((b) => ({
        House: b.house_code,
        Name: b.house_name,
        Head: headOf(b.household_id)?.full_name ?? '',
        Phone: headOf(b.household_id)?.phone ?? '',
        Area: area.get(b.area_id)?.name_en ?? '',
        'Months behind': b.months_behind,
        'Total due (₹)': b.total_due,
        'Last payment': b.last_payment_at ? formatDate(b.last_payment_at) : '',
      })),
      `pending-subscriptions-${new Date().toISOString().slice(0, 10)}`,
      'Pending'
    )

  return (
    <NeedsLiveDb>
      <div className="space-y-5">
        <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Subscriptions', to: '/admin/subscriptions' }, { label: 'Pending' }]} />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#073B33]">Pending Subscriptions <span className="text-base font-medium text-[#5A6D66]">· കുടിശ്ശിക</span></h1>
            <p className="text-sm text-[#5A6D66]">{rows.length} households · {formatINR(rows.reduce((s, r) => s + r.total_due, 0))} pending</p>
          </div>
          <Button variant="outline" onClick={exportRows}><Download className="w-4 h-4" /> Excel</Button>
        </div>

        <Card>
          <CardContent className="grid sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <Label>Search</Label>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#84948E]" />
                <Input className="pl-9" placeholder="House code, name or phone" value={params.get('q') || ''} onChange={(e) => setParam('q', e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Behind by</Label>
              <Select value={String(min)} onChange={(e) => setParam('min', e.target.value)}>
                <option value="1">1+ months</option>
                <option value="3">3+ months</option>
                <option value="6">6+ months</option>
                <option value="12">12+ months</option>
              </Select>
            </div>
            <div>
              <Label>Area</Label>
              <Select value={areaId} onChange={(e) => setParam('area', e.target.value)}>
                <option value="">All areas</option>
                {areas.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name_en}</option>)}
              </Select>
            </div>
          </CardContent>
        </Card>

        {balances.isLoading ? <LoadingBlock /> : balances.error ? <ErrorBlock error={balances.error} /> : rows.length === 0 ? (
          <Card><EmptyState icon={<CheckCircle2 className="w-6 h-6" />} title="No pending households" description="Everyone in this filter is up to date. Alhamdulillah." /></Card>
        ) : (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr><Th>House</Th><Th>Head / Phone</Th><Th>Area</Th><Th className="text-right">Months</Th><Th className="text-right">Due</Th><Th>Last paid</Th><Th></Th></tr></thead>
                <tbody>
                  {rows.map((b) => {
                    const head = headOf(b.household_id)
                    const link = waLink(head?.phone, reminderText(b.house_code, b.months_behind, b.total_due))
                    return (
                      <tr key={b.household_id}>
                        <Td><EntityLink type="household" id={b.household_id} label={`${b.house_code} ${b.house_name}`} /></Td>
                        <Td>
                          {head ? <EntityLink type="member" id={head.id} label={head.full_name} subtle /> : '—'}
                          <div className="text-xs text-[#6B7E77]">{formatPhoneDisplay(head?.phone)}</div>
                        </Td>
                        <Td>{area.get(b.area_id) ? <EntityLink type="area" id={b.area_id} label={area.get(b.area_id)!.code} subtle /> : '—'}</Td>
                        <Td className="text-right"><Badge tone={b.months_behind >= 6 ? 'coral' : b.months_behind >= 3 ? 'gold' : 'neutral'}>{b.months_behind} mo</Badge></Td>
                        <Td className="text-right font-semibold">{formatINR(b.total_due)}</Td>
                        <Td className="text-xs">{b.last_payment_at ? formatDate(b.last_payment_at) : 'Never'}</Td>
                        <Td>
                          <div className="flex gap-1.5 justify-end">
                            {can(user, 'create', 'payments') && (
                              <Link to={`/admin/subscriptions/record?household=${b.household_id}`}><Button size="sm">Collect</Button></Link>
                            )}
                            {link && (
                              <a href={link} target="_blank" rel="noreferrer"><Button size="sm" variant="outline" title="Open WhatsApp with a polite reminder"><MessageCircle className="w-4 h-4 text-[#25A35A]" /> Remind</Button></a>
                            )}
                          </div>
                        </Td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
        <p className="text-xs text-[#6B7E77]">"Remind" opens WhatsApp on this phone with the message ready to send. Automatic reminders from the Mahallu number come with the WhatsApp module (Phase 3).</p>
      </div>
    </NeedsLiveDb>
  )
}

// ---------------------------------------------------------------------------
// /admin/subscriptions/record — fast payment entry
// ---------------------------------------------------------------------------
export const RecordPaymentPage: React.FC = () => {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const householdId = params.get('household') || ''
  const { db, households, hh, area, headOf } = useLookups()
  const dues = useDues({ householdId: householdId || undefined })
  const invalidate = useFinanceInvalidate()

  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string[] | null>(null)
  const [advance, setAdvance] = useState(0)
  const [method, setMethod] = useState<PayMethod>('cash')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  const isCoordinator = user?.role === 'coordinator'
  const visibleHouseholds = households.filter(
    (h) => h.status === 'active' && (!isCoordinator || user?.area_ids.includes(h.area_id))
  )
  const matches = search.trim().length >= 1
    ? visibleHouseholds.filter((h) => {
        const head = headOf(h.id)
        const text = `${h.house_code} ${h.house_name} ${h.house_name_ml} ${head?.full_name ?? ''} ${head?.phone ?? ''}`.toLowerCase()
        return text.includes(search.trim().toLowerCase())
      }).slice(0, 12)
    : []

  const household = householdId ? hh.get(householdId) : undefined
  const unpaid = (dues.data ?? []).filter((d) => d.status === 'due' || d.status === 'partial')
  const defaultIds = unpaid.filter((d) => d.period <= currentPeriod()).map((d) => d.id)
  const selectedIds = selected ?? defaultIds
  const lastPeriod = (dues.data ?? []).reduce((m, d) => (d.period > m ? d.period : m), '')
  const category = household ? db?.fee_categories.find((f) => f.id === household.fee_category_id) : undefined
  const monthlyFee = !household || category?.is_exempt ? 0 : household.custom_monthly_fee ?? category?.monthly_amount ?? 0
  const advancePeriods = Array.from({ length: advance }, (_, i) => addMonths(lastPeriod || currentPeriod(), i + 1))
  const total =
    unpaid.filter((d) => selectedIds.includes(d.id)).reduce((s, d) => s + (d.amount - d.paid_amount), 0) + advance * monthlyFee

  const pick = (id: string) => {
    setSelected(null)
    setAdvance(0)
    setParams({ household: id })
    setSearch('')
  }

  const toggle = (id: string) => {
    const base = selected ?? defaultIds
    setSelected(base.includes(id) ? base.filter((x) => x !== id) : [...base, id])
  }

  const submit = async () => {
    if (!household) return
    if (total <= 0) {
      toast.error('Select at least one month')
      return
    }
    setSaving(true)
    try {
      const res = await recordPayment({
        householdId: household.id,
        dueIds: selectedIds,
        method,
        reference,
        notes,
        advancePeriods,
      })
      invalidate()
      toast.success(`Receipt ${res.receipt_no} saved — ${formatINR(res.amount)}`)
      navigate(`/admin/payments/${res.payment_id}?new=1`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the payment')
    } finally {
      setSaving(false)
    }
  }

  return (
    <NeedsLiveDb>
      <div className="space-y-5 max-w-3xl">
        <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Subscriptions', to: '/admin/subscriptions' }, { label: 'Record payment' }]} />
        <h1 className="text-2xl font-bold text-[#073B33]">Record Payment <span className="text-base font-medium text-[#5A6D66]">· പണം സ്വീകരിക്കുക</span></h1>

        <Card>
          <CardHeader><h2 className="font-bold text-[#073B33]">1. Household</h2></CardHeader>
          <CardContent className="space-y-3">
            {household ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-lg font-bold text-[#073B33]">{household.house_code} — {household.house_name}</div>
                  <div className="text-sm text-[#5A6D66]">
                    {headOf(household.id)?.full_name ?? 'No head set'} · {area.get(household.area_id)?.name_en ?? ''} · {formatPhoneDisplay(headOf(household.id)?.phone)}
                  </div>
                </div>
                <div className="flex gap-2">
                  <EntityLink type="household" id={household.id} label="Open household →" />
                  <Button size="sm" variant="ghost" onClick={() => setParams({})}>Change</Button>
                </div>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#84948E]" />
                  <Input autoFocus className="pl-9" placeholder="Type house code (PMC-012), name or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <div className="divide-y divide-[#F0EAE0] border border-[#F0EAE0] rounded-xl overflow-hidden empty:hidden">
                  {matches.map((h) => (
                    <button key={h.id} type="button" onClick={() => pick(h.id)} className="w-full text-left px-4 py-3 hover:bg-[#FBF8F1] min-h-[44px]">
                      <div className="font-medium text-[#073B33]">{h.house_code} — {h.house_name}</div>
                      <div className="text-xs text-[#6B7E77]">{headOf(h.id)?.full_name ?? ''} · {formatPhoneDisplay(headOf(h.id)?.phone)}</div>
                    </button>
                  ))}
                </div>
                {isCoordinator && <p className="text-xs text-[#6B7E77]">You can collect cash from households in your areas only.</p>}
              </>
            )}
          </CardContent>
        </Card>

        {household && (
          <>
            <Card>
              <CardHeader>
                <h2 className="font-bold text-[#073B33]">2. Months</h2>
                <span className="text-xs text-[#6B7E77]">Oldest months are paid first</span>
              </CardHeader>
              <CardContent className="space-y-4">
                {dues.isLoading ? <LoadingBlock /> : unpaid.length === 0 ? (
                  <p className="text-sm text-[#0E8A62] font-medium">No pending months. Alhamdulillah — this house is up to date.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {unpaid.map((d) => {
                      const on = selectedIds.includes(d.id)
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => toggle(d.id)}
                          className={`rounded-xl border px-3 py-2.5 text-left min-h-[44px] ${on ? 'bg-[#0E8A62] text-white border-[#0E8A62]' : 'bg-white border-[#D8CFC0]'}`}
                        >
                          <div className="font-semibold text-sm">{formatMonthPeriod(d.period)}</div>
                          <div className="text-xs opacity-90">{formatINR(d.amount - d.paid_amount)}{d.status === 'partial' ? ' (balance)' : ''}</div>
                        </button>
                      )
                    })}
                  </div>
                )}
                {monthlyFee > 0 && (
                  <div className="flex items-center gap-3 pt-2 border-t border-[#F0EAE0]">
                    <Label className="mb-0">Pay in advance</Label>
                    <Select className="w-40" value={String(advance)} onChange={(e) => setAdvance(Number(e.target.value))}>
                      {[0, 1, 2, 3, 6, 12].map((n) => <option key={n} value={n}>{n === 0 ? 'No advance' : `${n} month${n > 1 ? 's' : ''}`}</option>)}
                    </Select>
                    {advance > 0 && <span className="text-xs text-[#6B7E77]">{advancePeriods.map(formatMonthPeriod).join(', ')}</span>}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><h2 className="font-bold text-[#073B33]">3. Payment</h2></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(['cash', 'upi', 'bank'] as PayMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={isCoordinator && m !== 'cash'}
                      onClick={() => setMethod(m)}
                      className={`rounded-xl border px-3 py-3 font-semibold min-h-[44px] disabled:opacity-40 ${method === m ? 'bg-[#073B33] text-white border-[#073B33]' : 'bg-white border-[#D8CFC0]'}`}
                    >
                      {m === 'cash' ? 'Cash' : m === 'upi' ? 'UPI' : 'Bank'}
                    </button>
                  ))}
                </div>
                {method !== 'cash' && (
                  <div><Label>UPI / bank reference (optional)</Label><Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Transaction ID" /></div>
                )}
                <div><Label>Note (optional)</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-[60px]" /></div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F0EAE0]">
                  <div>
                    <div className="text-xs text-[#6B7E77]">Total</div>
                    <div className="text-3xl font-bold text-[#073B33]">{formatINR(total)}</div>
                  </div>
                  <Button size="lg" onClick={submit} disabled={saving || total <= 0}>
                    <CheckCircle2 className="w-5 h-5" /> {saving ? 'Saving…' : 'Save & make receipt'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </NeedsLiveDb>
  )
}

// ---------------------------------------------------------------------------
// /admin/subscriptions/generate — create dues for a month; waive dues
// ---------------------------------------------------------------------------
export const GenerateDuesPage: React.FC = () => {
  const [params] = useSearchParams()
  const [period, setPeriod] = useState((params.get('period') || currentPeriod()).slice(0, 7))
  const [busy, setBusy] = useState(false)
  const invalidate = useFinanceInvalidate()
  const { db } = useLookups()
  const feesSet = (db?.fee_categories ?? []).some((f) => !f.is_exempt && f.monthly_amount > 0)

  const run = async () => {
    setBusy(true)
    try {
      const n = await generateDues(`${period}-01`)
      invalidate()
      toast.success(n > 0 ? `${n} dues created for ${formatMonthPeriod(`${period}-01`)}` : 'Dues already exist for this month — nothing new to create')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not generate dues')
    } finally {
      setBusy(false)
    }
  }

  return (
    <NeedsLiveDb>
      <div className="space-y-5 max-w-3xl">
        <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Subscriptions', to: '/admin/subscriptions' }, { label: 'Generate dues' }]} />
        <h1 className="text-2xl font-bold text-[#073B33]">Generate Monthly Dues</h1>
        {!feesSet && (
          <Card><CardContent className="text-sm text-[#7A5109] bg-[#E9A93A]/15 rounded-2xl">
            The monthly fee is not set yet. Go to <Link className="underline font-medium" to="/admin/settings?tab=fees">Settings → Subscription Rules</Link> and enter the amount for each category first.
          </CardContent></Card>
        )}
        <Card>
          <CardContent className="space-y-4">
            <p className="text-sm text-[#5A6D66]">
              This happens automatically every month on the due day. Use this only to create a missed month. It is safe to run twice — existing dues are not duplicated.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <div><Label>Month</Label><Input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="w-48" /></div>
              <Button onClick={run} disabled={busy}><CalendarPlus className="w-4 h-4" /> {busy ? 'Creating…' : 'Create dues'}</Button>
            </div>
          </CardContent>
        </Card>
        <WaiveDuesCard />
      </div>
    </NeedsLiveDb>
  )
}

const WaiveDuesCard: React.FC = () => {
  const [householdId, setHouseholdId] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [reason, setReason] = useState('')
  const { households } = useLookups()
  const dues = useDues({ householdId: householdId || undefined })
  const invalidate = useFinanceInvalidate()
  const waivable = (dues.data ?? []).filter((d) => d.status === 'due' && d.paid_amount === 0)

  const run = async () => {
    try {
      const n = await waiveDues(picked, reason)
      invalidate()
      setPicked([])
      setReason('')
      toast.success(`${n} month(s) waived`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not waive')
    }
  }

  return (
    <Card>
      <CardHeader><h2 className="font-bold text-[#073B33]">Waive dues (with reason)</h2></CardHeader>
      <CardContent className="space-y-3">
        <div>
          <Label>Household</Label>
          <Select value={householdId} onChange={(e) => { setHouseholdId(e.target.value); setPicked([]) }}>
            <option value="">Choose household</option>
            {households.filter((h) => h.status === 'active').map((h) => <option key={h.id} value={h.id}>{h.house_code} — {h.house_name}</option>)}
          </Select>
        </div>
        {householdId && (
          waivable.length === 0 ? <p className="text-sm text-[#6B7E77]">No unpaid months that can be waived.</p> : (
            <>
              <div className="flex flex-wrap gap-2">
                {waivable.map((d) => (
                  <label key={d.id} className="flex items-center gap-2 border border-[#D8CFC0] rounded-xl px-3 py-2 text-sm">
                    <input type="checkbox" checked={picked.includes(d.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, d.id] : picked.filter((x) => x !== d.id))} />
                    {formatMonthPeriod(d.period)} · {formatINR(d.amount)}
                  </label>
                ))}
              </div>
              <div><Label>Reason</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Committee decision — family hardship" /></div>
              <Button variant="danger" disabled={!picked.length || !reason.trim()} onClick={run}>Waive {picked.length} month(s)</Button>
            </>
          )
        )}
      </CardContent>
    </Card>
  )
}
