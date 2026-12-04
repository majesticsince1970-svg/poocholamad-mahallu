import React, { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Upload, CheckCircle2, AlertTriangle, FileSpreadsheet } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthContext'
import { useMahalluDb, useInvalidateMahallu } from '@/lib/queries'
import { apiImportHouseholdsBatch } from '@/lib/api'
import { isValidIndianPhone, normalizeIndianPhone } from '@/lib/formatters'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { Badge, Button, Card, CardContent, CardHeader, Select } from '@/components/ui/primitives'
import type { Household } from '@/types/domain'

const SAMPLE_ROWS: Record<string, string>[] = [
  { house_code: 'PMC-301', house_name: 'Kavil House', house_name_ml: 'കാവിൽ ഹൗസ്', area_code: 'A1', head_name: 'K. Rasheed', head_phone: '9847055001', ration_card: 'APL' },
  { house_code: 'PMC-302', house_name: 'Palamadathil House', house_name_ml: 'പാലമഠത്തിൽ ഹൗസ്', area_code: 'A2', head_name: 'M. Ashraf', head_phone: '9847055002', ration_card: 'BPL' },
  { house_code: 'PMC-127', house_name: 'Duplicate Code Row', house_name_ml: '', area_code: 'A1', head_name: 'Test Duplicate', head_phone: '12345', ration_card: 'APL' },
]

export const CsvImportPage: React.FC = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { data: db } = useMahalluDb()
  const invalidate = useInvalidateMahallu()

  const [rawRows, setRawRows] = useState<Record<string, string>[]>([])
  const [headers, setHeaders] = useState<string[]>([])
  const [mapping, setMapping] = useState({
    house_code: 'house_code',
    house_name: 'house_name',
    house_name_ml: 'house_name_ml',
    area_code: 'area_code',
    head_name: 'head_name',
    head_phone: 'head_phone',
    ration_card: 'ration_card',
  })
  const [imported, setImported] = useState<Household[]>([])

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async (evt) => {
      const XLSX = await import('xlsx')
      const data = new Uint8Array(evt.target?.result as ArrayBuffer)
      const wb = XLSX.read(data, { type: 'array' })
      const sheet = wb.Sheets[wb.SheetNames[0]]
      const json = XLSX.utils.sheet_to_json<Record<string, string>>(sheet, { defval: '' })
      if (json.length === 0) {
        toast.error('File has no rows')
        return
      }
      const cols = Object.keys(json[0])
      setHeaders(cols)
      setRawRows(json)
      setImported([])
      setMapping({
        house_code: cols.find((c) => /code/i.test(c)) ?? cols[0] ?? '',
        house_name: cols.find((c) => /house.*name(?!.*ml)/i.test(c)) ?? cols[1] ?? '',
        house_name_ml: cols.find((c) => /ml|malayalam/i.test(c)) ?? '',
        area_code: cols.find((c) => /area|ward/i.test(c)) ?? '',
        head_name: cols.find((c) => /head|name/i.test(c)) ?? '',
        head_phone: cols.find((c) => /phone|mobile/i.test(c)) ?? '',
        ration_card: cols.find((c) => /ration/i.test(c)) ?? '',
      })
    }
    reader.readAsArrayBuffer(file)
  }

  const loadSample = () => {
    setHeaders(Object.keys(SAMPLE_ROWS[0]))
    setRawRows(SAMPLE_ROWS)
    setImported([])
  }

  const existingCodes = useMemo(
    () => new Set((db?.households ?? []).map((h) => h.house_code.toLowerCase())),
    [db]
  )

  const validated = useMemo(() => {
    const seen = new Set<string>()
    return rawRows.map((row, idx) => {
      const code = String(row[mapping.house_code] ?? '').trim()
      const name = String(row[mapping.house_name] ?? '').trim()
      const phone = String(row[mapping.head_phone] ?? '').trim()
      const errors: string[] = []
      if (!code) errors.push('Missing house code')
      if (!name) errors.push('Missing house name')
      if (code && (existingCodes.has(code.toLowerCase()) || seen.has(code.toLowerCase()))) {
        errors.push(`Duplicate house code (${code})`)
      }
      if (phone && !isValidIndianPhone(phone)) {
        errors.push(`Invalid Indian phone (${phone})`)
      }
      if (code) seen.add(code.toLowerCase())
      return {
        index: idx + 1,
        house_code: code,
        house_name: name,
        house_name_ml: String(row[mapping.house_name_ml] ?? '').trim(),
        area_code: String(row[mapping.area_code] ?? 'A1').trim() || 'A1',
        head_name: String(row[mapping.head_name] ?? '').trim(),
        head_phone: phone ? normalizeIndianPhone(phone) : '',
        ration_card_type: (['APL', 'BPL', 'AAY', 'none'].includes(String(row[mapping.ration_card] ?? '').toUpperCase())
          ? String(row[mapping.ration_card]).toUpperCase()
          : 'APL') as 'APL' | 'BPL' | 'AAY' | 'none',
        errors,
      }
    })
  }, [rawRows, mapping, existingCodes])

  const validRows = validated.filter((r) => r.errors.length === 0)
  const invalidRows = validated.filter((r) => r.errors.length > 0)

  const runImport = async () => {
    if (!user || !db || validRows.length === 0) return
    try {
      const created = await apiImportHouseholdsBatch(user, db, validRows)
      invalidate()
      setImported(created)
      setRawRows([])
      toast.success(`Imported ${created.length} households!`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Import failed')
    }
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: t('nav.dashboard'), to: '/admin' }, { label: t('nav.import') }]} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.import')}</h1>
          <p className="text-sm text-[#5A6D66]">Upload CSV or Excel → Map columns → Dry-run validate → Import households & heads</p>
        </div>
        <Button variant="outline" size="sm" onClick={loadSample}>
          <FileSpreadsheet className="w-4 h-4" /> Load Sample Preview (with 1 error row)
        </Button>
      </div>

      <Card>
        <CardContent className="p-6">
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#D8CFC0] rounded-2xl p-8 bg-[#FBF8F1] hover:border-[#0E8A62] cursor-pointer transition-colors">
            <Upload className="w-8 h-8 text-[#0E8A62] mb-2" />
            <span className="font-semibold text-[#073B33]">Choose CSV or Excel (.xlsx) file</span>
            <span className="text-xs text-[#6B7E77] mt-1">Columns: house_code, house_name, area_code, head_name, head_phone</span>
            <input type="file" accept=".csv,.xlsx,.xls" onChange={handleFile} className="hidden" />
          </label>
        </CardContent>
      </Card>

      {rawRows.length > 0 && (
        <>
          <Card>
            <CardHeader><h2 className="font-bold text-[#073B33]">1. Column Mapping</h2></CardHeader>
            <CardContent className="grid sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {(Object.keys(mapping) as Array<keyof typeof mapping>).map((field) => (
                <div key={field}>
                  <label className="block text-xs font-semibold uppercase text-[#5A6D66] mb-1">{field}</label>
                  <Select
                    value={mapping[field]}
                    onChange={(e) => setMapping({ ...mapping, [field]: e.target.value })}
                  >
                    <option value="">— Skip —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </Select>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-[#073B33]">2. Dry-Run Validation Preview</h2>
                <Badge tone="green">{validRows.length} valid</Badge>
                {invalidRows.length > 0 && <Badge tone="coral">{invalidRows.length} errors (will skip)</Badge>}
              </div>
              <Button disabled={validRows.length === 0} onClick={runImport}>
                Import {validRows.length} Valid Households
              </Button>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FBF8F1] border-b border-[#E7E0D3] text-xs uppercase text-[#5A6D66]">
                  <tr>
                    <th className="py-2.5 px-4">#</th>
                    <th className="py-2.5 px-4">Code</th>
                    <th className="py-2.5 px-4">House Name</th>
                    <th className="py-2.5 px-4">Area</th>
                    <th className="py-2.5 px-4">Head & Phone</th>
                    <th className="py-2.5 px-4">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE0]">
                  {validated.map((r) => (
                    <tr key={r.index} className={r.errors.length ? 'bg-[#EF6B4F]/8' : ''}>
                      <td className="py-2.5 px-4 text-xs text-[#6B7E77]">{r.index}</td>
                      <td className="py-2.5 px-4 font-mono">{r.house_code || '—'}</td>
                      <td className="py-2.5 px-4">{r.house_name || '—'}</td>
                      <td className="py-2.5 px-4">{r.area_code}</td>
                      <td className="py-2.5 px-4">{r.head_name} {r.head_phone && `· ${r.head_phone}`}</td>
                      <td className="py-2.5 px-4">
                        {r.errors.length === 0 ? (
                          <Badge tone="green"><CheckCircle2 className="w-3 h-3" /> Ready</Badge>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B43B22]">
                            <AlertTriangle className="w-3.5 h-3.5" /> {r.errors.join('; ')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {imported.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="font-bold text-[#0E8A62]">Import Complete ({imported.length} households created)</h2>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {imported.map((hh) => (
              <div key={hh.id} className="px-3 py-2 rounded-xl bg-[#FBF8F1] border border-[#E7E0D3] text-sm">
                <EntityLink type="household" id={hh.id} label={`${hh.house_code} — ${hh.house_name}`} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
