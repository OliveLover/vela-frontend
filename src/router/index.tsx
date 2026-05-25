import { createBrowserRouter } from 'react-router-dom'
import AppLayout from '../components/layout/AppLayout.tsx'
import AdminBrandsPage from '../pages/admin/brands/BrandsPage.tsx'
import AdminDashboardPage from '../pages/admin/dashboard/DashboardPage.tsx'
import AdminPlansPage from '../pages/admin/plans/PlansPage.tsx'
import AdminStatsPage from '../pages/admin/stats/StatsPage.tsx'
import AdminSubscriptionsPage from '../pages/admin/subscriptions/SubscriptionsPage.tsx'
import AdminUsersPage from '../pages/admin/users/UsersPage.tsx'
import LoginPage from '../pages/auth/LoginPage.tsx'
import PlansPage from '../pages/public/PlansPage.tsx'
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
    path: '/admin/brands',
    element: (
      <PrivateRoute>
        <AppLayout>
          <AdminBrandsPage />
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
    path: '/brand/dashboard',
    element: (
      <PrivateRoute>
        <AppLayout>
          <div>Brand 대시보드</div>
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
