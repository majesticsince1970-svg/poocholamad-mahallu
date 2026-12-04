import React from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

export type EntityType =
  | 'household'
  | 'member'
  | 'area'
  | 'payment'
  | 'transaction'
  | 'fund'
  | 'person'
  | 'committee'
  | 'post'
  | 'change_request'
  | 'my_member'
  | 'my_receipt'
  | 'public_post'

interface EntityLinkProps {
  type: EntityType
  id: string
  label: React.ReactNode
  className?: string
  subtle?: boolean
}

export function getEntityPath(type: EntityType, id: string): string {
  switch (type) {
    case 'household':
      return `/admin/households/${id}`
    case 'member':
      return `/admin/members/${id}`
    case 'area':
      return `/admin/areas/${id}`
    case 'payment':
      return `/admin/payments/${id}`
    case 'transaction':
      return `/admin/accounts/transactions/${id}`
    case 'fund':
      return `/admin/accounts/funds/${id}`
    case 'person':
      return `/admin/people/${id}`
    case 'committee':
      return `/admin/committees/${id}`
    case 'post':
      return `/admin/posts/${id}`
    case 'change_request':
      return `/admin/approvals?selected=${id}`
    case 'my_member':
      return `/my/family/members/${id}`
    case 'my_receipt':
      return `/my/receipts/${id}`
    case 'public_post':
      return `/news/${id}`
  }
}

export const EntityLink: React.FC<EntityLinkProps> = ({
  type,
  id,
  label,
  className,
  subtle = false,
}) => {
  return (
    <Link
      to={getEntityPath(type, id)}
      className={cn(
        subtle
          ? 'text-[#073B33] hover:text-[#0E8A62] hover:underline underline-offset-2 transition-colors'
          : 'font-medium text-[#0E8A62] hover:text-[#073B33] hover:underline underline-offset-2 transition-colors',
        className
      )}
    >
      {label}
    </Link>
  )
}
