import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Plus, Download, Search, X, Upload, Home } from 'lucide-react'
import { useMahalluDb, useVisibleHouseholds } from '@/lib/queries'
import { getHouseholdStats } from '@/lib/store'
import { useUrlFilters } from '@/lib/urlState'
import { exportToCsv, exportToExcel } from '@/lib/exportUtils'
import { formatINR, formatPhoneDisplay } from '@/lib/formatters'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Can } from '@/components/ui/Can'
import { EntityLink } from '@/components/ui/EntityLink'
import { Badge, Button, Card, CardContent, EmptyState, Input, Select } from '@/components/ui/primitives'

export const HouseholdsListPage: React.FC = () => {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const { data: db } = useMahalluDb()
  const { data: households = [] } = useVisibleHouseholds()
  const { searchParams, setFilter, clearAll, activeEntries } = useUrlFilters()

  const q = searchParams.get('q') ?? ''
  const areaFilter = searchParams.get('area') ?? 'all'
  const statusFilter = searchParams.get('status') ?? 'all'
  const feeFilter = searchParams.get('fee') ?? 'all'
  const rationFilter = searchParams.get('ration') ?? 'all'
  const behindFilter = searchParams.get('behind') ?? 'all'
  const abroadFilter = searchParams.get('abroad') ?? 'all'
  const page = Math.max(1, Number(searchParams.get('page') ?? '1'))
  const pageSize = 15

  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const enriched = useMemo(() => {
    if (!db) return []
    const areaMap = new Map(db.areas.map((a) => [a.id, a]))
    const feeMap = new Map(db.fee_categories.map((f) => [f.id, f]))

    return households.map((h) => {
      const stats = getHouseholdStats(db, h.id)
      const hMembers = db.members.filter((m) => m.household_id === h.id && !m.deleted_at)
      const hasAbroad = hMembers.some((m) => m.is_abroad)
      return {
        ...h,
        area: areaMap.get(h.area_id),
        feeCategory: feeMap.get(h.fee_category_id),
        head: stats.head,
        membersCount: stats.membersCount,
        monthsBehind: stats.monthsBehind,
        totalDue: stats.totalDue,
        hasAbroad,
      }
    })
  }, [db, households])

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase()
    return enriched.filter((row) => {
      if (query) {
        const hay = `${row.house_code} ${row.house_name} ${row.house_name_ml} ${row.head?.full_name ?? ''} ${row.head?.phone ?? ''}`.toLowerCase()
        if (!hay.includes(query)) return false
      }
      if (areaFilter !== 'all' && row.area_id !== areaFilter) return false
      if (statusFilter !== 'all' && row.status !== statusFilter) return false
      if (feeFilter !== 'all' && row.fee_category_id !== feeFilter) return false
      if (rationFilter !== 'all' && row.ration_card_type !== rationFilter) return false
      if (behindFilter === '1' && row.monthsBehind < 1) return false
      if (behindFilter === '3' && row.monthsBehind < 3) return false
      if (abroadFilter === 'yes' && !row.hasAbroad) return false
      return true
    })
  }, [enriched, q, areaFilter, statusFilter, feeFilter, rationFilter, behindFilter, abroadFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize)

  const handleExport = (format: 'csv' | 'xlsx') => {
    const rows = filtered.map((r) => ({
      Code: r.house_code,
      HouseName: r.house_name,
      HouseNameML: r.house_name_ml,
      Head: r.head?.full_name ?? '',
      Phone: r.head?.phone ?? '',
      Area: r.area?.name_en ?? '',
      Members: r.membersCount,
      FeeCategory: r.feeCategory?.name_en ?? '',
      RationCard: r.ration_card_type,
      MonthsBehind: r.monthsBehind,
      TotalDue: r.totalDue,
      Status: r.status,
    }))
    if (format === 'csv') exportToCsv(rows, 'poocholamad-households')
    else exportToExcel(rows, 'poocholamad-households', 'Households')
  }

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  if (!db) return null

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: t('nav.dashboard'), to: '/admin' }, { label: t('nav.households') }]} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#073B33]">
            {t('nav.households')} ({filtered.length})
          </h1>
          <p className="text-sm text-[#5A6D66]">Census register of households with live member counts & dues status</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
            <Download className="w-4 h-4" /> CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
            <Download className="w-4 h-4" /> Excel
          </Button>
          <Can action="create" resource="import">
            <Link to="/admin/import">
              <Button variant="outline" size="sm">
                <Upload className="w-4 h-4" /> {t('nav.import')}
              </Button>
            </Link>
          </Can>
          <Can action="create" resource="households">
            <Link to="/admin/households/new">
              <Button size="sm">
                <Plus className="w-4 h-4" /> {t('household.addHousehold')}
              </Button>
            </Link>
          </Can>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2 relative">
              <Search className="w-4 h-4 text-[#7A8C85] absolute left-3.5 top-3.5" />
              <Input
                value={q}
                onChange={(e) => setFilter('q', e.target.value)}
                placeholder="Search code, house, head, phone..."
                className="pl-10"
              />
            </div>

            <Select value={areaFilter} onChange={(e) => setFilter('area', e.target.value)}>
              <option value="all">All Areas</option>
              {db.areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {lang === 'ml' ? a.name_ml : a.name_en}
                </option>
              ))}
            </Select>

            <Select value={feeFilter} onChange={(e) => setFilter('fee', e.target.value)}>
              <option value="all">All Fee Categories</option>
              {db.fee_categories.map((f) => (
                <option key={f.id} value={f.id}>
                  {lang === 'ml' ? f.name_ml : f.name_en} (₹{f.monthly_amount})
                </option>
              ))}
            </Select>

            <Select value={behindFilter} onChange={(e) => setFilter('behind', e.target.value)}>
              <option value="all">All Dues Status</option>
              <option value="1">1+ months pending</option>
              <option value="3">3+ months defaulter</option>
            </Select>

            <Select value={rationFilter} onChange={(e) => setFilter('ration', e.target.value)}>
              <option value="all">All Ration Cards</option>
              <option value="APL">APL</option>
              <option value="BPL">BPL</option>
              <option value="AAY">AAY</option>
            </Select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFilter('abroad', abroadFilter === 'yes' ? null : 'yes')}
                className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-colors ${
                  abroadFilter === 'yes'
                    ? 'bg-[#2F80ED] text-white border-[#2F80ED]'
                    : 'bg-white text-[#455650] border-[#D8CFC0] hover:bg-[#FBF8F1]'
                }`}
              >
                Has Abroad (NRI) Member
              </button>
              {activeEntries.map(([k, v]) => (
                <span
                  key={k}
                  className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-[#0E8A62]/10 text-[#073B33]"
                >
                  {k}: <strong>{v}</strong>
                  <button type="button" onClick={() => setFilter(k, null)} aria-label={`Remove ${k}`}>
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {activeEntries.length > 0 && (
                <button type="button" onClick={clearAll} className="text-xs text-[#EF6B4F] font-medium hover:underline">
                  {t('common.clearFilters')}
                </button>
              )}
            </div>

            {selectedIds.length > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <Badge tone="green">{selectedIds.length} selected</Badge>
                <Button size="sm" variant="outline" onClick={() => setSelectedIds([])}>
                  Clear
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {paginated.length === 0 ? (
          <EmptyState
            icon={<Home className="w-6 h-6" />}
            title={t('common.noResults')}
            description="Adjust your filters or add a new household to the census."
            action={
              <Button variant="outline" onClick={clearAll}>
                {t('common.clearFilters')}
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FBF8F1] border-b border-[#E7E0D3] text-xs uppercase tracking-wider text-[#5A6D66]">
                <tr>
                  <th className="py-3 px-4 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all on page"
                      checked={paginated.every((r) => selectedIds.includes(r.id))}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? paginated.map((r) => r.id) : [])
                      }
                      className="w-4 h-4 accent-[#0E8A62]"
                    />
                  </th>
                  <th className="py-3 px-4">{t('household.houseCode')}</th>
                  <th className="py-3 px-4">House & Head</th>
                  <th className="py-3 px-4">{t('common.area')}</th>
                  <th className="py-3 px-4">{t('common.membersCount')}</th>
                  <th className="py-3 px-4">{t('common.feeCategory')}</th>
                  <th className="py-3 px-4">Dues</th>
                  <th className="py-3 px-4">{t('common.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE0]">
                {paginated.map((row) => (
                  <tr key={row.id} className="hover:bg-[#FBF8F1]/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(row.id)}
                        onChange={() => toggleSelect(row.id)}
                        className="w-4 h-4 accent-[#0E8A62]"
                      />
                    </td>
                    <td className="py-3.5 px-4 font-mono whitespace-nowrap">
                      <EntityLink type="household" id={row.id} label={row.house_code} />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#073B33]">
                        <EntityLink type="household" id={row.id} label={row.house_name} subtle />
                      </div>
                      <div className="text-xs text-[#60736C]">
                        {row.head ? (
                          <>
                            <EntityLink type="member" id={row.head.id} label={row.head.full_name} subtle /> ·{' '}
                            {formatPhoneDisplay(row.head.phone)}
                          </>
                        ) : (
                          'No head assigned'
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {row.area ? (
                        <EntityLink
                          type="area"
                          id={row.area.id}
                          label={`${row.area.code} · ${lang === 'ml' ? row.area.name_ml : row.area.name_en}`}
                        />
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <Badge tone="neutral">{row.membersCount}</Badge>
                      {row.hasAbroad && <Badge tone="sky" className="ml-1">NRI</Badge>}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div>{row.feeCategory ? (lang === 'ml' ? row.feeCategory.name_ml : row.feeCategory.name_en) : '—'}</div>
                      <div className="text-xs text-[#6B7E77]">{row.ration_card_type}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {row.monthsBehind > 0 ? (
                        <div>
                          <Badge tone={row.monthsBehind >= 3 ? 'coral' : 'gold'}>
                            {row.monthsBehind} {t('common.monthsBehind')}
                          </Badge>
                          <div className="text-xs text-[#B43B22] font-semibold mt-0.5">{formatINR(row.totalDue)}</div>
                        </div>
                      ) : (
                        <Badge tone="green">{t('common.upToDate')}</Badge>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <Badge tone={row.status === 'active' ? 'green' : 'neutral'}>{row.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#F0EAE0] flex items-center justify-between text-sm">
            <span className="text-[#5A6D66]">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setFilter('page', String(page - 1))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setFilter('page', String(page + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}
