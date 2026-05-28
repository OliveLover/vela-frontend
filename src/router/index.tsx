import { createBrowserRouter } from 'react-router-dom'
import AppLayout from '../components/layout/AppLayout.tsx'
import AdminDashboardPage from '../pages/admin/dashboard/DashboardPage.tsx'
import AdminPlansPage from '../pages/admin/plans/PlansPage.tsx'
import AdminShopsPage from '../pages/admin/shops/ShopsPage.tsx'
import AdminStatsPage from '../pages/admin/stats/StatsPage.tsx'
import AdminSubscriptionsPage from '../pages/admin/subscriptions/SubscriptionsPage.tsx'
import AdminUsersPage from '../pages/admin/users/UsersPage.tsx'
import LoginPage from '../pages/auth/LoginPage.tsx'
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
import PrivateRoute from './PrivateRoute.tsx'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <PlansPage />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/admin/dashboard',
    element: (
      <PrivateRoute>
        <AppLayout>
          <AdminDashboardPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/plans',
    element: (
      <PrivateRoute>
        <AppLayout>
          <AdminPlansPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/users',
    element: (
      <PrivateRoute>
        <AppLayout>
          <AdminUsersPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/shops',
    element: (
      <PrivateRoute>
        <AppLayout>
          <AdminShopsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/subscriptions',
    element: (
      <PrivateRoute>
        <AppLayout>
          <AdminSubscriptionsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/stats',
    element: (
      <PrivateRoute>
        <AppLayout>
          <AdminStatsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/dashboard',
    element: (
      <PrivateRoute>
        <AppLayout>
          <OwnerDashboardPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/bookings',
    element: (
      <PrivateRoute>
        <AppLayout>
          <BookingsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/customers',
    element: (
      <PrivateRoute>
        <AppLayout>
          <CustomersPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/services',
    element: (
      <PrivateRoute>
        <AppLayout>
          <ServicesPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/staff',
    element: (
      <PrivateRoute>
        <AppLayout>
          <StaffPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/revenues',
    element: (
      <PrivateRoute>
        <AppLayout>
          <RevenuesPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/stats',
    element: (
      <PrivateRoute>
        <AppLayout>
          <OwnerStatsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/settings',
    element: (
      <PrivateRoute>
        <AppLayout>
          <SettingsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/subscription',
    element: (
      <PrivateRoute>
        <AppLayout>
          <SubscriptionPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/dashboard',
    element: (
      <PrivateRoute>
        <AppLayout>
          <div>Shop 대시보드</div>
        </AppLayout>
      </PrivateRoute>
    ),
  },
])
