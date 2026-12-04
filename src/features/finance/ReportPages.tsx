import React, { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BarChart3, BookOpen, Download, FileSpreadsheet, Printer, Receipt, Users, Wallet } from 'lucide-react'
import { formatDate, formatINR, formatMonthPeriod } from '@/lib/formatters'
import { exportToExcel } from '@/lib/exportUtils'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { Button, Card, CardContent, CardHeader, Input, Label, Select } from '@/components/ui/primitives'
import { fyRange, monthsOfFy, useDues, useFinanceConfig, usePayments, useTransactions } from '@/lib/finance'
import { ErrorBlock, LoadingBlock, NeedsLiveDb, Td, Th, useLookups } from './shared'

const ReportHeader: React.FC<{ title: string; subtitle?: string; onExcel?: () => void; children?: React.ReactNode }> = ({ title, subtitle, onExcel, children }) => {
  const { settings } = useLookups()
  return (
    <>
      <div className="print:hidden">
        <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Reports', to: '/admin/reports' }, { label: title }]} />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-[#073B33]">{title}</h1>
          {subtitle && <p className="text-sm text-[#5A6D66]">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap gap-2 items-end">
          {children}
          <Button variant="outline" onClick={() => window.print()}><Printer className="w-4 h-4" /> Print / PDF</Button>
          {onExcel && <Button variant="outline" onClick={onExcel}><Download className="w-4 h-4" /> Excel</Button>}
        </div>
      </div>
      <div className="hidden print:block border-b-2 border-[#0E8A62] pb-2 mb-3">
        <div className="text-lg font-bold">{settings?.name_ml} · {settings?.name_en}</div>
        <div className="text-sm">{title}{subtitle ? ` — ${subtitle}` : ''}</div>
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// /admin/reports
// ---------------------------------------------------------------------------
export const ReportsHubPage: React.FC = () => {
  const cards = [
    { to: '/admin/reports/income-expenditure', icon: BarChart3, title: 'Income & Expenditure', ml: 'വരവ്-ചെലവ്', desc: 'By head and fund for any period — for the general body meeting.' },
    { to: '/admin/reports/collection', icon: Wallet, title: 'Collection by month & area', ml: 'പിരിവ്', desc: '12-month view of expected, collected and pending per area.' },
    { to: '/admin/subscriptions/pending', icon: Users, title: 'Pending / defaulters', ml: 'കുടിശ്ശിക', desc: 'Households 1, 3, 6, 12+ months behind with phone and reminder.' },
    { to: '/admin/reports/household-statement', icon: FileSpreadsheet, title: 'Household statement', ml: 'വീടിന്റെ കണക്ക്', desc: 'All dues and receipts of one house — print and give to the family.' },
    { to: '/admin/reports/collector', icon: Receipt, title: 'Collector report', ml: 'പിരിച്ചവർ', desc: 'Money collected by each person — for cash reconciliation.' },
    { to: '/admin/accounts', icon: BookOpen, title: 'Cash book, bank book & funds', ml: 'ക്യാഷ് ബുക്ക്', desc: 'Running balance per account and statement per fund.' },
  ]
  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Reports' }]} />
      <h1 className="text-2xl font-bold text-[#073B33]">Reports <span className="text-base font-medium text-[#5A6D66]">· റിപ്പോർട്ടുകൾ</span></h1>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => (
          <Link key={c.to} to={c.to}>
            <Card className="h-full hover:border-[#0E8A62] transition-colors">
              <CardContent className="space-y-2">
                <div className="w-10 h-10 rounded-xl bg-[#0E8A62]/10 text-[#0E8A62] flex items-center justify-center"><c.icon className="w-5 h-5" /></div>
                <div className="font-bold text-[#073B33]">{c.title} <span className="text-xs font-medium text-[#6B7E77]">· {c.ml}</span></div>
                <p className="text-sm text-[#5A6D66]">{c.desc}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
      <p className="text-xs text-[#6B7E77]">Census, WhatsApp and annual general body reports come with the next phases.</p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// /admin/reports/income-expenditure
// ---------------------------------------------------------------------------
export const IncomeExpenditureReport: React.FC = () => {
  const { settings } = useLookups()
  const fy = fyRange(settings?.fy_start_month ?? 4)
  const [params, setParams] = useSearchParams()
  const from = params.get('from') || fy.from
  const to = params.get('to') || fy.to
  const fundId = params.get('fund') || ''
  const config = useFinanceConfig()
  const tx = useTransactions({ from, to, status: 'approved', fundId: fundId || undefined })

  const groups = useMemo(() => {
    const map = new Map<string, { headId: string; name: string; type: 'income' | 'expense'; total: number; count: number }>()
    for (const t of tx.data ?? []) {
      if (t.type === 'transfer') continue
      const h = config.data?.heads.find((x) => x.id === t.account_head_id)
      const cur = map.get(t.account_head_id) ?? { headId: t.account_head_id, name: h?.name_en ?? '—', type: t.type, total: 0, count: 0 }
      cur.total += t.amount
      cur.count += 1
      map.set(t.account_head_id, cur)
    }
    const all = [...map.values()].sort((a, b) => b.total - a.total)
    const income = all.filter((g) => g.type === 'income')
    const expense = all.filter((g) => g.type === 'expense')
    const tIn = income.reduce((s, g) => s + g.total, 0)
    const tOut = expense.reduce((s, g) => s + g.total, 0)
    return { income, expense, tIn, tOut }
  }, [tx.data, config.data])

  const set = (k: string, v: string) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n) }
  const drill = (headId: string) => `/admin/accounts/transactions?head=${headId}&from=${from}&to=${to}&status=approved${fundId ? `&fund=${fundId}` : ''}`

  return (
    <NeedsLiveDb>
      <div className="space-y-5 print-area">
        <ReportHeader
          title="Income & Expenditure"
          subtitle={`${formatDate(from)} – ${formatDate(to)}${fundId ? ` · ${config.data?.funds.find((f) => f.fund_id === fundId)?.name_en ?? ''}` : ' · All funds'}`}
          onExcel={() => exportToExcel([
            ...groups.income.map((g) => ({ Type: 'Income', Head: g.name, Entries: g.count, 'Amount (₹)': g.total })),
            ...groups.expense.map((g) => ({ Type: 'Expense', Head: g.name, Entries: g.count, 'Amount (₹)': g.total })),
            { Type: 'Surplus / Deficit', Head: '', Entries: '', 'Amount (₹)': groups.tIn - groups.tOut },
          ], `income-expenditure-${from}-${to}`, 'I&E')}
        >
          <div><Label>From</Label><Input type="date" value={from} onChange={(e) => set('from', e.target.value)} /></div>
          <div><Label>To</Label><Input type="date" value={to} onChange={(e) => set('to', e.target.value)} /></div>
          <div><Label>Fund</Label><Select value={fundId} onChange={(e) => set('fund', e.target.value)}><option value="">All funds</option>{(config.data?.funds ?? []).map((f) => <option key={f.fund_id} value={f.fund_id}>{f.name_en}</option>)}</Select></div>
        </ReportHeader>
        {tx.isLoading ? <LoadingBlock /> : tx.error ? <ErrorBlock error={tx.error} /> : (
          <div className="grid lg:grid-cols-2 gap-5">
            {(['income', 'expense'] as const).map((type) => {
              const list = type === 'income' ? groups.income : groups.expense
              const total = type === 'income' ? groups.tIn : groups.tOut
              return (
                <Card key={type}>
                  <CardHeader><h2 className={`font-bold ${type === 'income' ? 'text-[#0E8A62]' : 'text-[#B43B22]'}`}>{type === 'income' ? 'Income · വരവ്' : 'Expenditure · ചെലവ്'}</h2></CardHeader>
                  <table className="w-full text-sm">
                    <tbody>
                      {list.map((g) => (
                        <tr key={g.headId}>
                          <Td><Link className="hover:underline text-[#073B33]" to={drill(g.headId)}>{g.name}</Link> <span className="text-xs text-[#6B7E77]">({g.count})</span></Td>
                          <Td className="text-right font-medium">{formatINR(g.total)}</Td>
                        </tr>
                      ))}
                      {list.length === 0 && <tr><Td className="text-[#6B7E77]">Nothing in this period</Td><Td /></tr>}
                      <tr className="bg-[#FBF8F1]"><Td className="font-bold">Total</Td><Td className="text-right font-bold">{formatINR(total)}</Td></tr>
                    </tbody>
                  </table>
                </Card>
              )
            })}
            <Card className="lg:col-span-2">
              <CardContent className="flex items-center justify-between">
                <span className="font-bold text-[#073B33]">{groups.tIn >= groups.tOut ? 'Surplus · മിച്ചം' : 'Deficit · കമ്മി'}</span>
                <span className={`text-2xl font-bold ${groups.tIn >= groups.tOut ? 'text-[#0E8A62]' : 'text-[#B43B22]'}`}>{formatINR(Math.abs(groups.tIn - groups.tOut))}</span>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </NeedsLiveDb>
  )
}

// ---------------------------------------------------------------------------
// /admin/reports/collection — 12 months x area
// ---------------------------------------------------------------------------
export const CollectionReport: React.FC = () => {
  const { settings, hh, areas } = useLookups()
  const months = monthsOfFy(settings?.fy_start_month ?? 4)
  const fy = fyRange(settings?.fy_start_month ?? 4)
  const dues = useDues()

  const grid = useMemo(() => {
    const g = new Map<string, { expected: number; collected: number }>()
    for (const d of dues.data ?? []) {
      if (d.status === 'waived' || d.period < months[0] || d.period > months[11]) continue
      const a = hh.get(d.household_id)?.area_id ?? 'none'
      for (const key of [`${a}|${d.period}`, `all|${d.period}`, `${a}|total`, 'all|total']) {
        const cur = g.get(key) ?? { expected: 0, collected: 0 }
        cur.expected += d.amount
        cur.collected += d.paid_amount
        g.set(key, cur)
      }
    }
    return g
  }, [dues.data, hh, months])

  const cell = (key: string) => {
    const c = grid.get(key)
    if (!c || c.expected === 0) return <span className="text-[#C5BBA9]">—</span>
    const p = Math.round((c.collected / c.expected) * 100)
    return (
      <div className={`rounded-lg px-1.5 py-1 text-center ${p >= 90 ? 'bg-[#0E8A62]/15 text-[#0A6A4B]' : p >= 60 ? 'bg-[#E9A93A]/20 text-[#7A5109]' : 'bg-[#EF6B4F]/15 text-[#B43B22]'}`}>
        <div className="font-semibold">{p}%</div>
        <div className="text-[10px]">{formatINR(c.collected)}</div>
      </div>
    )
  }

  return (
    <NeedsLiveDb>
      <div className="space-y-5 print-area">
        <ReportHeader
          title="Collection by month & area"
          subtitle={`Financial year ${fy.label} · % of expected collected`}
          onExcel={() => exportToExcel(
            [...areas.map((a) => a.id), 'all'].map((aid) => {
              const row: Record<string, unknown> = { Area: aid === 'all' ? 'All areas' : areas.find((a) => a.id === aid)?.name_en }
              for (const m of months) {
                const c = grid.get(`${aid}|${m}`)
                row[formatMonthPeriod(m)] = c ? `${c.collected} / ${c.expected}` : ''
              }
              return row
            }),
            `collection-${fy.label}`,
            'Collection'
          )}
        />
        {dues.isLoading ? <LoadingBlock /> : dues.error ? <ErrorBlock error={dues.error} /> : (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead><tr><Th>Area</Th>{months.map((m) => <Th key={m} className="text-center">{formatDate(m, 'MMM yy')}</Th>)}<Th className="text-center">Year</Th></tr></thead>
                <tbody>
                  {areas.map((a) => (
                    <tr key={a.id}>
                      <Td className="whitespace-nowrap"><EntityLink type="area" id={a.id} label={`${a.code} ${a.name_en}`} /></Td>
                      {months.map((m) => <Td key={m}><Link to={`/admin/subscriptions?period=${m}`}>{cell(`${a.id}|${m}`)}</Link></Td>)}
                      <Td>{cell(`${a.id}|total`)}</Td>
                    </tr>
                  ))}
                  <tr className="bg-[#FBF8F1]">
                    <Td className="font-bold">All areas</Td>
                    {months.map((m) => <Td key={m}>{cell(`all|${m}`)}</Td>)}
                    <Td>{cell('all|total')}</Td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </NeedsLiveDb>
  )
}

// ---------------------------------------------------------------------------
// /admin/reports/household-statement?household=
// ---------------------------------------------------------------------------
export const HouseholdStatementReport: React.FC = () => {
  const [params, setParams] = useSearchParams()
  const householdId = params.get('household') || ''
  const { households, hh, headOf, area } = useLookups()
  const dues = useDues({ householdId: householdId || undefined })
  const payments = usePayments({ householdId: householdId || undefined })
  const h = householdId ? hh.get(householdId) : undefined
  const totalDue = (dues.data ?? []).filter((d) => d.status === 'due' || d.status === 'partial').reduce((s, d) => s + d.amount - d.paid_amount, 0)

  return (
    <NeedsLiveDb>
      <div className="space-y-5 print-area">
        <ReportHeader title="Household statement" subtitle={h ? `${h.house_code} — ${h.house_name}` : 'Choose a household'}>
          <div className="min-w-[240px]">
            <Label>Household</Label>
            <Select value={householdId} onChange={(e) => setParams(e.target.value ? { household: e.target.value } : {})}>
              <option value="">Choose…</option>
              {households.map((x) => <option key={x.id} value={x.id}>{x.house_code} — {x.house_name}</option>)}
            </Select>
          </div>
        </ReportHeader>
        {h && (
          <>
            <Card>
              <CardContent className="grid sm:grid-cols-4 gap-3 text-sm">
                <div><div className="text-[#6B7E77] text-xs">House</div><EntityLink type="household" id={h.id} label={`${h.house_code} ${h.house_name}`} /></div>
                <div><div className="text-[#6B7E77] text-xs">Head</div>{headOf(h.id)?.full_name ?? '—'}</div>
                <div><div className="text-[#6B7E77] text-xs">Area</div>{area.get(h.area_id)?.name_en ?? '—'}</div>
                <div><div className="text-[#6B7E77] text-xs">Pending now</div><span className={`font-bold ${totalDue ? 'text-[#B43B22]' : 'text-[#0E8A62]'}`}>{formatINR(totalDue)}</span></div>
              </CardContent>
            </Card>
            <div className="grid lg:grid-cols-2 gap-5">
              <Card>
                <CardHeader><h2 className="font-bold text-[#073B33]">Months</h2></CardHeader>
                <table className="w-full text-sm">
                  <thead><tr><Th>Month</Th><Th className="text-right">Fee</Th><Th className="text-right">Paid</Th><Th>Status</Th></tr></thead>
                  <tbody>
                    {[...(dues.data ?? [])].reverse().map((d) => (
                      <tr key={d.id}>
                        <Td>{formatMonthPeriod(d.period)}</Td>
                        <Td className="text-right">{formatINR(d.amount)}</Td>
                        <Td className="text-right">{formatINR(d.paid_amount)}</Td>
                        <Td className={d.status === 'paid' ? 'text-[#0E8A62]' : d.status === 'waived' ? 'text-[#6B7E77]' : 'text-[#B43B22]'}>{d.status === 'paid' ? 'Paid' : d.status === 'partial' ? 'Part paid' : d.status === 'waived' ? 'Waived' : 'Pending'}</Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
              <Card>
                <CardHeader><h2 className="font-bold text-[#073B33]">Receipts</h2></CardHeader>
                <table className="w-full text-sm">
                  <thead><tr><Th>Receipt</Th><Th>Date</Th><Th className="text-right">Amount</Th></tr></thead>
                  <tbody>
                    {(payments.data ?? []).map((p) => (
                      <tr key={p.id} className={p.status === 'cancelled' ? 'opacity-50 line-through' : ''}>
                        <Td><EntityLink type="payment" id={p.id} label={p.receipt_no} className="font-mono text-xs" /></Td>
                        <Td>{formatDate(p.paid_at)}</Td>
                        <Td className="text-right">{formatINR(p.amount)}</Td>
                      </tr>
                    ))}
                    {(payments.data ?? []).length === 0 && <tr><Td colSpan={3} className="text-[#6B7E77]">No receipts</Td></tr>}
                  </tbody>
                </table>
              </Card>
            </div>
          </>
        )}
      </div>
    </NeedsLiveDb>
  )
}

// ---------------------------------------------------------------------------
// /admin/reports/collector — cash reconciliation
// ---------------------------------------------------------------------------
export const CollectorReport: React.FC = () => {
  const today = new Date().toISOString().slice(0, 10)
  const [params, setParams] = useSearchParams()
  const from = params.get('from') || today
  const to = params.get('to') || today
  const { user: users } = useLookups()
  const payments = usePayments({ from, to })

  const rows = useMemo(() => {
    const map = new Map<string, { id: string; name: string; cash: number; upi: number; bank: number; count: number }>()
    for (const p of payments.data ?? []) {
      if (p.status !== 'valid') continue
      const id = p.collected_by ?? 'unknown'
      const cur = map.get(id) ?? { id, name: users.get(id)?.display_name ?? 'Unknown', cash: 0, upi: 0, bank: 0, count: 0 }
      if (p.method === 'cash') cur.cash += p.amount
      else if (p.method === 'upi') cur.upi += p.amount
      else cur.bank += p.amount
      cur.count += 1
      map.set(id, cur)
    }
    return [...map.values()].sort((a, b) => b.cash - a.cash)
  }, [payments.data, users])

  return (
    <NeedsLiveDb>
      <div className="space-y-5 print-area">
        <ReportHeader
          title="Collector report"
          subtitle={`${formatDate(from)} – ${formatDate(to)} · cash each person must hand over`}
          onExcel={() => exportToExcel(rows.map((r) => ({ Collector: r.name, Receipts: r.count, 'Cash (₹)': r.cash, 'UPI (₹)': r.upi, 'Bank (₹)': r.bank })), `collector-${from}-${to}`, 'Collectors')}
        >
          <div><Label>From</Label><Input type="date" value={from} onChange={(e) => setParams({ from: e.target.value, to })} /></div>
          <div><Label>To</Label><Input type="date" value={to} onChange={(e) => setParams({ from, to: e.target.value })} /></div>
        </ReportHeader>
        {payments.isLoading ? <LoadingBlock /> : (
          <Card>
            <table className="w-full text-sm">
              <thead><tr><Th>Collected by</Th><Th className="text-right">Receipts</Th><Th className="text-right">Cash</Th><Th className="text-right">UPI</Th><Th className="text-right">Bank</Th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <Td><Link className="text-[#0E8A62] hover:underline" to={`/admin/payments?collector=${r.id}&from=${from}&to=${to}`}>{r.name}</Link></Td>
                    <Td className="text-right">{r.count}</Td>
                    <Td className="text-right font-bold">{formatINR(r.cash)}</Td>
                    <Td className="text-right">{formatINR(r.upi)}</Td>
                    <Td className="text-right">{formatINR(r.bank)}</Td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><Td colSpan={5} className="text-center py-8 text-[#6B7E77]">No collections in this period</Td></tr>}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </NeedsLiveDb>
  )
}
