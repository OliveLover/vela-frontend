export interface Shop {
  shop_id: string
  name: string
  slug: string
  is_active: boolean
  plan_id?: string | null
  plan_name?: string | null
  owner_name?: string
  business_number?: string
  business_name?: string
  representative_name?: string
  business_address?: string
  business_type?: string
  business_item?: string
  business_cert_url?: string
  created_at: string
}

export interface ShopStaff {
  shop_user_id: string
  name: string
  email: string | null
  phone: string | null
  role: 'OWNER' | 'MANAGER' | 'STAFF'
  is_active: boolean
  joined_at: string
}
