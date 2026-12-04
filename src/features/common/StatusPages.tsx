import React from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ShieldAlert, Compass, Layers } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { isAdminRole } from '@/lib/permissions'
import { Button, Card, CardContent, Badge } from '@/components/ui/primitives'

export const NoPermissionPage: React.FC = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const home = user ? (isAdminRole(user.role) ? '/admin' : '/my') : '/'

  return (
    <div className="max-w-lg mx-auto px-4 py-16">
      <Card>
        <CardContent className="p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#EF6B4F]/15 text-[#EF6B4F] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-[#073B33]">{t('common.noPermissionTitle')}</h1>
          <p className="text-sm text-[#5A6D66]">{t('common.noPermissionDesc')}</p>
          <div className="pt-2">
            <Link to={home}>
              <Button>{t('common.goHome')}</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export const NotFoundPage: React.FC = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const home = user ? (isAdminRole(user.role) ? '/admin' : '/my') : '/'

  return (
    <div className="max-w-lg mx-auto px-4 py-16">
      <Card>
        <CardContent className="p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#E9A93A]/20 text-[#9A680D] flex items-center justify-center mx-auto">
            <Compass className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-[#073B33]">404 — Page Not Found</h1>
          <p className="text-sm text-[#5A6D66]">
            The record or page you are looking for could not be found. Use Global Search (⌘K) or return home.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link to={home}>
              <Button>{t('common.goHome')}</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export const PhasePlaceholderPage: React.FC<{
  title: string
  phase: string
  description: string
  backTo?: string
}> = ({ title, phase, description, backTo = '/admin' }) => {
  const { t } = useTranslation()
  return (
    <div className="max-w-2xl mx-auto py-8">
      <Card>
        <CardContent className="p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#0E8A62]/10 text-[#0E8A62] flex items-center justify-center mx-auto">
            <Layers className="w-6 h-6" />
          </div>
          <Badge tone="gold">{phase}</Badge>
          <h1 className="text-2xl font-bold text-[#073B33]">{title}</h1>
          <p className="text-sm text-[#5A6D66] max-w-lg mx-auto">{description}</p>
          <p className="text-xs text-[#6B7E77]">{t('common.phaseComingSoon')}</p>
          <div className="pt-2">
            <Link to={backTo}>
              <Button variant="outline">{t('common.back')}</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
