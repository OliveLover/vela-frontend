// User/ShopUser 분리 이후 플랫폼 User.role은 OWNER 또는 SUPER_ADMIN만 가능함(MANAGER/STAFF는
// ShopUser 전용이라 User 행엔 존재할 수 없음) — 전역 Role 타입('SUPER_ADMIN'|'ADMIN'|'USER')은
// 더 이전 설계의 흔적이라 여기선 안 씀
export type AdminUserRole = 'OWNER' | 'SUPER_ADMIN'

export interface User {
  id: string
  name: string
  email: string
  phone: string
  role: AdminUserRole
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
