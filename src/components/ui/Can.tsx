import React from 'react'
import { useAuth } from '@/features/auth/AuthContext'
import { can, type PermissionAction, type PermissionResource } from '@/lib/permissions'

interface CanProps {
  action: PermissionAction
  resource: PermissionResource
  fallback?: React.ReactNode
  children: React.ReactNode
}

export const Can: React.FC<CanProps> = ({ action, resource, fallback = null, children }) => {
  const { user } = useAuth()
  if (!can(user, action, resource)) {
    return <>{fallback}</>
  }
  return <>{children}</>
}
