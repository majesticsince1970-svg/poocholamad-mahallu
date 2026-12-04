import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, X, ClipboardCheck } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthContext'
import { useMahalluDb, useInvalidateMahallu } from '@/lib/queries'
import { apiReviewChangeRequest } from '@/lib/api'
import { can } from '@/lib/permissions'
import { useUrlParam } from '@/lib/urlState'
import { formatDateTime } from '@/lib/formatters'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { Badge, Button, Card, CardContent, CardHeader, EmptyState, Input, Label } from '@/components/ui/primitives'

export const ApprovalsPage: React.FC = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { data: db } = useMahalluDb()
  const invalidate = useInvalidateMahallu()
  const [statusFilter, setStatusFilter] = useUrlParam('status', 'pending')
  const [selectedId, setSelectedId] = useUrlParam('selected', '')
  const [note, setNote] = useState('')

  if (!db) return null

  const requests = db.change_requests.filter((c) => {
    if (statusFilter !== 'all' && c.status !== statusFilter) return false
    if (user?.role === 'coordinator') {
      const hh = db.households.find((h) => h.id === c.household_id)
      return hh ? user.area_ids.includes(hh.area_id) : false
    }
    return true
  })

  const active = requests.find((r) => r.id === selectedId) ?? requests[0] ?? null
  const activeHH = active ? db.households.find((h) => h.id === active.household_id) : null
  const activeMember = active?.entity === 'member' && active.entity_id
    ? db.members.find((m) => m.id === active.entity_id)
    : null

  const allDiffKeys = active
    ? Array.from(new Set([...Object.keys(active.old_data || {}), ...Object.keys(active.new_data || {})]))
    : []

  const handleDecision = async (decision: 'approved' | 'rejected') => {
    if (!user || !active) return
    try {
      await apiReviewChangeRequest(user, active.id, decision, note.trim())
      invalidate()
      setNote('')
      toast.success(decision === 'approved' ? 'Change request approved & applied to census!' : 'Change request rejected.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed')
    }
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: t('nav.dashboard'), to: '/admin' }, { label: t('nav.approvals') }]} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.approvals')}</h1>
          <p className="text-sm text-[#5A6D66]">Side-by-side review of family & coordinator census change requests</p>
        </div>
        <div className="flex gap-2">
          {(['pending', 'approved', 'rejected', 'all'] as const).map((st) => (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? 'primary' : 'outline'}
              onClick={() => setStatusFilter(st)}
              className="capitalize"
            >
              {st}
            </Button>
          ))}
        </div>
      </div>

      {requests.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClipboardCheck className="w-6 h-6" />}
            title="No change requests in this queue"
            description="When families or coordinators submit census updates, they will appear here for side-by-side approval."
          />
        </Card>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Queue List */}
          <Card className="lg:col-span-5 overflow-hidden">
            <div className="divide-y divide-[#F0EAE0]">
              {requests.map((r) => {
                const hh = db.households.find((h) => h.id === r.household_id)
                const isSelected = active?.id === r.id
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    className={`w-full text-left p-4 transition-colors ${
                      isSelected ? 'bg-[#0E8A62]/10 border-l-4 border-[#0E8A62]' : 'hover:bg-[#FBF8F1]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#073B33]">
                        {hh?.house_code} · {hh?.house_name}
                      </span>
                      <Badge tone={r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'coral' : 'gold'}>
                        {r.status}
                      </Badge>
                    </div>
                    <div className="text-sm font-semibold text-[#073B33] capitalize mt-1">
                      {r.action} {r.entity}
                    </div>
                    <div className="text-xs text-[#6B7E77] mt-0.5">
                      By {r.requested_by_name} · {formatDateTime(r.created_at)}
                    </div>
                  </button>
                )
              })}
            </div>
          </Card>

          {/* Side-by-Side Diff Panel */}
          {active && (
            <Card className="lg:col-span-7">
              <CardHeader>
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone="violet" className="capitalize">{active.action} {active.entity}</Badge>
                    <Badge tone={active.status === 'approved' ? 'green' : active.status === 'rejected' ? 'coral' : 'gold'}>
                      {active.status}
                    </Badge>
                  </div>
                  <h2 className="text-lg font-bold text-[#073B33] mt-1">
                    {activeHH && (
                      <EntityLink
                        type="household"
                        id={activeHH.id}
                        label={`${activeHH.house_code} — ${activeHH.house_name}`}
                      />
                    )}
                    {activeMember && (
                      <>
                        {' · '}
                        <EntityLink type="member" id={activeMember.id} label={activeMember.full_name} />
                      </>
                    )}
                  </h2>
                  <p className="text-xs text-[#6B7E77]">
                    Requested by {active.requested_by_name} on {formatDateTime(active.created_at)}
                  </p>
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                {/* Side-by-side table */}
                <div className="overflow-x-auto rounded-xl border border-[#E7E0D3]">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#FBF8F1] border-b border-[#E7E0D3] text-xs uppercase text-[#5A6D66]">
                      <tr>
                        <th className="py-2.5 px-3.5">Field</th>
                        <th className="py-2.5 px-3.5">Current (Old)</th>
                        <th className="py-2.5 px-3.5">Proposed (New)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EAE0]">
                      {allDiffKeys.map((key) => {
                        const oldVal = active.old_data?.[key]
                        const newVal = active.new_data?.[key]
                        const changed = JSON.stringify(oldVal) !== JSON.stringify(newVal)
                        return (
                          <tr key={key} className={changed ? 'bg-[#E9A93A]/10' : ''}>
                            <td className="py-2.5 px-3.5 font-medium text-[#073B33] capitalize">
                              {key.replace(/_/g, ' ')}
                            </td>
                            <td className="py-2.5 px-3.5 text-[#6B7E77] line-through decoration-[#EF6B4F]/60">
                              {oldVal == null || oldVal === '' ? '—' : String(oldVal)}
                            </td>
                            <td className="py-2.5 px-3.5 font-semibold text-[#0E8A62]">
                              {newVal == null || newVal === '' ? '—' : String(newVal)}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {active.status === 'pending' && can(user, 'approve', 'approvals') ? (
                  <div className="space-y-3 pt-2 border-t border-[#F0EAE0]">
                    <div>
                      <Label htmlFor="review_note">Review Note (optional, sent to family)</Label>
                      <Input
                        id="review_note"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="e.g. Verified with area coordinator"
                      />
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <Button onClick={() => handleDecision('approved')}>
                        <Check className="w-4 h-4" /> {t('common.approve')} & Apply
                      </Button>
                      <Button variant="danger" onClick={() => handleDecision('rejected')}>
                        <X className="w-4 h-4" /> {t('common.reject')}
                      </Button>
                    </div>
                  </div>
                ) : (
                  active.review_note && (
                    <div className="p-3.5 rounded-xl bg-[#FBF8F1] text-sm">
                      <strong>Review Note:</strong> {active.review_note}
                    </div>
                  )
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
