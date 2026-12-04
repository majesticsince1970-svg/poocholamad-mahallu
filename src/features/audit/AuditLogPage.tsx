import React from 'react'
import { useTranslation } from 'react-i18next'
import { useMahalluDb } from '@/lib/queries'
import { useUrlParam } from '@/lib/urlState'
import { formatDateTime } from '@/lib/formatters'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { Badge, Card, Select } from '@/components/ui/primitives'

export const AuditLogPage: React.FC = () => {
  const { t } = useTranslation()
  const { data: db } = useMahalluDb()
  const [tableFilter, setTableFilter] = useUrlParam('table', 'all')

  if (!db) return null

  const tables = Array.from(new Set(db.audit_log.map((a) => a.table_name)))
  const entries = db.audit_log.filter((a) => tableFilter === 'all' || a.table_name === tableFilter)

  const renderRecordLink = (tableName: string, recordId: string | null, label: string) => {
    if (!recordId) return <span className="font-medium text-[#073B33]">{label}</span>
    if (tableName === 'households' || tableName === 'change_requests') {
      return <EntityLink type="household" id={recordId} label={label} />
    }
    if (tableName === 'members') return <EntityLink type="member" id={recordId} label={label} />
    if (tableName === 'areas') return <EntityLink type="area" id={recordId} label={label} />
    if (tableName === 'people') return <EntityLink type="person" id={recordId} label={label} />
    if (tableName === 'payments') return <EntityLink type="payment" id={recordId} label={label} />
    return <span className="font-medium text-[#073B33]">{label}</span>
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: t('nav.dashboard'), to: '/admin' }, { label: t('nav.audit') }]} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.audit')}</h1>
          <p className="text-sm text-[#5A6D66]">Immutable trail of every create, update, approval, and import action</p>
        </div>
        <Select className="w-56" value={tableFilter} onChange={(e) => setTableFilter(e.target.value)}>
          <option value="all">All Tables ({db.audit_log.length})</option>
          {tables.map((tbl) => (
            <option key={tbl} value={tbl}>{tbl}</option>
          ))}
        </Select>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FBF8F1] border-b border-[#E7E0D3] text-xs uppercase text-[#5A6D66]">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Table & Record</th>
                <th className="py-3 px-4">After Snapshot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAE0]">
              {entries.map((e) => (
                <tr key={e.id} className="hover:bg-[#FBF8F1]/60">
                  <td className="py-3 px-4 text-xs text-[#6B7E77] whitespace-nowrap">{formatDateTime(e.at)}</td>
                  <td className="py-3 px-4 font-medium text-[#073B33] whitespace-nowrap">{e.user_name}</td>
                  <td className="py-3 px-4">
                    <Badge tone={e.action === 'APPROVE' || e.action === 'INSERT' ? 'green' : e.action === 'REJECT' ? 'coral' : 'sky'}>
                      {e.action}
                    </Badge>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-mono text-xs text-[#6B7E77]">{e.table_name}</div>
                    <div>{renderRecordLink(e.table_name, e.record_id, e.record_label)}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#455650] max-w-xs truncate">
                    {e.after ? JSON.stringify(e.after) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
