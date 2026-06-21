export interface ShopHourItem {
  day_of_week: number
  is_open: boolean
  open_time: string
  close_time: string
}

export interface ShopHolidayItem {
  id: string
  date: string
  reason: string
}

export interface ShopSettings {
  shop_id: string
  name: string
  phone: string
  address: string
  slot_interval: number
  hours: ShopHourItem[]
  holidays: ShopHolidayItem[]
}

export interface UpdateShopSettingsRequest {
  name: string
  phone: string
  address: string
  slot_interval: number
  hours: ShopHourItem[]
  holidays: Array<{ date: string; reason: string }>
}
