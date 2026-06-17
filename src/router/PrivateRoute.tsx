import { Navigate } from 'react-router-dom'
import { useAuthStore, getActiveShop } from '../store/authStore.ts'
import type { Role, ShopRole } from '../types/auth.ts'

type AccessRole = Role | ShopRole

interface PrivateRouteProps {
  children: React.ReactNode
  roles?: AccessRole[]
}

const PLATFORM_ROLES: string[] = ['SUPER_ADMIN', 'ADMIN', 'USER']

function getDefaultPath(user: { role: Role; shops: Record<string, any> }): string {
  if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') return '/admin/dashboard'
  const activeShop = getActiveShop(user as any)
  if (!activeShop) {
    const hasPending = Object.values(user.shops ?? {}).some((s: any) => s.status === 'pending')
    return hasPending ? '/pending' : '/signup/profile'
  }
  if (activeShop.role === 'OWNER') return '/owner/dashboard'
  return '/shop/dashboard'
}

export default function PrivateRoute({ children, roles }: PrivateRouteProps) {
  const { isAuthenticated, user } = useAuthStore()

  if (!isAuthenticated || !user) return <Navigate to="/login" replace />

  if (roles) {
    const platformAllowed = roles.filter((r) => PLATFORM_ROLES.includes(r)) as Role[]
    const shopAllowed = roles.filter((r) => !PLATFORM_ROLES.includes(r)) as ShopRole[]

    let hasAccess = false

    if (platformAllowed.length > 0 && platformAllowed.includes(user.role)) {
      hasAccess = true
    }

    if (!hasAccess && shopAllowed.length > 0) {
      const activeShop = getActiveShop(user)
      if (activeShop && shopAllowed.includes(activeShop.role)) {
        hasAccess = true
      }
    }

    if (!hasAccess) return <Navigate to={getDefaultPath(user)} replace />
  }

  return <>{children}</>
}
