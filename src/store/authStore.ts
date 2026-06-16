import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Role, ShopMembership, ShopRole, VelaResource, Permission } from '../types/auth.ts'

export interface User {
  userId: string
  email: string
  name: string
  role: Role
  picture?: string
  shops: Record<string, ShopMembership>
}

// 현재 활성 숍의 멤버십 반환 (첫 번째 active 숍)
export function getActiveShop(user: User): ShopMembership | undefined {
  if (!user.shops) return undefined
  return Object.values(user.shops).find((s) => s.status === 'active')
}

// 특정 리소스에 대한 권한 확인
export function hasPermission(user: User, shopId: string, resource: VelaResource, perm: Permission): boolean {
  const shop = user.shops[shopId]
  if (!shop) return false
  const perms = shop.permissions?.services?.vela?.permissions?.[resource] ?? []
  return perms.includes(perm)
}

// 숍 내 역할 확인
export function hasShopRole(user: User, shopId: string, role: ShopRole): boolean {
  return user.shops[shopId]?.role === role
}

interface AuthStore {
  user: User | null
  isAuthenticated: boolean
  setAuth: (user: User) => void
  clearAuth: () => void
}


export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      setAuth: (user) => {
        set({ user, isAuthenticated: true })
      },
      clearAuth: () => {
        set({ user: null, isAuthenticated: false })
      },
    }),
    {
      name: 'vela-auth', // localStorage 키
    }
  )
)
