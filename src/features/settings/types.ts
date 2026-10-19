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
