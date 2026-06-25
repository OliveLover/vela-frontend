import type { ShopPermissions } from '../../types/auth.ts'

export type ShopRole = 'OWNER' | 'MANAGER' | 'STAFF'
export type MemberStatus = 'pending' | 'active' | 'rejected' | 'resigned'

export interface StaffMember {
  id: string
  user_id: string
  shop_id: string
  user_name: string
  user_email: string
  user_phone: string
  role: ShopRole
  status: MemberStatus
  permissions: ShopPermissions
  joined_at: string
  left_at?: string
  color?: string
}

export interface InviteInfo {
  id: string
  token: string
  shop_id: string
  shop_name: string
  role: ShopRole
  status: string
  expires_at: string
  invite_url?: string
}

export interface CreateInviteRequest {
  role: 'MANAGER' | 'STAFF'
}

export interface StaffHistory {
  history_id: string
  date: string
  customer_name: string
  service_name: string
  duration_minutes: number
  price: number
}
