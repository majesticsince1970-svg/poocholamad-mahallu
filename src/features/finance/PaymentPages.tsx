import React, { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Ban, Download, MessageCircle, Printer, Search, Wallet } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { can } from '@/lib/permissions'
import { formatDate, formatDateTime, formatINR, formatMonthPeriod } from '@/lib/formatters'
import { exportToExcel } from '@/lib/exportUtils'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { NotFoundPage } from '@/features/common/StatusPages'
import { Badge, Button, Card, CardContent, CardHeader, Input, Label, Select } from '@/components/ui/primitives'
import {
  amountInWords,
  cancelPayment,
  METHOD_LABEL,
  useFinanceInvalidate,
  usePayment,
  usePayments,
  type PaymentRow,
} from '@/lib/finance'
import { ErrorBlock, LoadingBlock, NeedsLiveDb, QrSvg, Td, Th, useLookups, waLink } from './shared'

// ---------------------------------------------------------------------------
// Printable receipt (used by admin and by the family app)
// ---------------------------------------------------------------------------
export const ReceiptView: React.FC<{
  payment: PaymentRow
  months: string[]
  houseLabel?: string
  collectorName?: string
}> = ({ payment, months, houseLabel, collectorName }) => {
  const { settings } = useLookups()
  const verifyUrl = `${window.location.origin}/verify/${payment.verify_token}`
  const cancelled = payment.status === 'cancelled'
  return (
    <div className="receipt-print bg-white rounded-2xl border-2 border-[#0E8A62] p-5 sm:p-7 relative overflow-hidden">
      {cancelled && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="text-6xl font-black text-[#EF6B4F]/25 -rotate-12 tracking-widest">CANCELLED</span>
        </div>
      )}
      <div className="flex items-start justify-between gap-4 border-b-2 border-[#0E8A62]/30 pb-4">
        <div>
          <div className="text-lg sm:text-xl font-bold text-[#073B33]">{settings?.name_ml || 'പൂച്ചോലമാട് മഹല്ല് കമ്മിറ്റി'}</div>
          <div className="text-sm font-semibold text-[#0E8A62]">{settings?.name_en || 'Poocholamad Mahallu Committee'}</div>
          {(settings?.address_en || settings?.registration_no) && (
            <div className="text-xs text-[#5A6D66] mt-1">
              {settings?.address_en}{settings?.registration_no ? ` · Reg. No. ${settings.registration_no}` : ''}
            </div>
          )}
        </div>
        <div className="text-right shrink-0">
          <div className="text-xs uppercase tracking-wider text-[#6B7E77]">Receipt · രസീത്</div>
          <div className="font-mono font-bold text-[#073B33]">{payment.receipt_no}</div>
          <div className="text-xs text-[#6B7E77]">{formatDateTime(payment.paid_at)}</div>
        </div>
      </div>

      <div className="grid sm:grid-cols-[1fr_auto] gap-5 pt-4">
        <div className="space-y-2.5 text-sm">
          <Row label="Received from · സ്വീകരിച്ചത്" value={payment.payer_name} />
          {houseLabel && <Row label="House · വീട്" value={houseLabel} />}
          <Row label="Towards · വിഷയം" value={payment.purpose === 'subscription' ? 'Monthly subscription (വരിസംഖ്യ)' : payment.purpose === 'zakat' ? 'Zakat' : payment.purpose === 'donation' ? 'Donation (സംഭാവന)' : 'Other'} />
          {months.length > 0 && <Row label="Months · മാസങ്ങൾ" value={months.join(', ')} />}
          <Row label="Paid by" value={`${METHOD_LABEL[payment.method]}${payment.reference_no ? ` · Ref ${payment.reference_no}` : ''}`} />
          {collectorName && <Row label="Collected by" value={collectorName} />}
          <div className="pt-3 mt-1 border-t border-[#F0EAE0]">
            <div className="text-3xl font-bold text-[#073B33]">{formatINR(payment.amount)}</div>
            <div className="text-xs text-[#5A6D66] italic">{amountInWords(payment.amount)}</div>
          </div>
          {cancelled && payment.cancel_reason && (
            <div className="text-xs text-[#B43B22]">Cancelled: {payment.cancel_reason}</div>
          )}
        </div>
        <div className="flex flex-col items-center gap-1">
          <QrSvg value={verifyUrl} size={108} />
          <div className="text-[10px] text-[#6B7E77] text-center max-w-[120px]">Scan to verify this receipt</div>
        </div>
      </div>
      <div className="text-[11px] text-[#6B7E77] pt-4 mt-4 border-t border-dashed border-[#D8CFC0] flex justify-between">
        <span>JazakAllah khair · ജസാകല്ലാഹു ഖൈർ</span>
        <span>Computer-generated receipt</span>
      </div>
    </div>
  )
}

const Row: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="grid grid-cols-[150px_1fr] gap-2">
    <span className="text-[#6B7E77] text-xs pt-0.5">{label}</span>
    <span className="font-medium text-[#0E241E]">{value}</span>
  </div>
)

// ---------------------------------------------------------------------------
// /admin/payments/:id
// ---------------------------------------------------------------------------
export const PaymentDetailPage: React.FC = () => {
  const { id } = useParams()
  const { user } = useAuth()
  const { hh, user: users, headOf, settings } = useLookups()
  const q = usePayment(id)
  const invalidate = useFinanceInvalidate()
  const [reason, setReason] = useState('')
  const [showCancel, setShowCancel] = useState(false)

  if (q.isLoading) return <LoadingBlock />
  if (q.error) return <ErrorBlock error={q.error} />
  if (!q.data) return <NotFoundPage />

  const { payment, dues, transaction } = q.data
  const months = [...dues].sort((a, b) => a.period.localeCompare(b.period)).map((d) => formatMonthPeriod(d.period))
  const house = payment.household_id ? hh.get(payment.household_id) : undefined
  const head = payment.household_id ? headOf(payment.household_id) : undefined
  const collector = payment.collected_by ? users.get(payment.collected_by)?.display_name : undefined

  const shareText =
    `${settings?.name_en ?? 'Mahallu Committee'} — Receipt ${payment.receipt_no}\n` +
    `Received ${formatINR(payment.amount)} from ${payment.payer_name}${house ? ` (${house.house_code})` : ''}` +
    `${months.length ? ` for ${months.join(', ')}` : ''}.\n` +
    `Verify: ${window.location.origin}/verify/${payment.verify_token}\nJazakAllah khair.`
  const wa = waLink(head?.phone, shareText)

  const doCancel = async () => {
    try {
      await cancelPayment(payment.id, reason)
      invalidate()
      setShowCancel(false)
      toast.success('Receipt cancelled. The months are pending again.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not cancel')
    }
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="print:hidden">
        <Breadcrumbs
          items={[
            { label: 'Dashboard', to: '/admin' },
            ...(house ? [{ label: `${house.house_code} ${house.house_name}`, to: `/admin/households/${house.id}` }] : [{ label: 'Receipts', to: '/admin/payments' }]),
            { label: payment.receipt_no },
          ]}
        />
      </div>

      <ReceiptView payment={payment} months={months} houseLabel={house ? `${house.house_code} — ${house.house_name}` : undefined} collectorName={collector} />

      <div className="flex flex-wrap gap-2 print:hidden">
        <Button onClick={() => window.print()}><Printer className="w-4 h-4" /> Print / Save PDF</Button>
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer"><Button variant="outline"><MessageCircle className="w-4 h-4 text-[#25A35A]" /> Send on WhatsApp</Button></a>
        )}
        {can(user, 'create', 'payments') && (
          <Link to="/admin/subscriptions/record"><Button variant="outline"><Wallet className="w-4 h-4" /> Next payment</Button></Link>
        )}
        {payment.status === 'valid' && can(user, 'delete', 'payments') && (
          <Button variant="ghost" className="text-[#B43B22]" onClick={() => setShowCancel(!showCancel)}><Ban className="w-4 h-4" /> Cancel receipt</Button>
        )}
      </div>

      {showCancel && (
        <Card className="print:hidden">
          <CardContent className="space-y-3">
            <p className="text-sm text-[#5A6D66]">Cancelling puts these months back as pending and reverses the income entry. The receipt number stays in the register as cancelled.</p>
            <div><Label>Reason</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Wrong household selected" /></div>
            <Button variant="danger" disabled={!reason.trim()} onClick={doCancel}>Confirm cancel</Button>
          </CardContent>
        </Card>
      )}

      <Card className="print:hidden">
        <CardHeader><h2 className="font-bold text-[#073B33]">Linked records</h2></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-3 text-sm">
          <div><span className="text-[#6B7E77]">Household: </span>{house ? <EntityLink type="household" id={house.id} label={`${house.house_code} ${house.house_name}`} /> : '—'}</div>
          <div><span className="text-[#6B7E77]">Head: </span>{head ? <EntityLink type="member" id={head.id} label={head.full_name} /> : '—'}</div>
          <div><span className="text-[#6B7E77]">Ledger entry: </span>{transaction ? <EntityLink type="transaction" id={transaction.id} label={transaction.voucher_no} /> : '—'}</div>
          <div><span className="text-[#6B7E77]">Public check: </span><Link className="text-[#0E8A62] hover:underline" to={`/verify/${payment.verify_token}`}>Verify page</Link></div>
        </CardContent>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// /admin/payments — receipts register
// ---------------------------------------------------------------------------
export const PaymentsListPage: React.FC = () => {
  const [params, setParams] = useSearchParams()
  const from = params.get('from') || ''
  const to = params.get('to') || ''
  const method = params.get('method') || ''
  const status = params.get('status') || ''
  const collector = params.get('collector') || ''
  const q = (params.get('q') || '').toLowerCase()
  const { hh, user: users, users: userList } = useLookups()
  const payments = usePayments({ from: from || undefined, to: to || undefined })

  const rows = useMemo(
    () =>
      (payments.data ?? [])
        .filter((p) => !method || p.method === method)
        .filter((p) => !status || p.status === status)
        .filter((p) => !collector || p.collected_by === collector)
        .filter((p) => {
          if (!q) return true
          const h = p.household_id ? hh.get(p.household_id) : undefined
          return `${p.receipt_no} ${p.payer_name} ${h?.house_code ?? ''} ${h?.house_name ?? ''}`.toLowerCase().includes(q)
        }),
    [payments.data, method, status, collector, q, hh]
  )
  const total = rows.filter((r) => r.status === 'valid').reduce((s, r) => s + r.amount, 0)

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next)
  }

  return (
    <NeedsLiveDb>
      <div className="space-y-5">
        <Breadcrumbs items={[{ label: 'Dashboard', to: '/admin' }, { label: 'Receipts' }]} />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#073B33]">Receipts Register <span className="text-base font-medium text-[#5A6D66]">· രസീതുകൾ</span></h1>
            <p className="text-sm text-[#5A6D66]">{rows.length} receipts · {formatINR(total)} valid</p>
          </div>
          <Button
            variant="outline"
            onClick={() =>
              exportToExcel(
                rows.map((p) => ({
                  Receipt: p.receipt_no,
                  Date: formatDate(p.paid_at),
                  House: p.household_id ? hh.get(p.household_id)?.house_code ?? '' : '',
                  Payer: p.payer_name,
                  Purpose: p.purpose,
                  Method: p.method,
                  Reference: p.reference_no ?? '',
                  'Amount (₹)': p.amount,
                  Status: p.status,
                  'Collected by': p.collected_by ? users.get(p.collected_by)?.display_name ?? '' : '',
                })),
                `receipts-${new Date().toISOString().slice(0, 10)}`,
                'Receipts'
              )
            }
          >
            <Download className="w-4 h-4" /> Excel
          </Button>
        </div>

        <Card>
          <CardContent className="grid sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="sm:col-span-3 lg:col-span-2">
              <Label>Search</Label>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#84948E]" />
                <Input className="pl-9" placeholder="Receipt no, name or house" value={params.get('q') || ''} onChange={(e) => setParam('q', e.target.value)} />
              </div>
            </div>
            <div><Label>From</Label><Input type="date" value={from} onChange={(e) => setParam('from', e.target.value)} /></div>
            <div><Label>To</Label><Input type="date" value={to} onChange={(e) => setParam('to', e.target.value)} /></div>
            <div>
              <Label>Method</Label>
              <Select value={method} onChange={(e) => setParam('method', e.target.value)}>
                <option value="">All</option><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank">Bank</option><option value="online">Online</option>
              </Select>
            </div>
            <div>
              <Label>Collected by</Label>
              <Select value={collector} onChange={(e) => setParam('collector', e.target.value)}>
                <option value="">Anyone</option>
                {userList.filter((u) => u.role !== 'household').map((u) => <option key={u.id} value={u.id}>{u.display_name}</option>)}
              </Select>
            </div>
            <div className="lg:col-span-6 flex gap-2">
              {['', 'valid', 'cancelled'].map((s) => (
                <button key={s} onClick={() => setParam('status', s)} className={`px-3 py-1.5 rounded-full text-sm border ${status === s ? 'bg-[#073B33] text-white border-[#073B33]' : 'border-[#D8CFC0]'}`}>
                  {s === '' ? 'All' : s === 'valid' ? 'Valid' : 'Cancelled'}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {payments.isLoading ? <LoadingBlock /> : payments.error ? <ErrorBlock error={payments.error} /> : (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr><Th>Receipt</Th><Th>Date</Th><Th>House / Payer</Th><Th>Purpose</Th><Th>Method</Th><Th>Collected by</Th><Th className="text-right">Amount</Th></tr></thead>
                <tbody>
                  {rows.map((p) => {
                    const h = p.household_id ? hh.get(p.household_id) : undefined
                    return (
                      <tr key={p.id} className={p.status === 'cancelled' ? 'opacity-50' : ''}>
                        <Td><EntityLink type="payment" id={p.id} label={p.receipt_no} className="font-mono" />{p.status === 'cancelled' && <Badge tone="coral" className="ml-2">Cancelled</Badge>}</Td>
                        <Td className="whitespace-nowrap">{formatDate(p.paid_at)}</Td>
                        <Td>{h ? <EntityLink type="household" id={h.id} label={`${h.house_code} ${h.house_name}`} /> : p.payer_name}</Td>
                        <Td className="capitalize">{p.purpose}</Td>
                        <Td className="uppercase text-xs">{p.method}</Td>
                        <Td className="text-xs">{p.collected_by ? users.get(p.collected_by)?.display_name ?? '—' : '—'}</Td>
                        <Td className="text-right font-semibold">{formatINR(p.amount)}</Td>
                      </tr>
                    )
                  })}
                  {rows.length === 0 && <tr><Td colSpan={7} className="text-center py-8 text-[#6B7E77]">No receipts match these filters</Td></tr>}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </NeedsLiveDb>
  )
}
