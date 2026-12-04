import React, { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeftRight, Camera, CheckCircle2, Download, FileText, Minus, Plus, XCircle } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { can } from '@/lib/permissions'
import { formatDate, formatINR } from '@/lib/formatters'
import { exportToExcel } from '@/lib/exportUtils'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { NotFoundPage } from '@/features/common/StatusPages'
import { Badge, Button, Card, CardContent, CardHeader, EmptyState, Input, Label, Select, Textarea } from '@/components/ui/primitives'
import {
  approveTransaction,
  createFundTransfer,
  createTransaction,
  fyRange,
  rejectTransaction,
  uploadBill,
  useFinanceConfig,
  useFinanceInvalidate,
  useFundTransfers,
  useMoneyBook,
  useTransaction,
  useTransactions,
  type TxRow,
} from '@/lib/finance'
import { ErrorBlock, LoadingBlock, NeedsLiveDb, StatCard, Td, Th, useLookups } from './shared'

const statusTone = (s: TxRow['status']) =>
  s === 'approved' ? 'green' : s === 'pending_approval' ? 'gold' : s === 'rejected' ? 'coral' : 'neutral'
const statusLabel = (s: TxRow['status']) =>
  s === 'approved' ? 'Approved' : s === 'pending_approval' ? 'Waiting approval' : s === 'rejected' ? 'Rejected' : 'Draft'

// ---------------------------------------------------------------------------
// /admin/accounts — overview
// ---------------------------------------------------------------------------
export const AccountsOverviewPage: React.FC = () => {
  const { user } = useAuth()
  const { settings } = useLookups()
  const config = useFinanceConfig()
  const fy = fyRange(settings?.fy_start_month ?? 4)
  const today = new Date()
  const monthStart = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`
  const tx = useTransactions({ from: fy.from, to: fy.to })
  const pending = useTransactions({ status: 'pending_approval' })

  const sums = useMemo(() => {
    const rows = (tx.data ?? []).filter((t) => t.status === 'approved')
    const month = rows.filter((t) => t.date >= monthStart)
    const add = (r: TxRow[], type: string) => r.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0)
    return { fyIn: add(rows, 'income'), fyOut: add(rows, 'expense'), mIn: add(month, 'income'), mOut: add(month, 'expense') }
  }, [tx.data, monthStart])

  const accountBalance = (id: string) => {
    const acc = config.data?.accounts.find((a) => a.id === id)
    const rows = (tx.data ?? []).filter((t) => t.status === 'approved' && t.money_account_id === id)
    return (acc?.opening_balance ?? 0) + rows.reduce((s, t) => s + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0), 0)
  }

  return (
    <NeedsLiveDb>
      <div className="space-y-5">
        <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Accounts' }]} />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#073B33]">Mosque Accounts <span className="text-base font-medium text-[#5A6D66]">· വരവ്-ചെലവ് കണക്ക്</span></h1>
            <p className="text-sm text-[#5A6D66]">Financial year {fy.label}</p>
          </div>
          {can(user, 'create', 'accounts') && (
            <div className="flex flex-wrap gap-2">
              <Link to="/admin/accounts/transactions/new?type=income"><Button><Plus className="w-4 h-4" /> Income</Button></Link>
              <Link to="/admin/accounts/transactions/new?type=expense"><Button variant="danger"><Minus className="w-4 h-4" /> Expense</Button></Link>
              <Link to="/admin/accounts/transfers"><Button variant="outline"><ArrowLeftRight className="w-4 h-4" /> Fund transfer</Button></Link>
            </div>
          )}
        </div>

        {config.isLoading || tx.isLoading ? <LoadingBlock /> : config.error ? <ErrorBlock error={config.error} /> : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard label="Income this month" value={formatINR(sums.mIn)} tone="green" to={`/admin/accounts/transactions?type=income&from=${monthStart}`} />
              <StatCard label="Expense this month" value={formatINR(sums.mOut)} tone="coral" to={`/admin/accounts/transactions?type=expense&from=${monthStart}`} />
              <StatCard label={`Income FY ${fy.label}`} value={formatINR(sums.fyIn)} tone="dark" to={`/admin/reports/income-expenditure?from=${fy.from}&to=${fy.to}`} />
              <StatCard label="Waiting approval" value={(pending.data ?? []).length} sub="expenses above the limit" tone="gold" to="/admin/accounts/transactions?status=pending_approval" />
            </div>

            <div className="grid lg:grid-cols-2 gap-5">
              <Card>
                <CardHeader><h2 className="font-bold text-[#073B33]">Funds</h2><Link to="/admin/accounts/transfers" className="text-sm text-[#0E8A62] hover:underline">Transfers →</Link></CardHeader>
                <div className="divide-y divide-[#F0EAE0]">
                  {(config.data?.funds ?? []).map((f) => (
                    <Link key={f.fund_id} to={`/admin/accounts/funds/${f.fund_id}`} className="flex items-center justify-between px-5 py-3.5 hover:bg-[#FBF8F1]">
                      <div>
                        <div className="font-semibold text-[#073B33]">{f.name_en} <span className="text-xs font-normal text-[#6B7E77]">{f.name_ml}</span></div>
                        {f.is_restricted && <Badge tone="coral" className="mt-1">Restricted</Badge>}
                      </div>
                      <div className="text-right font-bold text-[#073B33]">{formatINR(f.current_balance)}</div>
                    </Link>
                  ))}
                </div>
              </Card>
              <Card>
                <CardHeader><h2 className="font-bold text-[#073B33]">Cash & bank</h2></CardHeader>
                <div className="divide-y divide-[#F0EAE0]">
                  {(config.data?.accounts ?? []).map((a) => (
                    <Link key={a.id} to={`/admin/accounts/book/${a.id}`} className="flex items-center justify-between px-5 py-3.5 hover:bg-[#FBF8F1]">
                      <div>
                        <div className="font-semibold text-[#073B33]">{a.name}</div>
                        <div className="text-xs text-[#6B7E77]">{a.type === 'cash' ? 'Cash book' : 'Bank book'} →</div>
                      </div>
                      <div className="text-right font-bold text-[#073B33]">{formatINR(accountBalance(a.id))}</div>
                    </Link>
                  ))}
                </div>
              </Card>
            </div>

            <RecentTransactions rows={(tx.data ?? []).slice(0, 12)} />
          </>
        )}
      </div>
    </NeedsLiveDb>
  )
}

const RecentTransactions: React.FC<{ rows: TxRow[]; title?: string }> = ({ rows, title = 'Latest entries' }) => {
  const config = useFinanceConfig()
  const head = new Map((config.data?.heads ?? []).map((h) => [h.id, h]))
  const fund = new Map((config.data?.funds ?? []).map((f) => [f.fund_id, f]))
  return (
    <Card>
      <CardHeader><h2 className="font-bold text-[#073B33]">{title}</h2><Link to="/admin/accounts/transactions" className="text-sm text-[#0E8A62] hover:underline">All entries →</Link></CardHeader>
      <TxTable rows={rows} head={head} fund={fund} />
    </Card>
  )
}

const TxTable: React.FC<{
  rows: TxRow[]
  head: Map<string, { name_en: string }>
  fund: Map<string, { name_en: string }>
}> = ({ rows, head, fund }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-sm">
      <thead><tr><Th>Date</Th><Th>Voucher</Th><Th>Head</Th><Th>Party / Note</Th><Th>Fund</Th><Th>Bill</Th><Th>Status</Th><Th className="text-right">Amount</Th></tr></thead>
      <tbody>
        {rows.map((t) => (
          <tr key={t.id} className={t.status === 'rejected' ? 'opacity-50' : ''}>
            <Td className="whitespace-nowrap">{formatDate(t.date)}</Td>
            <Td><EntityLink type="transaction" id={t.id} label={t.voucher_no} className="font-mono text-xs" /></Td>
            <Td>{head.get(t.account_head_id)?.name_en ?? '—'}</Td>
            <Td className="max-w-[220px] truncate">{t.party_name || t.description || '—'}</Td>
            <Td><EntityLink type="fund" id={t.fund_id} label={fund.get(t.fund_id)?.name_en ?? '—'} subtle /></Td>
            <Td>{t.bill_url ? <FileText className="w-4 h-4 text-[#0E8A62]" /> : t.source === 'payment' ? <span className="text-xs text-[#6B7E77]">receipt</span> : '—'}</Td>
            <Td><Badge tone={statusTone(t.status)}>{statusLabel(t.status)}</Badge></Td>
            <Td className={`text-right font-semibold whitespace-nowrap ${t.type === 'income' ? 'text-[#0E8A62]' : 'text-[#B43B22]'}`}>
              {t.type === 'income' ? '+' : '−'} {formatINR(t.amount)}
            </Td>
          </tr>
        ))}
        {rows.length === 0 && <tr><Td colSpan={8} className="text-center py-8 text-[#6B7E77]">No entries</Td></tr>}
      </tbody>
    </table>
  </div>
)

// ---------------------------------------------------------------------------
// /admin/accounts/transactions — ledger with filters
// ---------------------------------------------------------------------------
export const TransactionsListPage: React.FC = () => {
  const [params, setParams] = useSearchParams()
  const filters = {
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
    type: params.get('type') || undefined,
    status: params.get('status') || undefined,
    fundId: params.get('fund') || undefined,
    headId: params.get('head') || undefined,
    accountId: params.get('account') || undefined,
  }
  const config = useFinanceConfig()
  const tx = useTransactions(filters)
  const head = new Map((config.data?.heads ?? []).map((h) => [h.id, h]))
  const fund = new Map((config.data?.funds ?? []).map((f) => [f.fund_id, f]))
  const rows = tx.data ?? []
  const approved = rows.filter((r) => r.status === 'approved')
  const inSum = approved.filter((r) => r.type === 'income').reduce((s, r) => s + r.amount, 0)
  const outSum = approved.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0)

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next)
  }

  return (
    <NeedsLiveDb>
      <div className="space-y-5">
        <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Accounts', to: '/admin/accounts' }, { label: 'Entries' }]} />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#073B33]">Income & Expense Entries</h1>
            <p className="text-sm text-[#5A6D66]">{rows.length} entries · In {formatINR(inSum)} · Out {formatINR(outSum)}</p>
          </div>
          <Button
            variant="outline"
            onClick={() =>
              exportToExcel(
                rows.map((t) => ({
                  Date: t.date,
                  Voucher: t.voucher_no,
                  Type: t.type,
                  Head: head.get(t.account_head_id)?.name_en ?? '',
                  Fund: fund.get(t.fund_id)?.name_en ?? '',
                  Party: t.party_name ?? '',
                  Description: t.description ?? '',
                  'Amount (₹)': t.amount,
                  Status: t.status,
                })),
                `accounts-${new Date().toISOString().slice(0, 10)}`,
                'Entries'
              )
            }
          >
            <Download className="w-4 h-4" /> Excel
          </Button>
        </div>

        <Card>
          <CardContent className="grid sm:grid-cols-3 lg:grid-cols-7 gap-3">
            <div><Label>From</Label><Input type="date" value={filters.from ?? ''} onChange={(e) => setParam('from', e.target.value)} /></div>
            <div><Label>To</Label><Input type="date" value={filters.to ?? ''} onChange={(e) => setParam('to', e.target.value)} /></div>
            <div><Label>Type</Label><Select value={filters.type ?? ''} onChange={(e) => setParam('type', e.target.value)}><option value="">All</option><option value="income">Income</option><option value="expense">Expense</option></Select></div>
            <div><Label>Status</Label><Select value={filters.status ?? ''} onChange={(e) => setParam('status', e.target.value)}><option value="">All</option><option value="approved">Approved</option><option value="pending_approval">Waiting approval</option><option value="rejected">Rejected</option></Select></div>
            <div><Label>Head</Label><Select value={filters.headId ?? ''} onChange={(e) => setParam('head', e.target.value)}><option value="">All</option>{(config.data?.heads ?? []).map((h) => <option key={h.id} value={h.id}>{h.name_en}</option>)}</Select></div>
            <div><Label>Fund</Label><Select value={filters.fundId ?? ''} onChange={(e) => setParam('fund', e.target.value)}><option value="">All</option>{(config.data?.funds ?? []).map((f) => <option key={f.fund_id} value={f.fund_id}>{f.name_en}</option>)}</Select></div>
            <div><Label>Cash / bank</Label><Select value={filters.accountId ?? ''} onChange={(e) => setParam('account', e.target.value)}><option value="">All</option>{(config.data?.accounts ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></div>
          </CardContent>
        </Card>

        {tx.isLoading ? <LoadingBlock /> : tx.error ? <ErrorBlock error={tx.error} /> : <Card><TxTable rows={rows} head={head} fund={fund} /></Card>}
      </div>
    </NeedsLiveDb>
  )
}

// ---------------------------------------------------------------------------
// /admin/accounts/transactions/new?type=income|expense
// ---------------------------------------------------------------------------
export const TransactionFormPage: React.FC = () => {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { settings } = useLookups()
  const type = (params.get('type') === 'income' ? 'income' : 'expense') as 'income' | 'expense'
  const config = useFinanceConfig()
  const invalidate = useFinanceInvalidate()
  const heads = (config.data?.heads ?? []).filter((h) => h.type === type && h.is_active)
  const [headId, setHeadId] = useState('')
  const [fundId, setFundId] = useState('')
  const [accountId, setAccountId] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [amount, setAmount] = useState('')
  const [party, setParty] = useState('')
  const [description, setDescription] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  const chosenHead = heads.find((h) => h.id === headId)
  const effectiveFund = fundId || chosenHead?.default_fund_id || ''
  const effectiveAccount = accountId || config.data?.accounts.find((a) => a.type === 'cash')?.id || config.data?.accounts[0]?.id || ''
  const limit = settings?.large_expense_limit ?? 5000

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!headId || !effectiveFund || !effectiveAccount || !(Number(amount) > 0)) {
      toast.error('Fill head, fund, account and amount')
      return
    }
    setSaving(true)
    try {
      const billPath = file ? await uploadBill(file) : null
      const res = await createTransaction({
        type,
        date,
        headId,
        fundId: effectiveFund,
        accountId: effectiveAccount,
        amount: Number(amount),
        partyName: party,
        description,
        billPath,
      })
      invalidate()
      toast.success(res.status === 'pending_approval' ? `${res.voucher_no} saved — waiting for the President's approval` : `${res.voucher_no} saved`)
      navigate(`/admin/accounts/transactions/${res.id}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <NeedsLiveDb>
      <div className="space-y-5 max-w-2xl">
        <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Accounts', to: '/admin/accounts' }, { label: type === 'income' ? 'New income' : 'New expense' }]} />
        <div className="flex gap-2">
          <Link to="/admin/accounts/transactions/new?type=income"><Button variant={type === 'income' ? 'primary' : 'outline'}>Income · വരവ്</Button></Link>
          <Link to="/admin/accounts/transactions/new?type=expense"><Button variant={type === 'expense' ? 'danger' : 'outline'}>Expense · ചെലവ്</Button></Link>
        </div>
        {config.isLoading ? <LoadingBlock /> : (
          <Card>
            <CardContent>
              <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <Label>Head</Label>
                  <Select value={headId} onChange={(e) => { setHeadId(e.target.value); setFundId('') }} required>
                    <option value="">Choose…</option>
                    {heads.map((h) => <option key={h.id} value={h.id}>{h.name_en} · {h.name_ml}</option>)}
                  </Select>
                </div>
                <div><Label>Amount (₹)</Label><Input type="number" inputMode="decimal" min={1} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></div>
                <div><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
                <div>
                  <Label>Fund</Label>
                  <Select value={effectiveFund} onChange={(e) => setFundId(e.target.value)} required>
                    <option value="">Choose…</option>
                    {(config.data?.funds ?? []).map((f) => <option key={f.fund_id} value={f.fund_id}>{f.name_en}{f.is_restricted ? ' (restricted)' : ''}</option>)}
                  </Select>
                </div>
                <div>
                  <Label>{type === 'income' ? 'Received into' : 'Paid from'}</Label>
                  <Select value={effectiveAccount} onChange={(e) => setAccountId(e.target.value)} required>
                    {(config.data?.accounts ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </Select>
                </div>
                <div className="sm:col-span-2"><Label>{type === 'income' ? 'Received from' : 'Paid to'}</Label><Input value={party} onChange={(e) => setParty(e.target.value)} placeholder={type === 'income' ? 'Name' : 'e.g. KSEB, contractor name'} /></div>
                <div className="sm:col-span-2"><Label>Description</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[70px]" /></div>
                <div className="sm:col-span-2">
                  <Label>Bill / receipt photo {type === 'expense' && <span className="text-[#B43B22]">(recommended)</span>}</Label>
                  <label className="flex items-center gap-3 border-2 border-dashed border-[#D8CFC0] rounded-xl px-4 py-4 cursor-pointer hover:bg-[#FBF8F1]">
                    <Camera className="w-5 h-5 text-[#0E8A62]" />
                    <span className="text-sm">{file ? file.name : 'Take a photo or choose a file'}</span>
                    <input type="file" accept="image/*,application/pdf" capture="environment" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                  </label>
                </div>
                {type === 'expense' && Number(amount) > limit && (
                  <div className="sm:col-span-2 text-sm bg-[#E9A93A]/15 text-[#7A5109] rounded-xl px-4 py-3">
                    Above {formatINR(limit)} — this expense will wait for the President's approval before it counts in the accounts.
                  </div>
                )}
                <div className="sm:col-span-2"><Button type="submit" size="lg" disabled={saving}>{saving ? 'Saving…' : 'Save entry'}</Button></div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </NeedsLiveDb>
  )
}

// ---------------------------------------------------------------------------
// /admin/accounts/transactions/:id
// ---------------------------------------------------------------------------
export const TransactionDetailPage: React.FC = () => {
  const { id } = useParams()
  const { user } = useAuth()
  const { user: users } = useLookups()
  const q = useTransaction(id)
  const config = useFinanceConfig()
  const invalidate = useFinanceInvalidate()
  const [reason, setReason] = useState('')

  if (q.isLoading) return <LoadingBlock />
  if (q.error) return <ErrorBlock error={q.error} />
  if (!q.data) return <NotFoundPage />
  const { tx, billSignedUrl } = q.data
  const head = config.data?.heads.find((h) => h.id === tx.account_head_id)
  const fund = config.data?.funds.find((f) => f.fund_id === tx.fund_id)
  const account = config.data?.accounts.find((a) => a.id === tx.money_account_id)
  const isPresident = user?.role === 'super_admin'

  const act = async (fn: () => Promise<void>, msg: string) => {
    try {
      await fn()
      invalidate()
      toast.success(msg)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed')
    }
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Accounts', to: '/admin/accounts' }, { label: 'Entries', to: '/admin/accounts/transactions' }, { label: tx.voucher_no }]} />
      <Card>
        <CardHeader>
          <div>
            <div className="flex gap-2">
              <Badge tone={tx.type === 'income' ? 'green' : 'coral'}>{tx.type === 'income' ? 'Income · വരവ്' : 'Expense · ചെലവ്'}</Badge>
              <Badge tone={statusTone(tx.status)}>{statusLabel(tx.status)}</Badge>
            </div>
            <h1 className="text-xl font-mono font-bold text-[#073B33] mt-1.5">{tx.voucher_no}</h1>
          </div>
          <div className={`text-2xl font-bold ${tx.type === 'income' ? 'text-[#0E8A62]' : 'text-[#B43B22]'}`}>{formatINR(tx.amount)}</div>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-3 text-sm">
          <div><span className="text-[#6B7E77]">Date: </span><strong>{formatDate(tx.date)}</strong></div>
          <div><span className="text-[#6B7E77]">Head: </span><Link className="text-[#0E8A62] hover:underline" to={`/admin/accounts/transactions?head=${tx.account_head_id}`}>{head?.name_en ?? '—'}</Link></div>
          <div><span className="text-[#6B7E77]">Fund: </span><EntityLink type="fund" id={tx.fund_id} label={fund?.name_en ?? '—'} /></div>
          <div><span className="text-[#6B7E77]">{tx.type === 'income' ? 'Into: ' : 'From: '}</span><Link className="text-[#0E8A62] hover:underline" to={`/admin/accounts/book/${tx.money_account_id}`}>{account?.name ?? '—'}</Link></div>
          <div><span className="text-[#6B7E77]">Party: </span>{tx.party_name || '—'}</div>
          <div><span className="text-[#6B7E77]">Entered by: </span>{tx.entered_by ? users.get(tx.entered_by)?.display_name ?? '—' : '—'}</div>
          {tx.approved_by && <div><span className="text-[#6B7E77]">{tx.status === 'rejected' ? 'Rejected by: ' : 'Approved by: '}</span>{users.get(tx.approved_by)?.display_name ?? '—'} · {formatDate(tx.approved_at)}</div>}
          {tx.payment_id && <div><span className="text-[#6B7E77]">From receipt: </span><EntityLink type="payment" id={tx.payment_id} label="Open receipt →" /></div>}
          {tx.description && <div className="sm:col-span-2"><span className="text-[#6B7E77]">Description: </span>{tx.description}</div>}
        </CardContent>
      </Card>

      {billSignedUrl && (
        <Card>
          <CardHeader><h2 className="font-bold text-[#073B33]">Bill</h2><a href={billSignedUrl} target="_blank" rel="noreferrer" className="text-sm text-[#0E8A62] hover:underline">Open full size</a></CardHeader>
          <CardContent>
            {tx.bill_url?.toLowerCase().endsWith('.pdf')
              ? <a href={billSignedUrl} target="_blank" rel="noreferrer" className="text-[#0E8A62] underline">View PDF bill</a>
              : <img src={billSignedUrl} alt="Bill" className="max-h-[480px] rounded-xl border border-[#F0EAE0]" />}
          </CardContent>
        </Card>
      )}

      {tx.status === 'pending_approval' && (
        <Card>
          <CardContent className="space-y-3">
            {isPresident ? (
              <>
                <p className="text-sm text-[#5A6D66]">This expense is above the limit and needs your approval.</p>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => act(() => approveTransaction(tx.id), 'Approved')}><CheckCircle2 className="w-4 h-4" /> Approve</Button>
                  <Input className="max-w-xs" placeholder="Reason to reject" value={reason} onChange={(e) => setReason(e.target.value)} />
                  <Button variant="danger" disabled={!reason.trim()} onClick={() => act(() => rejectTransaction(tx.id, reason), 'Rejected')}><XCircle className="w-4 h-4" /> Reject</Button>
                </div>
              </>
            ) : (
              <p className="text-sm text-[#7A5109]">Waiting for the President's approval.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// /admin/accounts/funds/:id — fund statement
// ---------------------------------------------------------------------------
export const FundDetailPage: React.FC = () => {
  const { id } = useParams()
  const config = useFinanceConfig()
  const tx = useTransactions({ fundId: id })
  const transfers = useFundTransfers()
  const fund = config.data?.funds.find((f) => f.fund_id === id)
  const fundName = (fid: string) => config.data?.funds.find((f) => f.fund_id === fid)?.name_en ?? '—'
  const head = new Map((config.data?.heads ?? []).map((h) => [h.id, h]))
  const fundMap = new Map((config.data?.funds ?? []).map((f) => [f.fund_id, f]))
  if (config.isLoading) return <LoadingBlock />
  if (!fund) return <NotFoundPage />
  const myTransfers = (transfers.data ?? []).filter((t) => t.from_fund_id === id || t.to_fund_id === id)

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Accounts', to: '/admin/accounts' }, { label: fund.name_en }]} />
      <div>
        <h1 className="text-2xl font-bold text-[#073B33]">{fund.name_en} <span className="text-base font-medium text-[#5A6D66]">· {fund.name_ml}</span></h1>
        {fund.is_restricted && <Badge tone="coral" className="mt-1">Restricted — only for its own purpose</Badge>}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatCard label="Opening" value={formatINR(fund.opening_balance)} tone="dark" />
        <StatCard label="Income" value={formatINR(fund.total_income)} tone="green" to={`/admin/accounts/transactions?fund=${fund.fund_id}&type=income`} />
        <StatCard label="Expense" value={formatINR(fund.total_expense)} tone="coral" to={`/admin/accounts/transactions?fund=${fund.fund_id}&type=expense`} />
        <StatCard label="Transfers in / out" value={`${formatINR(fund.transfers_in)} / ${formatINR(fund.transfers_out)}`} tone="violet" />
        <StatCard label="Balance" value={formatINR(fund.current_balance)} tone="gold" />
      </div>
      {myTransfers.length > 0 && (
        <Card>
          <CardHeader><h2 className="font-bold text-[#073B33]">Transfers</h2></CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr><Th>Date</Th><Th>From</Th><Th>To</Th><Th>Reason</Th><Th className="text-right">Amount</Th></tr></thead>
              <tbody>
                {myTransfers.map((t) => (
                  <tr key={t.id}><Td>{formatDate(t.date)}</Td><Td>{fundName(t.from_fund_id)}</Td><Td>{fundName(t.to_fund_id)}</Td><Td>{t.reason}</Td><Td className="text-right font-medium">{formatINR(t.amount)}</Td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Card>
        <CardHeader><h2 className="font-bold text-[#073B33]">Entries</h2></CardHeader>
        {tx.isLoading ? <LoadingBlock /> : <TxTable rows={tx.data ?? []} head={head} fund={fundMap} />}
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// /admin/accounts/book/:accountId — cash book / bank book
// ---------------------------------------------------------------------------
export const MoneyBookPage: React.FC = () => {
  const { accountId } = useParams()
  const [params, setParams] = useSearchParams()
  const from = params.get('from') || ''
  const to = params.get('to') || ''
  const config = useFinanceConfig()
  const book = useMoneyBook(accountId, from || undefined, to || undefined)
  const account = config.data?.accounts.find((a) => a.id === accountId)
  const rows = book.data ?? []

  return (
    <div className="space-y-5">
      <div className="print:hidden">
        <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Accounts', to: '/admin/accounts' }, { label: account?.name ?? 'Book' }]} />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <h1 className="text-2xl font-bold text-[#073B33]">{account?.type === 'cash' ? 'Cash Book' : 'Bank Book'} — {account?.name}</h1>
        <div className="flex flex-wrap gap-2 items-end">
          <div><Label>From</Label><Input type="date" value={from} onChange={(e) => setParams({ ...(e.target.value ? { from: e.target.value } : {}), ...(to ? { to } : {}) })} /></div>
          <div><Label>To</Label><Input type="date" value={to} onChange={(e) => setParams({ ...(from ? { from } : {}), ...(e.target.value ? { to: e.target.value } : {}) })} /></div>
          <Button variant="outline" onClick={() => window.print()}>Print</Button>
          <Button variant="outline" onClick={() => exportToExcel(rows.map((r) => ({ Date: r.date, Voucher: r.voucher_no, Head: r.head_name_en, Party: r.party_name ?? '', 'Receipt (₹)': r.receipt_amount, 'Payment (₹)': r.payment_amount, 'Balance (₹)': r.running_balance })), `book-${account?.name ?? ''}`, 'Book')}><Download className="w-4 h-4" /> Excel</Button>
        </div>
      </div>
      {book.isLoading ? <LoadingBlock /> : book.error ? <ErrorBlock error={book.error} /> : (
        <Card className="print-area">
          <div className="hidden print:block px-5 pt-4 font-bold text-lg">{account?.name} — {account?.type === 'cash' ? 'Cash Book' : 'Bank Book'}</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr><Th>Date</Th><Th>Voucher</Th><Th>Head</Th><Th>Party</Th><Th className="text-right">Receipt</Th><Th className="text-right">Payment</Th><Th className="text-right">Balance</Th></tr></thead>
              <tbody>
                <tr><Td colSpan={6} className="text-[#6B7E77]">Opening balance</Td><Td className="text-right font-medium">{formatINR(account?.opening_balance ?? 0)}</Td></tr>
                {rows.map((r) => (
                  <tr key={r.transaction_id}>
                    <Td className="whitespace-nowrap">{formatDate(r.date)}</Td>
                    <Td><EntityLink type="transaction" id={r.transaction_id} label={r.voucher_no} className="font-mono text-xs" /></Td>
                    <Td>{r.head_name_en}</Td>
                    <Td className="max-w-[200px] truncate">{r.party_name || '—'}</Td>
                    <Td className="text-right text-[#0E8A62]">{r.receipt_amount ? formatINR(r.receipt_amount) : ''}</Td>
                    <Td className="text-right text-[#B43B22]">{r.payment_amount ? formatINR(r.payment_amount) : ''}</Td>
                    <Td className="text-right font-semibold">{formatINR(r.running_balance)}</Td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><Td colSpan={7} className="text-center py-8 text-[#6B7E77]">No entries in this period</Td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// /admin/accounts/transfers
// ---------------------------------------------------------------------------
export const FundTransfersPage: React.FC = () => {
  const { user } = useAuth()
  const config = useFinanceConfig()
  const transfers = useFundTransfers()
  const invalidate = useFinanceInvalidate()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [reason, setReason] = useState('')
  const name = (id: string) => config.data?.funds.find((f) => f.fund_id === id)?.name_en ?? '—'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createFundTransfer(from, to, Number(amount), date, reason)
      invalidate()
      setAmount('')
      setReason('')
      toast.success('Transfer saved')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not transfer')
    }
  }

  return (
    <NeedsLiveDb>
      <div className="space-y-5 max-w-3xl">
        <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Accounts', to: '/admin/accounts' }, { label: 'Fund transfers' }]} />
        <h1 className="text-2xl font-bold text-[#073B33]">Fund Transfers</h1>
        {can(user, 'create', 'accounts') && (
          <Card>
            <CardContent>
              <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
                <div><Label>From fund</Label><Select value={from} onChange={(e) => setFrom(e.target.value)} required><option value="">Choose…</option>{(config.data?.funds ?? []).map((f) => <option key={f.fund_id} value={f.fund_id}>{f.name_en} ({formatINR(f.current_balance)})</option>)}</Select></div>
                <div><Label>To fund</Label><Select value={to} onChange={(e) => setTo(e.target.value)} required><option value="">Choose…</option>{(config.data?.funds ?? []).filter((f) => f.fund_id !== from).map((f) => <option key={f.fund_id} value={f.fund_id}>{f.name_en}</option>)}</Select></div>
                <div><Label>Amount (₹)</Label><Input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} required /></div>
                <div><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
                <div className="sm:col-span-2"><Label>Reason</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} required placeholder="Committee decision / meeting date" /></div>
                <div className="sm:col-span-2"><Button type="submit"><ArrowLeftRight className="w-4 h-4" /> Transfer</Button></div>
              </form>
            </CardContent>
          </Card>
        )}
        <Card>
          {(transfers.data ?? []).length === 0 ? <EmptyState title="No transfers yet" /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr><Th>Date</Th><Th>From</Th><Th>To</Th><Th>Reason</Th><Th className="text-right">Amount</Th></tr></thead>
                <tbody>
                  {(transfers.data ?? []).map((t) => (
                    <tr key={t.id}>
                      <Td>{formatDate(t.date)}</Td>
                      <Td><EntityLink type="fund" id={t.from_fund_id} label={name(t.from_fund_id)} /></Td>
                      <Td><EntityLink type="fund" id={t.to_fund_id} label={name(t.to_fund_id)} /></Td>
                      <Td>{t.reason}</Td>
                      <Td className="text-right font-medium">{formatINR(t.amount)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </NeedsLiveDb>
  )
}
