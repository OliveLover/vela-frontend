export type ShopRole = 'OWNER' | 'MANAGER' | 'STAFF'

export interface StaffMember {
  shop_user_id: string
  // OWNER 본인 행에서만 채워짐 — 2026-10-24부터 직원(STAFF/MANAGER)은 User 없이 자기
  // 자신의 계정(email/password/name/phone)만으로 존재해서 user_id가 없음
  user_id: string | null
  name: string
  email: string
  phone?: string | null
  role: ShopRole
  is_active: boolean
  created_at: string
  left_at?: string | null
  created_by_name?: string
  updated_by_name?: string
  picture_url?: string | null
  // 비밀번호 재설정 메일 재발송 쿨다운을 계산하는 용도 — 재설정을 한 번도 안 보냈으면 null
  password_reset_expires_at?: string | null
}

export interface CreateStaffRequest {
  email: string
  password: string
  name: string
  phone?: string
  role: 'MANAGER' | 'STAFF'
}

export interface CreateStaffResult {
  shop_user_id: string
  user_id: string | null
  name: string
  email: string
  role: ShopRole
  is_active: boolean
}

export interface StaffHistory {
  history_id: string
  date: string
  customer_name: string
  service_name: string
  duration_minutes: number
  price: number
}
