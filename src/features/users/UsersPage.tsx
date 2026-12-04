import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { UserPlus, KeyRound, Power } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthContext'
import { useMahalluDb, useInvalidateMahallu } from '@/lib/queries'
import { apiCreateUser, apiResetUserPin, apiToggleUserActive } from '@/lib/api'
import { ROLE_LABELS } from '@/lib/permissions'
import { formatDateTime, formatPhoneDisplay, normalizeIndianPhone } from '@/lib/formatters'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { Badge, Button, Card, CardContent, CardHeader, Input, Label, Select } from '@/components/ui/primitives'
import type { AppRole } from '@/types/domain'

export const UsersPage: React.FC = () => {
  const { t } = useTranslation()
  const { user: currentUser } = useAuth()
  const { data: db } = useMahalluDb()
  const invalidate = useInvalidateMahallu()

  const [showAdd, setShowAdd] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('+91')
  const [role, setRole] = useState<AppRole>('coordinator')
  const [pin, setPin] = useState('')
  const [householdId, setHouseholdId] = useState('')
  const [selectedAreas, setSelectedAreas] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)

  if (!db || !currentUser) return null

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !phone.trim()) return
    if (role !== 'household' && pin && !/^[0-9]{4}$/.test(pin.trim())) {
      toast.error('Admin PIN must be exactly 4 digits')
      return
    }
    setSubmitting(true)
    try {
      await apiCreateUser(currentUser, {
        display_name: name.trim(),
        phone: normalizeIndianPhone(phone),
        role,
        household_id: householdId || null,
        area_ids: role === 'coordinator' ? selectedAreas : [],
        pin: role === 'household' ? null : pin.trim() || null,
      })
      invalidate()
      setShowAdd(false)
      setName('')
      setPhone('+91')
      setPin('')
      setSelectedAreas([])
      toast.success('Auth user & profile created successfully (PIN hashed server-side)')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create user')
    } finally {
      setSubmitting(false)
    }
  }

  const toggleActive = async (id: string) => {
    const target = db.users.find((u) => u.id === id)
    if (!target) return
    try {
      await apiToggleUserActive(currentUser, target)
      invalidate()
      toast.success(`${target.display_name} ${target.is_active ? 'deactivated' : 'activated'}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed')
    }
  }

  const resetPin = async (id: string) => {
    const target = db.users.find((u) => u.id === id)
    if (!target) return
    const nextPin = window.prompt(`Enter new 4-digit Admin PIN for ${target.display_name}:`)
    if (!nextPin) return
    if (!/^[0-9]{4}$/.test(nextPin.trim())) {
      toast.error('PIN must be exactly 4 digits')
      return
    }
    try {
      await apiResetUserPin(currentUser, target, nextPin.trim())
      invalidate()
      toast.success(`Admin PIN updated securely for ${target.display_name}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'PIN reset failed')
    }
  }

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: t('nav.dashboard'), to: '/admin' }, { label: t('nav.users') }]} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#073B33]">{t('nav.users')}</h1>
          <p className="text-sm text-[#5A6D66]">
            Creates Supabase Auth accounts + profile records, manages coordinator areas, and sets server-hashed 4-digit admin PINs
          </p>
        </div>
        <Button size="sm" onClick={() => setShowAdd((v) => !v)}>
          <UserPlus className="w-4 h-4" /> {showAdd ? 'Close' : 'Add User'}
        </Button>
      </div>

      {showAdd && (
        <Card>
          <CardHeader><h2 className="font-bold text-[#073B33]">New User Login</h2></CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div><Label>Display Name *</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
                <div><Label>Phone *</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} required /></div>
                <div>
                  <Label>Role</Label>
                  <Select value={role} onChange={(e) => setRole(e.target.value as AppRole)}>
                    <option value="super_admin">Super Admin</option>
                    <option value="committee_admin">Committee Admin</option>
                    <option value="treasurer">Treasurer</option>
                    <option value="coordinator">Area Coordinator</option>
                    <option value="household">Household Member</option>
                  </Select>
                </div>
                {role !== 'household' && (
                  <div>
                    <Label>Initial 4-Digit PIN</Label>
                    <Input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="Optional"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                    />
                  </div>
                )}
                <div>
                  <Label>Linked Household</Label>
                  <Select value={householdId} onChange={(e) => setHouseholdId(e.target.value)}>
                    <option value="">None</option>
                    {db.households.map((h) => (
                      <option key={h.id} value={h.id}>{h.house_code} — {h.house_name}</option>
                    ))}
                  </Select>
                </div>
              </div>
              {role === 'coordinator' && (
                <div>
                  <Label>Assigned Areas (for Coordinator)</Label>
                  <div className="flex flex-wrap gap-2">
                    {db.areas.map((a) => {
                      const active = selectedAreas.includes(a.id)
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() =>
                            setSelectedAreas((prev) =>
                              active ? prev.filter((x) => x !== a.id) : [...prev, a.id]
                            )
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                            active ? 'bg-[#0E8A62] text-white border-[#0E8A62]' : 'bg-white border-[#D8CFC0]'
                          }`}
                        >
                          {a.code} — {a.name_en}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? 'Creating...' : 'Create Login'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FBF8F1] border-b border-[#E7E0D3] text-xs uppercase text-[#5A6D66]">
              <tr>
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Scope / Household</th>
                <th className="py-3 px-4">Last Login</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAE0]">
              {db.users.map((u) => {
                const hh = u.household_id ? db.households.find((h) => h.id === u.household_id) : null
                return (
                  <tr key={u.id} className="hover:bg-[#FBF8F1]/70">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#073B33]">{u.display_name}</div>
                      <div className="text-xs font-mono text-[#6B7E77]">{formatPhoneDisplay(u.phone)}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone={u.role === 'super_admin' ? 'dark' : u.role === 'household' ? 'violet' : 'green'}>
                        {ROLE_LABELS[u.role].en}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-xs space-y-1">
                      {hh && (
                        <div>
                          <EntityLink type="household" id={hh.id} label={`${hh.house_code} · ${hh.house_name}`} />
                        </div>
                      )}
                      {u.area_ids.length > 0 && (
                        <div className="text-[#2F80ED] font-medium">
                          Areas: {db.areas.filter((a) => u.area_ids.includes(a.id)).map((a) => a.code).join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#6B7E77] whitespace-nowrap">
                      {formatDateTime(u.last_login_at)}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone={u.is_active ? 'green' : 'coral'}>{u.is_active ? 'Active' : 'Inactive'}</Badge>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex gap-1.5">
                        {u.role !== 'household' && (
                          <Button size="sm" variant="outline" onClick={() => resetPin(u.id)} title="Reset Admin PIN">
                            <KeyRound className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        {u.id !== currentUser.id && (
                          <Button size="sm" variant="outline" onClick={() => toggleActive(u.id)} title="Toggle Active">
                            <Power className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
