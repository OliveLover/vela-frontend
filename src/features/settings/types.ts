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

export interface StaffVacationItem {
  id: string
  staff_id: string
  staff_name: string
  date: string
  reason: string
}
