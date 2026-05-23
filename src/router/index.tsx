import { createBrowserRouter } from 'react-router-dom'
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
        <div>Super Admin 대시보드</div>
      </PrivateRoute>
    ),
  },
  {
    path: '/brand/dashboard',
    element: (
      <PrivateRoute>
        <div>Brand 대시보드</div>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/dashboard',
    element: (
      <PrivateRoute>
        <div>Shop 대시보드</div>
      </PrivateRoute>
    ),
  },
])
