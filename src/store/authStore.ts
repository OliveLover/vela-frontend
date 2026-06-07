import { create } from 'zustand'
import { persist } from 'zustand/middleware'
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
