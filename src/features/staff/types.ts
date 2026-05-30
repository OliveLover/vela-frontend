export interface StaffMember {
  user_id: string
  shop_id?: string
  name: string
  email: string
  role: 'MANAGER' | 'STAFF'
  is_active: boolean
  left_at?: string
  joined_at: string
}

export interface PendingInvite {
  invite_id: string
  shop_id?: string
  name: string
  email: string
  requested_at: string
}

export interface StaffHistory {
  history_id: string
  date: string
  customer_name: string
  service_name: string
  duration_minutes: number
  price: number
}
