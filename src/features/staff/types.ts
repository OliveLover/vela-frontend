export type ShopRole = 'OWNER' | 'MANAGER' | 'STAFF'

export interface StaffMember {
  shop_user_id: string
  user_id: string
  name: string
  email: string
  phone?: string | null
  role: ShopRole
  is_active: boolean
  created_at: string
  left_at?: string | null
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

export interface CreateStaffRequest {
  email: string
  password: string
  name: string
  phone?: string
  role: 'MANAGER' | 'STAFF'
}

export interface CreateStaffResult {
  shop_user_id: string
  user_id: string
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
