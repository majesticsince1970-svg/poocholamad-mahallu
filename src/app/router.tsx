import React, { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, useParams } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { can, isAdminRole, type PermissionAction, type PermissionResource } from '@/lib/permissions'
import { PublicLayout } from './layouts/PublicLayout'
import { HouseholdLayout } from './layouts/HouseholdLayout'
import { AdminLayout } from './layouts/AdminLayout'
import { NoPermissionPage, NotFoundPage, PhasePlaceholderPage } from '@/features/common/StatusPages'
import { useMahalluDb } from '@/lib/queries'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { EntityLink } from '@/components/ui/EntityLink'
import { Badge, Card, CardContent, CardHeader, Skeleton } from '@/components/ui/primitives'
import { formatDate, formatINR } from '@/lib/formatters'

// Lazy-loaded route chunks (keeps initial mobile bundle small)
const PublicHomePage = lazy(() => import('@/features/public/PublicPages').then((m) => ({ default: m.PublicHomePage })))
const PublicNewsListPage = lazy(() => import('@/features/public/PublicPages').then((m) => ({ default: m.PublicNewsListPage })))
const PublicNewsDetailPage = lazy(() => import('@/features/public/PublicPages').then((m) => ({ default: m.PublicNewsDetailPage })))
const PublicCommitteePage = lazy(() => import('@/features/public/PublicPages').then((m) => ({ default: m.PublicCommitteePage })))
const PublicAboutPage = lazy(() => import('@/features/public/PublicPages').then((m) => ({ default: m.PublicAboutPage })))
const VerifyTokenPage = lazy(() => import('@/features/public/PublicPages').then((m) => ({ default: m.VerifyTokenPage })))
const PrivacyPage = lazy(() => import('@/features/public/PublicPages').then((m) => ({ default: m.PrivacyPage })))

const LoginPage = lazy(() => import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage })))
const VerifyOtpPage = lazy(() => import('@/features/auth/LoginPage').then((m) => ({ default: m.VerifyOtpPage })))

const MyHomePage = lazy(() => import('@/features/my/MyPages').then((m) => ({ default: m.MyHomePage })))
const MyFamilyPage = lazy(() => import('@/features/my/MyPages').then((m) => ({ default: m.MyFamilyPage })))
const MyMemberDetailPage = lazy(() => import('@/features/my/MyPages').then((m) => ({ default: m.MyMemberDetailPage })))
const MyChangeRequestNewPage = lazy(() => import('@/features/my/MyPages').then((m) => ({ default: m.MyChangeRequestNewPage })))
const MyRequestsPage = lazy(() => import('@/features/my/MyPages').then((m) => ({ default: m.MyRequestsPage })))
const MyDuesPage = lazy(() => import('@/features/my/MyPages').then((m) => ({ default: m.MyDuesPage })))
const MyReceiptDetailPage = lazy(() => import('@/features/my/MyPages').then((m) => ({ default: m.MyReceiptDetailPage })))
const MyNewsPage = lazy(() => import('@/features/my/MyPages').then((m) => ({ default: m.MyNewsPage })))
const MyContactsPage = lazy(() => import('@/features/my/MyPages').then((m) => ({ default: m.MyContactsPage })))
const MyProfilePage = lazy(() => import('@/features/my/MyPages').then((m) => ({ default: m.MyProfilePage })))

const AdminDashboardPage = lazy(() => import('@/features/dashboard/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })))
const HouseholdsListPage = lazy(() => import('@/features/households/HouseholdsListPage').then((m) => ({ default: m.HouseholdsListPage })))
const HouseholdFormPage = lazy(() => import('@/features/households/HouseholdFormPage').then((m) => ({ default: m.HouseholdFormPage })))
const HouseholdDetailPage = lazy(() => import('@/features/households/HouseholdDetailPage').then((m) => ({ default: m.HouseholdDetailPage })))
const MembersListPage = lazy(() => import('@/features/members/MembersPages').then((m) => ({ default: m.MembersListPage })))
const MemberDetailPage = lazy(() => import('@/features/members/MembersPages').then((m) => ({ default: m.MemberDetailPage })))
const ApprovalsPage = lazy(() => import('@/features/approvals/ApprovalsPage').then((m) => ({ default: m.ApprovalsPage })))
const AreasListPage = lazy(() => import('@/features/areas/AreasPages').then((m) => ({ default: m.AreasListPage })))
const AreaDetailPage = lazy(() => import('@/features/areas/AreasPages').then((m) => ({ default: m.AreaDetailPage })))
const PeopleListPage = lazy(() => import('@/features/directory/DirectoryPages').then((m) => ({ default: m.PeopleListPage })))
const PersonDetailPage = lazy(() => import('@/features/directory/DirectoryPages').then((m) => ({ default: m.PersonDetailPage })))
const CommitteesListPage = lazy(() => import('@/features/directory/DirectoryPages').then((m) => ({ default: m.CommitteesListPage })))
const CommitteeDetailPage = lazy(() => import('@/features/directory/DirectoryPages').then((m) => ({ default: m.CommitteeDetailPage })))
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const UsersPage = lazy(() => import('@/features/users/UsersPage').then((m) => ({ default: m.UsersPage })))
const AuditLogPage = lazy(() => import('@/features/audit/AuditLogPage').then((m) => ({ default: m.AuditLogPage })))
const SubscriptionsOverviewPage = lazy(() => import('@/features/finance/SubscriptionPages').then((m) => ({ default: m.SubscriptionsOverviewPage })))
const PendingDuesPage = lazy(() => import('@/features/finance/SubscriptionPages').then((m) => ({ default: m.PendingDuesPage })))
const RecordPaymentPage = lazy(() => import('@/features/finance/SubscriptionPages').then((m) => ({ default: m.RecordPaymentPage })))
const GenerateDuesPage = lazy(() => import('@/features/finance/SubscriptionPages').then((m) => ({ default: m.GenerateDuesPage })))
const PaymentsListPage = lazy(() => import('@/features/finance/PaymentPages').then((m) => ({ default: m.PaymentsListPage })))
const PaymentDetailPage = lazy(() => import('@/features/finance/PaymentPages').then((m) => ({ default: m.PaymentDetailPage })))
const AccountsOverviewPage = lazy(() => import('@/features/finance/AccountPages').then((m) => ({ default: m.AccountsOverviewPage })))
const TransactionsListPage = lazy(() => import('@/features/finance/AccountPages').then((m) => ({ default: m.TransactionsListPage })))
const TransactionFormPage = lazy(() => import('@/features/finance/AccountPages').then((m) => ({ default: m.TransactionFormPage })))
const TransactionDetailPage = lazy(() => import('@/features/finance/AccountPages').then((m) => ({ default: m.TransactionDetailPage })))
const FundDetailPage = lazy(() => import('@/features/finance/AccountPages').then((m) => ({ default: m.FundDetailPage })))
const MoneyBookPage = lazy(() => import('@/features/finance/AccountPages').then((m) => ({ default: m.MoneyBookPage })))
const FundTransfersPage = lazy(() => import('@/features/finance/AccountPages').then((m) => ({ default: m.FundTransfersPage })))
const ReportsHubPage = lazy(() => import('@/features/finance/ReportPages').then((m) => ({ default: m.ReportsHubPage })))
const IncomeExpenditureReport = lazy(() => import('@/features/finance/ReportPages').then((m) => ({ default: m.IncomeExpenditureReport })))
const CollectionReport = lazy(() => import('@/features/finance/ReportPages').then((m) => ({ default: m.CollectionReport })))
const HouseholdStatementReport = lazy(() => import('@/features/finance/ReportPages').then((m) => ({ default: m.HouseholdStatementReport })))
const CollectorReport = lazy(() => import('@/features/finance/ReportPages').then((m) => ({ default: m.CollectorReport })))
const CsvImportPage = lazy(() => import('@/features/import/CsvImportPage').then((m) => ({ default: m.CsvImportPage })))

const PageLoader: React.FC = () => (
  <div className="max-w-5xl mx-auto p-6 space-y-4">
    <Skeleton className="h-8 w-56" />
    <Skeleton className="h-36 w-full" />
    <Skeleton className="h-48 w-full" />
  </div>
)

const Lazy: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Suspense fallback={<PageLoader />}>{children}</Suspense>
)

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth()
  if (loading) return <PageLoader />
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

const RequireAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth()
  if (loading) return <PageLoader />
  if (!user) return <Navigate to="/login" replace />
  if (!isAdminRole(user.role)) return <NoPermissionPage />
  return <>{children}</>
}

const RequirePermission: React.FC<{
  resource: PermissionResource
  action?: PermissionAction
  children: React.ReactNode
}> = ({ resource, action = 'view', children }) => {
  const { user, loading } = useAuth()
  if (loading) return <PageLoader />
  if (!user) return <Navigate to="/login" replace />
  if (!can(user, action, resource)) return <NoPermissionPage />
  return <>{children}</>
}

export const router = createBrowserRouter([
  // 1. Public Routes
  {
    path: '/',
    element: <PublicLayout />,
    children: [
      { index: true, element: <Lazy><PublicHomePage /></Lazy> },
      { path: 'news', element: <Lazy><PublicNewsListPage /></Lazy> },
      { path: 'news/:id', element: <Lazy><PublicNewsDetailPage /></Lazy> },
      { path: 'committee', element: <Lazy><PublicCommitteePage /></Lazy> },
      { path: 'about', element: <Lazy><PublicAboutPage /></Lazy> },
      { path: 'verify/:token', element: <Lazy><VerifyTokenPage /></Lazy> },
      { path: 'privacy', element: <Lazy><PrivacyPage /></Lazy> },
      { path: 'login', element: <Lazy><LoginPage /></Lazy> },
      { path: 'login/verify', element: <Lazy><VerifyOtpPage /></Lazy> },
      { path: 'no-permission', element: <NoPermissionPage /> },
    ],
  },

  // 2. Household (Member) Portal Routes
  {
    path: '/my',
    element: (
      <RequireAuth>
        <HouseholdLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Lazy><MyHomePage /></Lazy> },
      { path: 'family', element: <Lazy><MyFamilyPage /></Lazy> },
      { path: 'family/members/:id', element: <Lazy><MyMemberDetailPage /></Lazy> },
      { path: 'family/request/new', element: <Lazy><MyChangeRequestNewPage /></Lazy> },
      { path: 'requests', element: <Lazy><MyRequestsPage /></Lazy> },
      { path: 'dues', element: <Lazy><MyDuesPage /></Lazy> },
      { path: 'receipts', element: <Lazy><MyDuesPage /></Lazy> },
      { path: 'receipts/:id', element: <Lazy><MyReceiptDetailPage /></Lazy> },
      { path: 'news', element: <Lazy><MyNewsPage /></Lazy> },
      { path: 'news/:id', element: <Lazy><MyNewsPage /></Lazy> },
      { path: 'contacts', element: <Lazy><MyContactsPage /></Lazy> },
      {
        path: 'certificates',
        element: (
          <PhasePlaceholderPage
            title="Certificates"
            phase="Phase 4"
            description="Request Residence, Membership, NOC, and Nikah certificates and download verified PDFs with QR codes."
            backTo="/my"
          />
        ),
      },
      { path: 'profile', element: <Lazy><MyProfilePage /></Lazy> },
    ],
  },

  // 3. Admin Routes
  {
    path: '/admin',
    element: (
      <RequireAdmin>
        <AdminLayout />
      </RequireAdmin>
    ),
    children: [
      { index: true, element: <Lazy><AdminDashboardPage /></Lazy> },
      {
        path: 'households',
        element: <RequirePermission resource="households"><Lazy><HouseholdsListPage /></Lazy></RequirePermission>,
      },
      {
        path: 'households/new',
        element: <RequirePermission resource="households" action="create"><Lazy><HouseholdFormPage /></Lazy></RequirePermission>,
      },
      {
        path: 'households/:id',
        element: <RequirePermission resource="households"><Lazy><HouseholdDetailPage /></Lazy></RequirePermission>,
      },
      {
        path: 'households/:id/edit',
        element: <RequirePermission resource="households" action="edit"><Lazy><HouseholdFormPage /></Lazy></RequirePermission>,
      },
      {
        path: 'members',
        element: <RequirePermission resource="members"><Lazy><MembersListPage /></Lazy></RequirePermission>,
      },
      {
        path: 'members/:id',
        element: <RequirePermission resource="members"><Lazy><MemberDetailPage /></Lazy></RequirePermission>,
      },
      {
        path: 'approvals',
        element: <RequirePermission resource="approvals"><Lazy><ApprovalsPage /></Lazy></RequirePermission>,
      },
      {
        path: 'areas',
        element: <RequirePermission resource="areas"><Lazy><AreasListPage /></Lazy></RequirePermission>,
      },
      {
        path: 'areas/:id',
        element: <RequirePermission resource="areas"><Lazy><AreaDetailPage /></Lazy></RequirePermission>,
      },
      {
        path: 'people',
        element: <RequirePermission resource="people"><Lazy><PeopleListPage /></Lazy></RequirePermission>,
      },
      {
        path: 'people/:id',
        element: <RequirePermission resource="people"><Lazy><PersonDetailPage /></Lazy></RequirePermission>,
      },
      {
        path: 'committees',
        element: <RequirePermission resource="committees"><Lazy><CommitteesListPage /></Lazy></RequirePermission>,
      },
      {
        path: 'committees/:id',
        element: <RequirePermission resource="committees"><Lazy><CommitteeDetailPage /></Lazy></RequirePermission>,
      },
      {
        path: 'settings',
        element: <RequirePermission resource="settings"><Lazy><SettingsPage /></Lazy></RequirePermission>,
      },
      {
        path: 'users',
        element: <RequirePermission resource="users"><Lazy><UsersPage /></Lazy></RequirePermission>,
      },
      {
        path: 'audit',
        element: <RequirePermission resource="audit"><Lazy><AuditLogPage /></Lazy></RequirePermission>,
      },
      {
        path: 'import',
        element: <RequirePermission resource="import"><Lazy><CsvImportPage /></Lazy></RequirePermission>,
      },
      { path: 'subscriptions', element: <RequirePermission resource="subscriptions"><Lazy><SubscriptionsOverviewPage /></Lazy></RequirePermission> },
      { path: 'subscriptions/pending', element: <RequirePermission resource="subscriptions"><Lazy><PendingDuesPage /></Lazy></RequirePermission> },
      { path: 'subscriptions/record', element: <RequirePermission resource="payments" action="create"><Lazy><RecordPaymentPage /></Lazy></RequirePermission> },
      { path: 'subscriptions/generate', element: <RequirePermission resource="subscriptions" action="manage"><Lazy><GenerateDuesPage /></Lazy></RequirePermission> },
      { path: 'payments', element: <RequirePermission resource="payments"><Lazy><PaymentsListPage /></Lazy></RequirePermission> },
      { path: 'payments/:id', element: <RequirePermission resource="payments"><Lazy><PaymentDetailPage /></Lazy></RequirePermission> },
      { path: 'accounts', element: <RequirePermission resource="accounts"><Lazy><AccountsOverviewPage /></Lazy></RequirePermission> },
      { path: 'accounts/transactions', element: <RequirePermission resource="accounts"><Lazy><TransactionsListPage /></Lazy></RequirePermission> },
      { path: 'accounts/transactions/new', element: <RequirePermission resource="accounts" action="create"><Lazy><TransactionFormPage /></Lazy></RequirePermission> },
      { path: 'accounts/transactions/:id', element: <RequirePermission resource="accounts"><Lazy><TransactionDetailPage /></Lazy></RequirePermission> },
      { path: 'accounts/funds/:id', element: <RequirePermission resource="accounts"><Lazy><FundDetailPage /></Lazy></RequirePermission> },
      { path: 'accounts/book/:accountId', element: <RequirePermission resource="accounts"><Lazy><MoneyBookPage /></Lazy></RequirePermission> },
      { path: 'accounts/transfers', element: <RequirePermission resource="accounts"><Lazy><FundTransfersPage /></Lazy></RequirePermission> },
      { path: 'reports', element: <RequirePermission resource="reports"><Lazy><ReportsHubPage /></Lazy></RequirePermission> },
      { path: 'reports/income-expenditure', element: <RequirePermission resource="reports"><Lazy><IncomeExpenditureReport /></Lazy></RequirePermission> },
      { path: 'reports/collection', element: <RequirePermission resource="reports"><Lazy><CollectionReport /></Lazy></RequirePermission> },
      { path: 'reports/household-statement', element: <RequirePermission resource="reports"><Lazy><HouseholdStatementReport /></Lazy></RequirePermission> },
      { path: 'reports/collector', element: <RequirePermission resource="reports"><Lazy><CollectorReport /></Lazy></RequirePermission> },
      {
        path: 'posts/*',
        element: (
          <PhasePlaceholderPage
            title="Posts, Notices & Janaza Workflow"
            phase="Phase 3"
            description="Bilingual notice publishing, audience targeting, and death/janaza notice workflow linked to the census."
          />
        ),
      },
      {
        path: 'whatsapp/*',
        element: (
          <PhasePlaceholderPage
            title="WhatsApp Business Broadcasts & Templates"
            phase="Phase 3"
            description="Official WhatsApp Cloud API broadcasts with cost estimator, delivery/read dashboard, and automated reminders."
          />
        ),
      },
      {
        path: 'records/*',
        element: (
          <PhasePlaceholderPage
            title="Qabarstan, Nikah, Certificates, Welfare & Assets"
            phase="Phase 4"
            description="Qabarstan plot map, Nikah register, QR-verified certificates, private welfare cases, complaints & Waqf assets."
          />
        ),
      },
    ],
  },

  { path: '*', element: <NotFoundPage /> },
])
