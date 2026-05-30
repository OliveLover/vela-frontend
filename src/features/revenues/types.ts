export interface Revenue {
  revenue_id: string
  shop_id?: string
  date: string
  customer_name: string
  service_name: string
  staff_name: string
  amount: number
  payment_method: 'cash' | 'card' | 'transfer' | 'unpaid'
  type: 'payment' | 'refund'
}
