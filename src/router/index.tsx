import { createBrowserRouter } from 'react-router-dom'
import AppLayout from '../components/layout/AppLayout.tsx'
import AdminDashboardPage from '../pages/admin/dashboard/DashboardPage.tsx'
import AdminPlansPage from '../pages/admin/plans/PlansPage.tsx'
import AdminShopsPage from '../pages/admin/shops/ShopsPage.tsx'
import AdminStatsPage from '../pages/admin/stats/StatsPage.tsx'
import AdminSubscriptionsPage from '../pages/admin/subscriptions/SubscriptionsPage.tsx'
import AdminUsersPage from '../pages/admin/users/UsersPage.tsx'
import AuthCallbackPage from '../pages/auth/AuthCallbackPage.tsx'
import InvitePage from '../pages/auth/InvitePage.tsx'
import PendingApprovalPage from '../pages/auth/PendingApprovalPage.tsx'
import LoginPage from '../pages/auth/LoginPage.tsx'
import SignupPage from '../pages/auth/SignupPage.tsx'
import SignupProfilePage from '../pages/auth/SignupProfilePage.tsx'
import OwnerDashboardPage from '../pages/owner/dashboard/DashboardPage.tsx'
import SettingsPage from '../pages/owner/settings/SettingsPage.tsx'
import OwnerStatsPage from '../pages/owner/stats/StatsPage.tsx'
import SubscriptionPage from '../pages/owner/subscription/SubscriptionPage.tsx'
import PlansPage from '../pages/public/PlansPage.tsx'
import BookingsPage from '../pages/shared/bookings/BookingsPage.tsx'
import CustomersPage from '../pages/shared/customers/CustomersPage.tsx'
import RevenuesPage from '../pages/shared/revenues/RevenuesPage.tsx'
import ServicesPage from '../pages/shared/services/ServicesPage.tsx'
import StaffPage from '../pages/shared/staff/StaffPage.tsx'
import ShopDashboardPage from '../pages/shop/dashboard/DashboardPage.tsx'
import PrivateRoute from './PrivateRoute.tsx'

export const router = createBrowserRouter([
  { path: '/', element: <PlansPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/auth/callback', element: <AuthCallbackPage /> },
  { path: '/signup', element: <SignupPage /> },
  { path: '/signup/profile', element: <SignupProfilePage /> },
  { path: '/invite/:token', element: <InvitePage /> },
  {
    path: '/pending',
    element: (
      <PrivateRoute>
        <PendingApprovalPage />
      </PrivateRoute>
    ),
  },

  // ─── SUPER_ADMIN ──────────────────────────
  {
    path: '/admin/dashboard',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminDashboardPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/plans',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminPlansPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/users',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminUsersPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/shops',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminShopsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/subscriptions',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminSubscriptionsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/stats',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminStatsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },

  // ─── OWNER ────────────────────────────────
  {
    path: '/owner/dashboard',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <OwnerDashboardPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/bookings',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <BookingsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/customers',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <CustomersPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/services',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <ServicesPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/staff',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <StaffPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/revenues',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <RevenuesPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/stats',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <OwnerStatsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/settings',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <SettingsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/subscription',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <SubscriptionPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },

  // ─── MANAGER / STAFF ──────────────────────
  {
    path: '/shop/dashboard',
    element: (
      <PrivateRoute roles={['MANAGER', 'STAFF']}>
        <AppLayout>
          <ShopDashboardPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/bookings',
    element: (
      <PrivateRoute roles={['MANAGER', 'STAFF']}>
        <AppLayout>
          <BookingsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/customers',
    element: (
      <PrivateRoute roles={['MANAGER', 'STAFF']}>
        <AppLayout>
          <CustomersPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/services',
    element: (
      <PrivateRoute roles={['MANAGER']}>
        <AppLayout>
          <ServicesPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/staff',
    element: (
      <PrivateRoute roles={['MANAGER']}>
        <AppLayout>
          <StaffPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/revenues',
    element: (
      <PrivateRoute roles={['MANAGER']}>
        <AppLayout>
          <RevenuesPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
])
