export type ShopActivityTargetType =
  | 'BOOKING'
  | 'STAFF'
  | 'SERVICE'
  | 'MEMBERSHIP_PLAN'
  | 'SUBSCRIPTION_PLAN'
  | 'CUSTOMER'
  | 'PLAN'

export interface ShopActivity {
  activity_id: string
  actor_name: string
  message: string
  created_at: string
  target_type: ShopActivityTargetType | null
  target_id: string | null
  target_date: string | null
}
