import { createBrowserRouter } from 'react-router-dom'
import LoginPage from '../pages/auth/LoginPage.tsx'
import PlansPage from '../pages/public/PlansPage.tsx'
import PrivateRoute from './PrivateRoute.tsx'
import AppLayout from '../components/layout/AppLayout.tsx'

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
          <div>Super Admin 대시보드</div>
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
