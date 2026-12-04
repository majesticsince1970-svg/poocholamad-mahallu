import React, { useMemo } from 'react'
import { Link } from 'react-router-dom'
import qrcode from 'qrcode-generator'
import { AlertTriangle } from 'lucide-react'
import { isSupabaseConfigured } from '@/lib/supabase'
import { useMahalluDb } from '@/lib/queries'
import { Card, CardContent, Skeleton } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'

/** QR code as inline SVG (no network, prints sharply) */
export const QrSvg: React.FC<{ value: string; size?: number; className?: string }> = ({ value, size = 112, className }) => {
  const svg = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(value)
    qr.make()
    return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })
  }, [value])
  return (
    <div
      className={cn('bg-white', className)}
      style={{ width: size, height: size }}
      // createSvgTag output is generated locally from our own string
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}

export const StatCard: React.FC<{
  label: string
  value: React.ReactNode
  sub?: React.ReactNode
  to?: string
  tone?: 'green' | 'coral' | 'gold' | 'dark' | 'violet' | 'sky'
}> = ({ label, value, sub, to, tone = 'green' }) => {
  const tones = {
    green: 'bg-[#0E8A62] text-white',
    coral: 'bg-[#EF6B4F] text-white',
    gold: 'bg-[#E9A93A] text-[#073B33]',
    dark: 'bg-[#073B33] text-white',
    violet: 'bg-[#6D5BD0] text-white',
    sky: 'bg-[#2F80ED] text-white',
  }
  const body = (
    <div className={cn('rounded-2xl p-4 h-full transition-transform', tones[tone], to && 'hover:-translate-y-0.5')}>
      <div className="text-xs opacity-90">{label}</div>
      <div className="text-2xl font-bold mt-1 leading-tight">{value}</div>
      {sub && <div className="text-xs opacity-90 mt-1">{sub}</div>}
    </div>
  )
  return to ? <Link to={to} className="block">{body}</Link> : body
}

export const NeedsLiveDb: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  if (isSupabaseConfigured) return <>{children}</>
  return (
    <Card>
      <CardContent className="p-6 flex gap-3 items-start">
        <AlertTriangle className="w-5 h-5 text-[#E9A93A] shrink-0 mt-0.5" />
        <div>
          <h2 className="font-bold text-[#073B33]">Live database needed</h2>
          <p className="text-sm text-[#5A6D66] mt-1">
            Subscriptions and accounts work only with the live Supabase database. Add VITE_SUPABASE_URL and
            VITE_SUPABASE_ANON_KEY to the .env file and restart the app.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

export const LoadingBlock: React.FC = () => (
  <div className="space-y-3">
    <Skeleton className="h-24 w-full" />
    <Skeleton className="h-64 w-full" />
  </div>
)

export const ErrorBlock: React.FC<{ error: unknown }> = ({ error }) => (
  <Card>
    <CardContent className="p-5 text-sm text-[#B43B22]">
      {error instanceof Error ? error.message : 'Something went wrong while loading.'}
    </CardContent>
  </Card>
)

/** Name lookups from the main Mahallu data (households, areas, users, members) */
export function useLookups() {
  const { data: db } = useMahalluDb()
  return useMemo(() => {
    const households = db?.households ?? []
    const areas = db?.areas ?? []
    const members = db?.members ?? []
    const users = db?.users ?? []
    const hh = new Map(households.map((h) => [h.id, h]))
    const area = new Map(areas.map((a) => [a.id, a]))
    const member = new Map(members.map((m) => [m.id, m]))
    const user = new Map(users.map((u) => [u.id, u]))
    const headOf = (householdId: string) => {
      const h = hh.get(householdId)
      return h?.head_member_id ? member.get(h.head_member_id) : undefined
    }
    return { db, households, areas, members, users, hh, area, member, user, headOf, settings: db?.settings }
  }, [db])
}

export const Th: React.FC<React.ThHTMLAttributes<HTMLTableCellElement>> = ({ className, ...p }) => (
  <th className={cn('text-left font-medium text-[#6B7E77] px-3 py-2.5 bg-[#FBF8F1] border-b border-[#F0EAE0] whitespace-nowrap', className)} {...p} />
)
export const Td: React.FC<React.TdHTMLAttributes<HTMLTableCellElement>> = ({ className, ...p }) => (
  <td className={cn('px-3 py-2.5 border-b border-[#F4EFE6] align-top', className)} {...p} />
)

export function waLink(phone: string | null | undefined, text: string): string | null {
  if (!phone) return null
  const digits = phone.replace(/\D/g, '')
  const to = digits.length === 10 ? `91${digits}` : digits
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`
}
