export interface ShopSettings {
  shop_id: string
  name: string
  slug: string
  phone: string
  address: string
  business_registration_number?: string
  business_owner_name?: string
  business_address?: string
  business_document_url?: string
  business_document_type?: 'image' | 'pdf'
  // plan_name이 없으면 플랜 자체가 없어서 두 한도 모두 무제한(null) — plan_name이 있는데
  // 개별 값이 null이면 그 항목은 0(불가)을 의미함(2026-11-24)
  plan_name?: string | null
  max_staff?: number | null
  max_photo_per_session?: number | null
}

export interface UpdateShopSettingsRequest {
  name: string
  phone: string
  address: string
}

export interface UpdateShopBusinessInfoRequest {
  business_registration_number?: string
  business_owner_name?: string
  business_address?: string
}
