export interface Plan {
  plan_id: string
  name: string
  sort_order: number
  price: number
  annual_price: number
  max_staff: number | null
  photo_limit: number | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type PlanInput = Omit<Plan, 'plan_id' | 'created_at' | 'updated_at'>
