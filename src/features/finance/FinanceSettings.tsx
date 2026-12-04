import React, { useState } from 'react'
import { toast } from 'sonner'
import { Plus, Save } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { can } from '@/lib/permissions'
import { isSupabaseConfigured } from '@/lib/supabase'
import { formatINR } from '@/lib/formatters'
import { Badge, Button, Card, CardContent, CardHeader, Input, Select } from '@/components/ui/primitives'
import {
  saveFeeCategory,
  saveFund,
  saveHead,
  saveMoneyAccount,
  useFinanceConfig,
  useFinanceInvalidate,
} from '@/lib/finance'
import { useLookups } from './shared'

const run = async (fn: () => Promise<void>, invalidate: () => void, ok: string) => {
  try {
    await fn()
    invalidate()
    toast.success(ok)
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Could not save')
  }
}

// ---------------------------------------------------------------------------
// Fee categories — editable monthly amount
// ---------------------------------------------------------------------------
export const FeeCategoriesEditor: React.FC = () => {
  const { user } = useAuth()
  const { db } = useLookups()
  const invalidate = useFinanceInvalidate()
  const editable = can(user, 'edit', 'settings_finance') && isSupabaseConfigured
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [n, setN] = useState({ en: '', ml: '', amt: '' })
  const cats = db?.fee_categories ?? []
  const notSet = cats.some((c) => !c.is_exempt && c.monthly_amount === 0)

  return (
    <Card>
      <CardHeader>
        <h2 className="font-bold text-[#073B33]">Monthly fee by category</h2>
        {notSet && <Badge tone="gold">Set the amount before dues are created</Badge>}
      </CardHeader>
      <div className="divide-y divide-[#F0EAE0]">
        {cats.map((c) => (
          <div key={c.id} className="px-5 py-3 flex flex-wrap items-center gap-3 justify-between">
            <div>
              <div className="font-semibold text-[#073B33]">{c.name_en} <span className="text-xs font-normal text-[#6B7E77]">{c.name_ml}</span></div>
              {c.is_exempt && <Badge tone="neutral" className="mt-1">Exempt — no dues</Badge>}
            </div>
            {!c.is_exempt && (
              editable ? (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-[#6B7E77]">₹</span>
                  <Input
                    type="number"
                    min={0}
                    className="w-28"
                    value={drafts[c.id] ?? String(c.monthly_amount)}
                    onChange={(e) => setDrafts({ ...drafts, [c.id]: e.target.value })}
                  />
                  <span className="text-sm text-[#6B7E77]">/ month</span>
                  <Button
                    size="sm"
                    disabled={drafts[c.id] === undefined || Number(drafts[c.id]) === c.monthly_amount}
                    onClick={() =>
                      run(
                        () => saveFeeCategory({ id: c.id, name_en: c.name_en, name_ml: c.name_ml, monthly_amount: Number(drafts[c.id]) || 0, is_exempt: c.is_exempt }),
                        invalidate,
                        `${c.name_en} fee saved — applies to dues created from now on`
                      )
                    }
                  >
                    <Save className="w-4 h-4" /> Save
                  </Button>
                </div>
              ) : (
                <strong>{formatINR(c.monthly_amount)} / month</strong>
              )
            )}
          </div>
        ))}
      </div>
      {editable && (
        <CardContent className="grid sm:grid-cols-4 gap-3 items-end border-t border-[#F0EAE0]">
          <Input placeholder="New category (EN)" value={n.en} onChange={(e) => setN({ ...n, en: e.target.value })} />
          <Input placeholder="Name (ML)" value={n.ml} onChange={(e) => setN({ ...n, ml: e.target.value })} />
          <Input type="number" min={0} placeholder="₹ per month" value={n.amt} onChange={(e) => setN({ ...n, amt: e.target.value })} />
          <Button
            variant="outline"
            disabled={!n.en.trim()}
            onClick={() =>
              run(
                async () => {
                  await saveFeeCategory({ name_en: n.en.trim(), name_ml: n.ml.trim() || n.en.trim(), monthly_amount: Number(n.amt) || 0, is_exempt: false })
                  setN({ en: '', ml: '', amt: '' })
                },
                invalidate,
                'Category added'
              )
            }
          >
            <Plus className="w-4 h-4" /> Add
          </Button>
        </CardContent>
      )}
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Funds, account heads, cash/bank accounts
// ---------------------------------------------------------------------------
export const FinanceConfigEditor: React.FC = () => {
  const { user } = useAuth()
  const config = useFinanceConfig()
  const invalidate = useFinanceInvalidate()
  const editable = can(user, 'edit', 'settings_finance') && isSupabaseConfigured
  const [fund, setFund] = useState({ en: '', ml: '', restricted: false })
  const [head, setHead] = useState({ type: 'expense' as 'income' | 'expense', en: '', ml: '', fund: '' })
  const [acc, setAcc] = useState({ name: '', type: 'bank' as 'cash' | 'bank' | 'upi', opening: '' })
  const [openings, setOpenings] = useState<Record<string, string>>({})

  if (!isSupabaseConfigured) return <p className="text-sm text-[#6B7E77]">Connect the live database to manage funds and heads.</p>
  if (!config.data) return null
  const { funds, heads, accounts } = config.data

  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <Card>
        <CardHeader><h2 className="font-bold text-[#073B33]">Funds ({funds.length})</h2></CardHeader>
        <div className="divide-y divide-[#F0EAE0]">
          {funds.map((f) => (
            <div key={f.fund_id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <div className="font-semibold text-[#073B33]">{f.name_en} <span className="text-xs font-normal text-[#6B7E77]">{f.name_ml}</span></div>
                {f.is_restricted && <Badge tone="coral" className="mt-0.5">Restricted</Badge>}
              </div>
              {editable ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#6B7E77]">Opening ₹</span>
                  <Input type="number" className="w-28" value={openings[f.fund_id] ?? String(f.opening_balance)} onChange={(e) => setOpenings({ ...openings, [f.fund_id]: e.target.value })} />
                  <Button size="sm" variant="outline" disabled={openings[f.fund_id] === undefined}
                    onClick={() => run(() => saveFund({ id: f.fund_id, name_en: f.name_en, name_ml: f.name_ml, is_restricted: f.is_restricted, opening_balance: Number(openings[f.fund_id]) || 0 }), invalidate, 'Opening balance saved')}>
                    Save
                  </Button>
                </div>
              ) : <strong>{formatINR(f.current_balance)}</strong>}
            </div>
          ))}
        </div>
        {editable && (
          <CardContent className="grid sm:grid-cols-4 gap-2 items-center border-t border-[#F0EAE0]">
            <Input placeholder="Fund (EN)" value={fund.en} onChange={(e) => setFund({ ...fund, en: e.target.value })} />
            <Input placeholder="Fund (ML)" value={fund.ml} onChange={(e) => setFund({ ...fund, ml: e.target.value })} />
            <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={fund.restricted} onChange={(e) => setFund({ ...fund, restricted: e.target.checked })} /> Restricted</label>
            <Button variant="outline" disabled={!fund.en.trim()} onClick={() => run(async () => { await saveFund({ name_en: fund.en.trim(), name_ml: fund.ml.trim() || fund.en.trim(), is_restricted: fund.restricted, opening_balance: 0 }); setFund({ en: '', ml: '', restricted: false }) }, invalidate, 'Fund added')}><Plus className="w-4 h-4" /> Add</Button>
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader><h2 className="font-bold text-[#073B33]">Cash & bank accounts</h2></CardHeader>
        <div className="divide-y divide-[#F0EAE0]">
          {accounts.map((a) => (
            <div key={a.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <div><div className="font-semibold text-[#073B33]">{a.name}</div><div className="text-xs text-[#6B7E77] uppercase">{a.type}</div></div>
              {editable && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#6B7E77]">Opening ₹</span>
                  <Input type="number" className="w-28" value={openings[a.id] ?? String(a.opening_balance)} onChange={(e) => setOpenings({ ...openings, [a.id]: e.target.value })} />
                  <Button size="sm" variant="outline" disabled={openings[a.id] === undefined}
                    onClick={() => run(() => saveMoneyAccount({ id: a.id, name: a.name, type: a.type, is_active: a.is_active, opening_balance: Number(openings[a.id]) || 0 }), invalidate, 'Opening balance saved')}>
                    Save
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
        {editable && (
          <CardContent className="grid sm:grid-cols-4 gap-2 items-center border-t border-[#F0EAE0]">
            <Input placeholder="e.g. SBI Account" value={acc.name} onChange={(e) => setAcc({ ...acc, name: e.target.value })} />
            <Select value={acc.type} onChange={(e) => setAcc({ ...acc, type: e.target.value as 'cash' | 'bank' | 'upi' })}><option value="bank">Bank</option><option value="cash">Cash</option><option value="upi">UPI</option></Select>
            <Input type="number" placeholder="Opening ₹" value={acc.opening} onChange={(e) => setAcc({ ...acc, opening: e.target.value })} />
            <Button variant="outline" disabled={!acc.name.trim()} onClick={() => run(async () => { await saveMoneyAccount({ name: acc.name.trim(), type: acc.type, opening_balance: Number(acc.opening) || 0, is_active: true }); setAcc({ name: '', type: 'bank', opening: '' }) }, invalidate, 'Account added')}><Plus className="w-4 h-4" /> Add</Button>
          </CardContent>
        )}
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader><h2 className="font-bold text-[#073B33]">Income & expense heads ({heads.length})</h2></CardHeader>
        <div className="grid sm:grid-cols-2 divide-y sm:divide-y-0 divide-[#F0EAE0] max-h-[420px] overflow-y-auto">
          {heads.map((h) => (
            <div key={h.id} className="px-5 py-2.5 flex items-center justify-between text-sm border-b border-[#F4EFE6]">
              <span className={h.is_active ? '' : 'line-through text-[#6B7E77]'}>{h.name_en} <span className="text-xs text-[#6B7E77]">{h.name_ml}</span></span>
              <div className="flex items-center gap-2">
                <Badge tone={h.type === 'income' ? 'green' : 'coral'}>{h.type}</Badge>
                {editable && (
                  <button className="text-xs text-[#6B7E77] hover:underline" onClick={() => run(() => saveHead({ ...h, is_active: !h.is_active }), invalidate, h.is_active ? 'Head hidden' : 'Head active')}>
                    {h.is_active ? 'Hide' : 'Show'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        {editable && (
          <CardContent className="grid sm:grid-cols-5 gap-2 items-center border-t border-[#F0EAE0]">
            <Select value={head.type} onChange={(e) => setHead({ ...head, type: e.target.value as 'income' | 'expense' })}><option value="expense">Expense</option><option value="income">Income</option></Select>
            <Input placeholder="Head (EN)" value={head.en} onChange={(e) => setHead({ ...head, en: e.target.value })} />
            <Input placeholder="Head (ML)" value={head.ml} onChange={(e) => setHead({ ...head, ml: e.target.value })} />
            <Select value={head.fund} onChange={(e) => setHead({ ...head, fund: e.target.value })}><option value="">Default fund…</option>{funds.map((f) => <option key={f.fund_id} value={f.fund_id}>{f.name_en}</option>)}</Select>
            <Button variant="outline" disabled={!head.en.trim()} onClick={() => run(async () => { await saveHead({ type: head.type, name_en: head.en.trim(), name_ml: head.ml.trim() || head.en.trim(), default_fund_id: head.fund || null, is_active: true }); setHead({ ...head, en: '', ml: '' }) }, invalidate, 'Head added')}><Plus className="w-4 h-4" /> Add</Button>
          </CardContent>
        )}
        <p className="px-5 pb-4 text-xs text-[#6B7E77]">A restricted fund (like Zakat) can only be spent on expense heads whose default fund is that fund.</p>
      </Card>
    </div>
  )
}
