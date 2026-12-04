import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Save, Plus, Download, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthContext'
import { useMahalluDb, useInvalidateMahallu } from '@/lib/queries'
import { resetSeedDb } from '@/lib/store'
import { apiSaveArea, apiSaveFeeCategory, apiUpdateSettings } from '@/lib/api'
import { isSupabaseConfigured } from '@/lib/supabase'
import { useUrlParam } from '@/lib/urlState'
import { exportToExcel } from '@/lib/exportUtils'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { Badge, Button, Card, CardContent, CardHeader, Input, Label, Textarea } from '@/components/ui/primitives'
import { FeeCategoriesEditor, FinanceConfigEditor } from '@/features/finance/FinanceSettings'

export const SettingsPage: React.FC = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { data: db } = useMahalluDb()
  const invalidate = useInvalidateMahallu()
  const [tab, setTab] = useUrlParam('tab', 'profile')

  const [form, setForm] = useState(() => db?.settings ?? null)
  React.useEffect(() => {
    if (db?.settings && !form?.id) {
      setForm(db.settings)
    }
  }, [db?.settings, form?.id])
  const [areaCode, setAreaCode] = useState('')
  const [areaEn, setAreaEn] = useState('')
  const [areaMl, setAreaMl] = useState('')
  const [feeEn, setFeeEn] = useState('')
  const [feeMl, setFeeMl] = useState('')
  const [feeAmt, setFeeAmt] = useState('150')

  if (!db || !form || !user) return null

  const tabs = [
    { key: 'profile', label: 'Mahallu Profile' },
    { key: 'areas', label: 'Areas / Wards' },
    { key: 'fees', label: 'Subscription Rules' },
    { key: 'finance', label: 'Heads & Funds' },
    { key: 'numbering', label: 'Numbering' },
    { key: 'prayers', label: 'Prayer Times' },
    { key: 'backup', label: 'Privacy & Backup' },
  ]

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await apiUpdateSettings(user, form)
      invalidate()
      toast.success('Settings saved & written to audit log')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save settings')
    }
  }

  const handleAddArea = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!areaCode.trim() || !areaEn.trim()) return
    try {
      await apiSaveArea(user, { code: areaCode.trim(), name_en: areaEn.trim(), name_ml: areaMl.trim() || areaEn.trim() })
      invalidate()
      setAreaCode('')
      setAreaEn('')
      setAreaMl('')
      toast.success('Area added')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add area')
    }
  }

  const handleAddFee = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!feeEn.trim()) return
    try {
      await apiSaveFeeCategory(user, {
        name_en: feeEn.trim(),
        name_ml: feeMl.trim() || feeEn.trim(),
        monthly_amount: Number(feeAmt) || 0,
        is_exempt: Number(feeAmt) === 0,
        is_active: true,
        effective_from: new Date().toISOString().slice(0, 10),
      })
      invalidate()
      setFeeEn('')
      setFeeMl('')
      toast.success('Fee category added')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add fee category')
    }
  }

  const exportFullBackup = () => {
    exportToExcel(
      db.households.map((h) => ({ ...h })),
      'poocholamad-full-households-backup',
      'Households'
    )
    toast.success('Backup Excel exported')
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: t('nav.dashboard'), to: '/admin' }, { label: t('nav.settings') }]} />

      <div>
        <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.settings')}</h1>
        <p className="text-sm text-[#5A6D66]">Central Mahallu configuration — every change is recorded in the audit log.</p>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((tb) => (
          <button
            key={tb.key}
            type="button"
            onClick={() => setTab(tb.key)}
            className={`px-3.5 py-2 rounded-xl text-sm font-medium whitespace-nowrap min-h-[40px] ${
              tab === tb.key ? 'bg-[#073B33] text-white' : 'bg-white border border-[#E7E0D3] text-[#455650]'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <Card>
          <CardContent className="p-6">
            <form onSubmit={saveProfile} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label>Mahallu Name (English)</Label>
                  <Input value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} />
                </div>
                <div>
                  <Label>Mahallu Name (Malayalam)</Label>
                  <Input value={form.name_ml} onChange={(e) => setForm({ ...form, name_ml: e.target.value })} />
                </div>
                <div>
                  <Label>Mosque Name (English)</Label>
                  <Input value={form.mosque_name_en} onChange={(e) => setForm({ ...form, mosque_name_en: e.target.value })} />
                </div>
                <div>
                  <Label>Mosque Name (Malayalam)</Label>
                  <Input value={form.mosque_name_ml} onChange={(e) => setForm({ ...form, mosque_name_ml: e.target.value })} />
                </div>
                <div>
                  <Label>Registration No</Label>
                  <Input value={form.registration_no} onChange={(e) => setForm({ ...form, registration_no: e.target.value })} />
                </div>
                <div>
                  <Label>Office Phone</Label>
                  <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div>
                  <Label>Bank Account No</Label>
                  <Input value={form.bank_account_no} onChange={(e) => setForm({ ...form, bank_account_no: e.target.value })} />
                </div>
                <div>
                  <Label>Official UPI ID</Label>
                  <Input value={form.upi_id} onChange={(e) => setForm({ ...form, upi_id: e.target.value })} />
                </div>
              </div>
              <div>
                <Label>About (Malayalam)</Label>
                <Textarea value={form.about_ml} onChange={(e) => setForm({ ...form, about_ml: e.target.value })} />
              </div>
              <Button type="submit"><Save className="w-4 h-4" /> Save Profile</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === 'areas' && (
        <div className="space-y-4">
          <Card>
            <CardHeader><h2 className="font-bold text-[#073B33]">Configured Areas / Wards ({db.areas.length})</h2></CardHeader>
            <CardContent className="divide-y divide-[#F0EAE0] p-0">
              {db.areas.map((a) => (
                <div key={a.id} className="px-5 py-3.5 flex items-center justify-between text-sm">
                  <div>
                    <Badge tone="dark" className="font-mono mr-2">{a.code}</Badge>
                    <EntityLink type="area" id={a.id} label={`${a.name_en} (${a.name_ml})`} />
                  </div>
                  <span className="text-xs text-[#6B7E77]">
                    {db.households.filter((h) => h.area_id === a.id).length} households
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><h2 className="font-bold text-[#073B33]">Add New Area</h2></CardHeader>
            <CardContent>
              <form onSubmit={handleAddArea} className="grid sm:grid-cols-4 gap-3 items-end">
                <div><Label>Code</Label><Input value={areaCode} onChange={(e) => setAreaCode(e.target.value)} placeholder="A9" required /></div>
                <div><Label>Name (English)</Label><Input value={areaEn} onChange={(e) => setAreaEn(e.target.value)} required /></div>
                <div><Label>Name (Malayalam)</Label><Input value={areaMl} onChange={(e) => setAreaMl(e.target.value)} /></div>
                <Button type="submit"><Plus className="w-4 h-4" /> Add Area</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'fees' && (
        <div className="space-y-4">
          <FeeCategoriesEditor />

          <Card>
            <CardHeader><h2 className="font-bold text-[#073B33]">Collection rules</h2></CardHeader>
            <CardContent className="space-y-5">
              <form onSubmit={saveProfile} className="grid sm:grid-cols-4 gap-3 pt-4 border-t border-[#F0EAE0] items-end">
                <div>
                  <Label>Due Day of Month</Label>
                  <Input type="number" min={1} max={28} value={form.due_day} onChange={(e) => setForm({ ...form, due_day: Number(e.target.value) })} />
                </div>
                <div>
                  <Label>Reminder Day</Label>
                  <Input type="number" min={1} max={28} value={form.reminder_day} onChange={(e) => setForm({ ...form, reminder_day: Number(e.target.value) })} />
                </div>
                <div>
                  <Label>Defaulter After (months)</Label>
                  <Input type="number" min={1} value={form.defaulter_after_months} onChange={(e) => setForm({ ...form, defaulter_after_months: Number(e.target.value) })} />
                </div>
                <Button type="submit"><Save className="w-4 h-4" /> Save Rules</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'finance' && <FinanceConfigEditor />}

      {tab === 'numbering' && (
        <Card>
          <CardContent className="p-6">
            <form onSubmit={saveProfile} className="grid sm:grid-cols-2 gap-4">
              <div><Label>Receipt Format</Label><Input value={form.receipt_format} onChange={(e) => setForm({ ...form, receipt_format: e.target.value })} className="font-mono" /></div>
              <div><Label>Voucher Format</Label><Input value={form.voucher_format} onChange={(e) => setForm({ ...form, voucher_format: e.target.value })} className="font-mono" /></div>
              <div><Label>Household Code Format</Label><Input value={form.house_code_format} onChange={(e) => setForm({ ...form, house_code_format: e.target.value })} className="font-mono" /></div>
              <div><Label>Certificate Format</Label><Input value={form.certificate_format} onChange={(e) => setForm({ ...form, certificate_format: e.target.value })} className="font-mono" /></div>
              <div className="sm:col-span-2"><Button type="submit"><Save className="w-4 h-4" /> Save Numbering</Button></div>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === 'prayers' && (
        <Card>
          <CardContent className="p-6">
            <form onSubmit={saveProfile} className="grid sm:grid-cols-3 gap-4">
              {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((p) => (
                <div key={p}>
                  <Label className="capitalize">{p}</Label>
                  <Input
                    value={form.prayer_times[p]}
                    onChange={(e) =>
                      setForm({ ...form, prayer_times: { ...form.prayer_times, [p]: e.target.value } })
                    }
                  />
                </div>
              ))}
              <div>
                <Label>Jumu'ah Time</Label>
                <Input value={form.jumuah_time} onChange={(e) => setForm({ ...form, jumuah_time: e.target.value })} />
              </div>
              <div className="sm:col-span-3"><Button type="submit"><Save className="w-4 h-4" /> Save Prayer Times</Button></div>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === 'backup' && (
        <Card>
          <CardContent className="p-6 space-y-5">
            <div className="flex flex-wrap gap-3">
              <Button onClick={exportFullBackup}><Download className="w-4 h-4" /> Export All Households (Excel)</Button>
              {!isSupabaseConfigured && (
                <Button
                  variant="danger"
                  onClick={() => {
                    resetSeedDb()
                    invalidate()
                    toast.success('Demo database reset to clean seed dataset')
                  }}
                >
                  <RotateCcw className="w-4 h-4" /> Reset Seed Data
                </Button>
              )}
            </div>
            <form onSubmit={saveProfile} className="space-y-4 pt-4 border-t border-[#F0EAE0]">
              <div><Label>Privacy Notice (Malayalam)</Label><Textarea value={form.privacy_text_ml} onChange={(e) => setForm({ ...form, privacy_text_ml: e.target.value })} /></div>
              <div><Label>Privacy Notice (English)</Label><Textarea value={form.privacy_text_en} onChange={(e) => setForm({ ...form, privacy_text_en: e.target.value })} /></div>
              <Button type="submit"><Save className="w-4 h-4" /> Save Privacy Text</Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
