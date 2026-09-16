export interface ShopSettings {
  shop_id: string
  name: string
  phone: string
  address: string
  slot_interval: number
}

export interface UpdateShopSettingsRequest {
  name: string
  phone: string
  address: string
  slot_interval: number
}
