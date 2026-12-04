import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, isSupabaseConfigured } from './supabase'
import { apiGlobalSearch, apiVerifyPublicToken, fetchMahalluDb } from './api'
import { canAccessHousehold, canSeeVisibility } from './permissions'
import { useAuth } from '@/features/auth/AuthContext'

export function useMahalluDb() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['mahallu-db', user?.id ?? 'anon', user?.role ?? 'public'],
    queryFn: () => fetchMahalluDb(user),
    staleTime: isSupabaseConfigured ? 10_000 : 0,
  })
}

export function useVisibleHouseholds() {
  const { user } = useAuth()
  const query = useMahalluDb()
  const households = (query.data?.households ?? []).filter(
    (h) => (!h.deleted_at || user?.role === 'super_admin') && canAccessHousehold(user, h.id, h.area_id)
  )
  return { ...query, data: households }
}

export function useVisibleMembers() {
  const { data: households } = useVisibleHouseholds()
  const query = useMahalluDb()
  const allowedIds = new Set(households.map((h) => h.id))
  const members = (query.data?.members ?? []).filter((m) => !m.deleted_at && allowedIds.has(m.household_id))
  return { ...query, data: members }
}

export function useDirectoryPeople() {
  const { user } = useAuth()
  const query = useMahalluDb()
  const people = (query.data?.people ?? [])
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((p) => {
      const showContact = canSeeVisibility(user, p.phone_visibility)
      return {
        ...p,
        phone: showContact ? p.phone : null,
        whatsapp: showContact ? p.whatsapp : null,
        email: showContact ? p.email : null,
      }
    })
  return { ...query, data: people }
}

export function useGlobalSearch(queryText: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['global-search', user?.id, queryText],
    queryFn: () => apiGlobalSearch(user, queryText),
    enabled: queryText.trim().length >= 2 && Boolean(user),
    staleTime: 5_000,
  })
}

export function useVerifyToken(token: string) {
  return useQuery({
    queryKey: ['verify-token', token],
    queryFn: () => apiVerifyPublicToken(token),
    enabled: Boolean(token),
  })
}

export function useInvalidateMahallu() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['mahallu-db'] })
}

/**
 * Live Supabase Realtime subscription on change_requests, notifications, households & members.
 * Approvals on one device immediately reflect on other connected devices without reload.
 */
export function useRealtimeSync() {
  const { user } = useAuth()
  const qc = useQueryClient()

  useEffect(() => {
    const client = supabase
    if (!isSupabaseConfigured || !client || !user) return

    const channel = client
      .channel(`mahallu-live-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'change_requests' }, () => {
        qc.invalidateQueries({ queryKey: ['mahallu-db'] })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
        qc.invalidateQueries({ queryKey: ['mahallu-db'] })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'households' }, () => {
        qc.invalidateQueries({ queryKey: ['mahallu-db'] })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'members' }, () => {
        qc.invalidateQueries({ queryKey: ['mahallu-db'] })
      })
      .subscribe()

    return () => {
      client.removeChannel(channel)
    }
  }, [user?.id, qc])
}
