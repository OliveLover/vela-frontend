import { Navigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore.ts'
import type { Role } from '../types/auth.ts'

interface PrivateRouteProps {
  children: React.ReactNode
  roles?: Role[]
}

function PrivateRoute({ children, roles }: PrivateRouteProps) {
  const { isAuthenticated, user } = useAuthStore()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (roles && user && !roles.includes(user.role)) {
    // role에 맞는 기본 경로로 리다이렉트
    const defaultPath: Record<Role, string> = {
      SUPER_ADMIN: '/admin/dashboard',
      OWNER: '/owner/dashboard',
      MANAGER: '/shop/dashboard',
      STAFF: '/shop/dashboard',
    }
    return <Navigate to={defaultPath[user.role]} replace />
  }

  return <>{children}</>
}

export default PrivateRoute
