// Phase 2 — Subscriptions & Accounts data layer (Supabase only)
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, isSupabaseConfigured } from './supabase'
import { useAuth } from '@/features/auth/AuthContext'

export type DueStatus = 'due' | 'partial' | 'paid' | 'waived'
export type PayMethod = 'cash' | 'upi' | 'bank' | 'online'
export type TxType = 'income' | 'expense' | 'transfer'
export type TxStatus = 'draft' | 'pending_approval' | 'approved' | 'rejected'

export interface DueRow {
  id: string
  household_id: string
  period: string
  amount: number
  paid_amount: number
  status: DueStatus
  waived_reason: string | null
}

export interface PaymentRow {
  id: string
  receipt_no: string
  household_id: string | null
  payer_name: string
  amount: number
  method: PayMethod
  money_account_id: string
  fund_id: string
  purpose: 'subscription' | 'donation' | 'zakat' | 'other'
  reference_no: string | null
  collected_by: string | null
  paid_at: string
  notes: string | null
  status: 'valid' | 'cancelled'
  cancel_reason: string | null
  verify_token: string
}

export interface AllocationRow {
  payment_id: string
  due_id: string
  amount: number
}

export interface TxRow {
  id: string
  voucher_no: string
  type: TxType
  date: string
  account_head_id: string
  fund_id: string
  money_account_id: string
  amount: number
  party_name: string | null
  party_member_id: string | null
  description: string | null
  bill_url: string | null
  source: 'manual' | 'payment'
  payment_id: string | null
  status: TxStatus
  entered_by: string | null
  approved_by: string | null
  approved_at: string | null
  created_at: string
}

export interface FundBalance {
  fund_id: string
  name_en: string
  name_ml: string
  is_restricted: boolean
  opening_balance: number
  total_income: number
  total_expense: number
  transfers_in: number
  transfers_out: number
  current_balance: number
}

export interface MoneyAccountRow {
  id: string
  name: string
  type: 'cash' | 'bank' | 'upi'
  opening_balance: number
  is_active: boolean
}

export interface HeadRow {
  id: string
  type: 'income' | 'expense'
  name_en: string
  name_ml: string
  default_fund_id: string | null
  is_active: boolean
}

export interface FundTransferRow {
  id: string
  from_fund_id: string
  to_fund_id: string
  amount: number
  date: string
  reason: string
  created_at: string
}

export interface BookRow {
  money_account_id: string
  account_name: string
  account_type: string
  transaction_id: string
  voucher_no: string
  date: string
  type: TxType
  amount: number
  party_name: string | null
  description: string | null
  payment_id: string | null
  head_name_en: string
  receipt_amount: number
  payment_amount: number
  running_balance: number
}

export interface HouseholdBalance {
  household_id: string
  house_code: string
  house_name: string
  area_id: string
  months_due: number
  total_due: number
  last_payment_at: string | null
  months_behind: number
}

const num = (v: unknown) => Number(v ?? 0)

function requireDb() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Accounts need the live database. Add the Supabase details to the .env file.')
  }
  return supabase
}

function cleanError(message: string): string {
  // Postgres RAISE messages come through as-is; strip technical prefixes if any
  return message.replace(/^.*?ERROR:\s*/i, '').trim()
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export const financeKeys = {
  all: ['finance'] as const,
}

export function useFinanceInvalidate() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: financeKeys.all })
    qc.invalidateQueries({ queryKey: ['mahallu-db'] })
  }
}

export function useFinanceConfig() {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...financeKeys.all, 'config', user?.id],
    enabled: Boolean(user) && isSupabaseConfigured,
    queryFn: async () => {
      const db = requireDb()
      const [heads, accounts, funds] = await Promise.all([
        db.from('account_heads').select('*').is('deleted_at', null).order('type').order('name_en'),
        db.from('money_accounts').select('*').is('deleted_at', null).order('created_at'),
        db.from('fund_balance_v').select('*'),
      ])
      if (heads.error) throw heads.error
      return {
        heads: (heads.data ?? []).map((h) => ({ ...h })) as HeadRow[],
        accounts: (accounts.data ?? []).map((a) => ({ ...a, opening_balance: num(a.opening_balance) })) as MoneyAccountRow[],
        funds: (funds.data ?? []).map((f) => ({
          ...f,
          opening_balance: num(f.opening_balance),
          total_income: num(f.total_income),
          total_expense: num(f.total_expense),
          transfers_in: num(f.transfers_in),
          transfers_out: num(f.transfers_out),
          current_balance: num(f.current_balance),
        })) as FundBalance[],
      }
    },
  })
}

export function useDues(params: { householdId?: string; period?: string } = {}) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...financeKeys.all, 'dues', user?.id, params],
    enabled: Boolean(user) && isSupabaseConfigured,
    queryFn: async () => {
      const db = requireDb()
      let q = db.from('subscription_dues').select('*').is('deleted_at', null).order('period')
      if (params.householdId) q = q.eq('household_id', params.householdId)
      if (params.period) q = q.eq('period', params.period)
      const { data, error } = await q
      if (error) throw error
      return (data ?? []).map((d) => ({ ...d, amount: num(d.amount), paid_amount: num(d.paid_amount) })) as DueRow[]
    },
  })
}

export function useHouseholdBalances() {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...financeKeys.all, 'balances', user?.id],
    enabled: Boolean(user) && isSupabaseConfigured,
    queryFn: async () => {
      const db = requireDb()
      const { data, error } = await db.from('household_balance_v').select('*')
      if (error) throw error
      return (data ?? []).map((r) => ({
        ...r,
        total_due: num(r.total_due),
        months_due: num(r.months_due),
        months_behind: num(r.months_behind),
      })) as HouseholdBalance[]
    },
  })
}

export function usePayments(params: { householdId?: string; from?: string; to?: string; limit?: number } = {}) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...financeKeys.all, 'payments', user?.id, params],
    enabled: Boolean(user) && isSupabaseConfigured,
    queryFn: async () => {
      const db = requireDb()
      let q = db.from('payments').select('*').is('deleted_at', null).order('paid_at', { ascending: false })
      if (params.householdId) q = q.eq('household_id', params.householdId)
      if (params.from) q = q.gte('paid_at', `${params.from}T00:00:00+05:30`)
      if (params.to) q = q.lte('paid_at', `${params.to}T23:59:59+05:30`)
      q = q.limit(params.limit ?? 1000)
      const { data, error } = await q
      if (error) throw error
      return (data ?? []).map((p) => ({ ...p, amount: num(p.amount) })) as PaymentRow[]
    },
  })
}

export function usePayment(id: string | undefined) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...financeKeys.all, 'payment', user?.id, id],
    enabled: Boolean(user && id) && isSupabaseConfigured,
    queryFn: async () => {
      const db = requireDb()
      const [p, allocs, tx] = await Promise.all([
        db.from('payments').select('*').eq('id', id!).maybeSingle(),
        db.from('payment_allocations').select('payment_id, due_id, amount').eq('payment_id', id!),
        db.from('transactions').select('id, voucher_no, status').eq('payment_id', id!).maybeSingle(),
      ])
      if (p.error) throw p.error
      if (!p.data) return null
      const dueIds = (allocs.data ?? []).map((a) => a.due_id)
      const dues = dueIds.length
        ? await db.from('subscription_dues').select('id, period, amount').in('id', dueIds)
        : { data: [] as Array<{ id: string; period: string; amount: number }> }
      return {
        payment: { ...p.data, amount: num(p.data.amount) } as PaymentRow,
        allocations: (allocs.data ?? []).map((a) => ({ ...a, amount: num(a.amount) })) as AllocationRow[],
        dues: (dues.data ?? []) as Array<{ id: string; period: string; amount: number }>,
        transaction: (tx.data ?? null) as { id: string; voucher_no: string; status: TxStatus } | null,
      }
    },
  })
}

export function useTransactions(params: {
  from?: string
  to?: string
  type?: string
  status?: string
  fundId?: string
  headId?: string
  accountId?: string
} = {}) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...financeKeys.all, 'transactions', user?.id, params],
    enabled: Boolean(user) && isSupabaseConfigured,
    queryFn: async () => {
      const db = requireDb()
      let q = db.from('transactions').select('*').is('deleted_at', null).order('date', { ascending: false }).order('created_at', { ascending: false })
      if (params.from) q = q.gte('date', params.from)
      if (params.to) q = q.lte('date', params.to)
      if (params.type) q = q.eq('type', params.type)
      if (params.status) q = q.eq('status', params.status)
      if (params.fundId) q = q.eq('fund_id', params.fundId)
      if (params.headId) q = q.eq('account_head_id', params.headId)
      if (params.accountId) q = q.eq('money_account_id', params.accountId)
      const { data, error } = await q.limit(2000)
      if (error) throw error
      return (data ?? []).map((t) => ({ ...t, amount: num(t.amount) })) as TxRow[]
    },
  })
}

export function useTransaction(id: string | undefined) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...financeKeys.all, 'transaction', user?.id, id],
    enabled: Boolean(user && id) && isSupabaseConfigured,
    queryFn: async () => {
      const db = requireDb()
      const { data, error } = await db.from('transactions').select('*').eq('id', id!).maybeSingle()
      if (error) throw error
      if (!data) return null
      let billUrl: string | null = null
      if (data.bill_url) {
        const signed = await db.storage.from('private-docs').createSignedUrl(data.bill_url, 600)
        billUrl = signed.data?.signedUrl ?? null
      }
      return { tx: { ...data, amount: num(data.amount) } as TxRow, billSignedUrl: billUrl }
    },
  })
}

export function useMoneyBook(accountId: string | undefined, from?: string, to?: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...financeKeys.all, 'book', user?.id, accountId, from, to],
    enabled: Boolean(user && accountId) && isSupabaseConfigured,
    queryFn: async () => {
      const db = requireDb()
      let q = db.from('money_book_v').select('*').eq('money_account_id', accountId!).order('date').order('voucher_no')
      if (from) q = q.gte('date', from)
      if (to) q = q.lte('date', to)
      const { data, error } = await q
      if (error) throw error
      return (data ?? []).map((r) => ({
        ...r,
        amount: num(r.amount),
        receipt_amount: num(r.receipt_amount),
        payment_amount: num(r.payment_amount),
        running_balance: num(r.running_balance),
      })) as BookRow[]
    },
  })
}

export function useFundTransfers() {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...financeKeys.all, 'transfers', user?.id],
    enabled: Boolean(user) && isSupabaseConfigured,
    queryFn: async () => {
      const db = requireDb()
      const { data, error } = await db.from('fund_transfers').select('*').is('deleted_at', null).order('date', { ascending: false })
      if (error) throw error
      return (data ?? []).map((t) => ({ ...t, amount: num(t.amount) })) as FundTransferRow[]
    },
  })
}

// ---------------------------------------------------------------------------
// Mutations (all go through server-side RPCs that check the caller's role)
// ---------------------------------------------------------------------------

export interface RecordPaymentInput {
  householdId: string | null
  dueIds: string[]
  amount?: number | null
  method: PayMethod
  moneyAccountId?: string | null
  fundId?: string | null
  reference?: string
  notes?: string
  purpose?: PaymentRow['purpose']
  payerName?: string
  advancePeriods?: string[]
}

export async function recordPayment(input: RecordPaymentInput) {
  const db = requireDb()
  const { data, error } = await db.rpc('record_payment', {
    p_household_id: input.householdId,
    p_due_ids: input.dueIds,
    p_amount: input.amount ?? null,
    p_method: input.method,
    p_money_account_id: input.moneyAccountId || null,
    p_fund_id: input.fundId || null,
    p_reference: input.reference || null,
    p_notes: input.notes || null,
    p_purpose: input.purpose ?? 'subscription',
    p_payer_name: input.payerName || null,
    p_advance_periods: input.advancePeriods ?? [],
  })
  if (error) throw new Error(cleanError(error.message))
  return data as { payment_id: string; receipt_no: string; verify_token: string; amount: number; months: string[] }
}

export async function cancelPayment(id: string, reason: string) {
  const db = requireDb()
  const { error } = await db.rpc('cancel_payment', { p_payment_id: id, p_reason: reason })
  if (error) throw new Error(cleanError(error.message))
}

export async function waiveDues(dueIds: string[], reason: string) {
  const db = requireDb()
  const { data, error } = await db.rpc('waive_dues', { p_due_ids: dueIds, p_reason: reason })
  if (error) throw new Error(cleanError(error.message))
  return Number(data ?? 0)
}

export async function generateDues(period: string) {
  const db = requireDb()
  const { data, error } = await db.rpc('generate_monthly_dues', { p_period: period })
  if (error) throw new Error(cleanError(error.message))
  return Number(data ?? 0)
}

export interface CreateTxInput {
  type: 'income' | 'expense'
  date: string
  headId: string
  fundId: string
  accountId: string
  amount: number
  partyName?: string
  description?: string
  billPath?: string | null
}

export async function uploadBill(file: File): Promise<string> {
  const db = requireDb()
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `committee/bills/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`
  const { error } = await db.storage.from('private-docs').upload(path, file, { contentType: file.type || undefined })
  if (error) throw new Error(cleanError(error.message))
  return path
}

export async function createTransaction(input: CreateTxInput) {
  const db = requireDb()
  const { data, error } = await db.rpc('create_transaction', {
    p_type: input.type,
    p_date: input.date,
    p_account_head_id: input.headId,
    p_fund_id: input.fundId,
    p_money_account_id: input.accountId,
    p_amount: input.amount,
    p_party_name: input.partyName || null,
    p_description: input.description || null,
    p_bill_url: input.billPath || null,
    p_party_member_id: null,
  })
  if (error) throw new Error(cleanError(error.message))
  return data as { id: string; voucher_no: string; status: TxStatus }
}

export async function approveTransaction(id: string) {
  const db = requireDb()
  const { error } = await db.rpc('approve_transaction', { p_id: id })
  if (error) throw new Error(cleanError(error.message))
}

export async function rejectTransaction(id: string, reason: string) {
  const db = requireDb()
  const { error } = await db.rpc('reject_transaction', { p_id: id, p_reason: reason })
  if (error) throw new Error(cleanError(error.message))
}

export async function createFundTransfer(from: string, to: string, amount: number, date: string, reason: string) {
  const db = requireDb()
  const { error } = await db.rpc('create_fund_transfer', { p_from: from, p_to: to, p_amount: amount, p_date: date, p_reason: reason })
  if (error) throw new Error(cleanError(error.message))
}

// Config CRUD (RLS allows super_admin / treasurer)
export async function saveFeeCategory(row: { id?: string; name_en: string; name_ml: string; monthly_amount: number; is_exempt: boolean }) {
  const db = requireDb()
  const payload = { name_en: row.name_en, name_ml: row.name_ml, monthly_amount: row.monthly_amount, is_exempt: row.is_exempt }
  const res = row.id
    ? await db.from('fee_categories').update(payload).eq('id', row.id)
    : await db.from('fee_categories').insert(payload)
  if (res.error) throw new Error(cleanError(res.error.message))
  if (row.id) {
    await db.from('fee_category_history').insert({
      fee_category_id: row.id,
      monthly_amount: row.monthly_amount,
      effective_from: new Date().toISOString().slice(0, 10),
    })
  }
}

export async function saveHead(row: { id?: string; type: 'income' | 'expense'; name_en: string; name_ml: string; default_fund_id: string | null; is_active: boolean }) {
  const db = requireDb()
  const { id, ...payload } = row
  const res = id ? await db.from('account_heads').update(payload).eq('id', id) : await db.from('account_heads').insert(payload)
  if (res.error) throw new Error(cleanError(res.error.message))
}

export async function saveFund(row: { id?: string; name_en: string; name_ml: string; is_restricted: boolean; opening_balance: number; opening_date?: string }) {
  const db = requireDb()
  const { id, ...payload } = row
  const res = id ? await db.from('funds').update(payload).eq('id', id) : await db.from('funds').insert(payload)
  if (res.error) throw new Error(cleanError(res.error.message))
}

export async function saveMoneyAccount(row: { id?: string; name: string; type: 'cash' | 'bank' | 'upi'; opening_balance: number; is_active: boolean }) {
  const db = requireDb()
  const { id, ...payload } = row
  const res = id ? await db.from('money_accounts').update(payload).eq('id', id) : await db.from('money_accounts').insert(payload)
  if (res.error) throw new Error(cleanError(res.error.message))
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function currentPeriod(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

export function addMonths(period: string, n: number): string {
  const [y, m] = period.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return currentPeriod(d)
}

export function fyRange(fyStartMonth = 4, today = new Date()): { from: string; to: string; label: string } {
  const y = today.getMonth() + 1 >= fyStartMonth ? today.getFullYear() : today.getFullYear() - 1
  const from = `${y}-${String(fyStartMonth).padStart(2, '0')}-01`
  const end = new Date(y + 1, fyStartMonth - 1, 0)
  const to = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`
  return { from, to, label: `${y}-${String((y + 1) % 100).padStart(2, '0')}` }
}

export function monthsOfFy(fyStartMonth = 4, today = new Date()): string[] {
  const { from } = fyRange(fyStartMonth, today)
  return Array.from({ length: 12 }, (_, i) => addMonths(from, i))
}

const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function twoDigits(n: number): string {
  if (n < 20) return ones[n]
  return `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`
}

// Indian system: crore, lakh, thousand, hundred
export function amountInWords(amount: number): string {
  let n = Math.round(amount)
  if (n === 0) return 'Rupees Zero Only'
  const parts: string[] = []
  const crore = Math.floor(n / 10000000); n %= 10000000
  const lakh = Math.floor(n / 100000); n %= 100000
  const thousand = Math.floor(n / 1000); n %= 1000
  const hundred = Math.floor(n / 100); n %= 100
  if (crore) parts.push(`${twoDigits(crore)} Crore`)
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`)
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`)
  if (hundred) parts.push(`${ones[hundred]} Hundred`)
  if (n) parts.push(twoDigits(n))
  return `Rupees ${parts.join(' ')} Only`
}

export const METHOD_LABEL: Record<PayMethod, string> = {
  cash: 'Cash',
  upi: 'UPI',
  bank: 'Bank',
  online: 'Online',
}
