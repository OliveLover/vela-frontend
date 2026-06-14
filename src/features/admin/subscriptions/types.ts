export type SubscriptionStatus = 'trialing' | 'active' | 'paused' | 'cancelled'

export interface SubscriptionHistory {
  id: string
  previous_plan_name?: string
  new_plan_name?: string
  previous_status?: string
  new_status?: string
  reason?: string
  created_at: string
}

export interface Subscription {
  subscription_id: string
  shop_id: string
  plan_id: string
  shop_name: string
  plan_name: string
  status: SubscriptionStatus
  billing_cycle: string
  trial_ends_at?: string
  current_period_start?: string
  current_period_end?: string
  cancelled_at?: string
  created_at: string
}

export interface SubscriptionsResponse {
  items: Subscription[]
  total: number
  page: number
  size: number
}
