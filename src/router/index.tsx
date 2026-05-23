import { createBrowserRouter } from 'react-router-dom'
import LoginPage from '../pages/auth/LoginPage.tsx'
import PlansPage from '../pages/public/PlansPage.tsx'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <PlansPage />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
])
