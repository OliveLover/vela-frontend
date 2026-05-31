export type SubscriptionStatus = 'active' | 'inactive' | 'trial' | 'cancelled'

export interface PaymentHistory {
  payment_id: string
  amount: number
  status: 'success' | 'failed' | 'refunded'
  paid_at: string
  description: string
}

export interface Subscription {
  subscription_id: string
  shop_id: string
  shop_name: string
  plan_id: string
  plan_name: string
  status: SubscriptionStatus
  current_period_start: string
  current_period_end: string
  trial_ends_at?: string
  cancelled_at?: string
  sms_limit: number | null
  sms_used: number
  payment_histories: PaymentHistory[]
  created_at: string
}
