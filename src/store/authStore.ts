import { create } from 'zustand'
import type { Role } from '../types/auth.ts'

interface User {
  userId: string
  email: string
  name: string
  role: Role
  brandId?: string
  shopId?: string
  picture?: string
}

interface AuthStore {
  user: User | null
  isAuthenticated: boolean
  setAuth: (user: User) => void
  clearAuth: () => void
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  isAuthenticated: false,
  setAuth: (user) => {
    set({ user, isAuthenticated: true })
  },
  clearAuth: () => {
    set({ user: null, isAuthenticated: false })
  },
}))
