export interface Service {
  service_id: string
  shop_id?: string
  name: string
  price: number
  duration_minutes: number
  is_active: boolean
  created_at: string
  created_by_name?: string
  updated_by_name?: string
}

// 폼에서 입력받는 부분 (시스템 필드 제외)
export type ServiceInput = Omit<Service, 'service_id' | 'created_at' | 'created_by_name' | 'updated_by_name'>
