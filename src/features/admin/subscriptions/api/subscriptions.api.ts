import apiClient from '../../../../api/client.ts'
import type { Subscription } from '../types.ts'

const USE_MOCK = true

let mockSubscriptions: Subscription[] = [
  {
    subscription_id: '1',
    shop_id: '1',
    shop_name: '헤어샵 강남',
    plan_id: '2',
    plan_name: 'Basic',
    status: 'active',
    current_period_start: '2025-05-01',
    current_period_end: '2025-06-01',
    sms_limit: null,
    sms_used: 142,
    payment_histories: [
      {
        payment_id: 'p1',
        amount: 29000,
        status: 'success',
        paid_at: '2025-05-01',
        description: 'Basic 월정액',
      },
      {
        payment_id: 'p2',
        amount: 29000,
        status: 'success',
        paid_at: '2025-04-01',
        description: 'Basic 월정액',
      },
    ],
    created_at: '2025-01-01',
  },
  {
    subscription_id: '2',
    shop_id: '2',
    shop_name: '뷰티살롱',
    plan_id: '3',
    plan_name: 'Pro',
    status: 'active',
    current_period_start: '2025-05-01',
    current_period_end: '2025-06-01',
    sms_limit: null,
    sms_used: 380,
    payment_histories: [
      {
        payment_id: 'p3',
        amount: 59000,
        status: 'success',
        paid_at: '2025-05-01',
        description: 'Pro 월정액',
      },
      {
        payment_id: 'p4',
        amount: 59000,
        status: 'failed',
        paid_at: '2025-04-01',
        description: 'Pro 월정액',
      },
    ],
    created_at: '2025-02-01',
  },
  {
    subscription_id: '3',
    shop_id: '3',
    shop_name: '네일아트',
    plan_id: '1',
    plan_name: 'Free',
    status: 'trial',
    current_period_start: '2025-05-01',
    current_period_end: '2025-05-31',
    trial_ends_at: '2025-05-31',
    sms_limit: 0,
    sms_used: 0,
    payment_histories: [],
    created_at: '2025-03-01',
  },
]

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms))

export async function getSubscriptions(): Promise<Subscription[]> {
  if (USE_MOCK) {
    await delay()
    return mockSubscriptions
  }
  const { data } = await apiClient.get<Subscription[]>('/subscriptions')
  return data
}

export async function updateSubscription(
  id: string,
  patch: Partial<Subscription>
): Promise<Subscription> {
  if (USE_MOCK) {
    await delay()
    mockSubscriptions = mockSubscriptions.map((s) =>
      s.subscription_id === id ? { ...s, ...patch } : s
    )
    return mockSubscriptions.find((s) => s.subscription_id === id)!
  }
  const { data } = await apiClient.patch<Subscription>(
    `/subscriptions/${id}`,
    patch
  )
  return data
}
