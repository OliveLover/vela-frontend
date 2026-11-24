export interface Plan {
  id: string
  name: string
  description: string | null
  sort_order: number
  price: number
  annual_price: number
  max_staff: number | null
  max_photo_per_session: number | null
  is_active: boolean
  is_default: boolean
  created_at: string
  updated_at: string
}

export type PlanInput = Omit<Plan, 'id' | 'created_at' | 'updated_at'>

export interface PaginatedPlans {
  items: Plan[]
  total: number
  page: number
  size: number
}
