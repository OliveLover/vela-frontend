import { create } from 'zustand'

type Role = 'SUPER_ADMIN' | 'BRAND_OWNER' | 'MANAGER' | 'STAFF'

interface User {
  userId: string
  email: string
  name: string
  role: Role
  brandId?: string
  shopId?: string
}

interface AuthStore {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  setAuth: (user: User, token: string) => void
  clearAuth: () => void
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  setAuth: (user, token) => {
    set({ user, token, isAuthenticated: true })
  },
  clearAuth: () => {
    set({ user: null, token: null, isAuthenticated: false })
  },
}))
