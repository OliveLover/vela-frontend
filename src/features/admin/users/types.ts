import type { Role } from '../../../types/auth.ts'

export interface User {
  id: string
  name: string
  email: string
  phone: string
  role: Role
  provider: 'EMAIL' | 'GOOGLE' | 'KAKAO'
  shops_info?: string | null
  is_active: boolean
  created_at: string
}

export interface PaginatedUsers {
  items: User[]
  total: number
  page: number
  size: number
}
