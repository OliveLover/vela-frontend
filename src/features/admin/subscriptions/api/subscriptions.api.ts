import apiClient from '../../../../api/client.ts'
import type { Subscription, SubscriptionHistory, SubscriptionsResponse } from '../types.ts'

export async function getSubscriptions(params?: {
  page?: number
  size?: number
  shop_name?: string
  status?: string
}): Promise<SubscriptionsResponse> {
  const { data } = await apiClient.get<{ data: SubscriptionsResponse }>('/admin/subscriptions', { params })
  return data.data
}

export async function getSubscriptionHistories(id: string): Promise<SubscriptionHistory[]> {
  const { data } = await apiClient.get<{ data: SubscriptionHistory[] }>(`/admin/subscriptions/${id}/histories`)
  return data.data
}

export async function updateSubscription(
  id: string,
  patch: {
    plan_id: string
    status: string
    current_period_start?: string
    current_period_end?: string
    cancelled_at?: string
    reason?: string
  }
): Promise<Subscription> {
  const { data } = await apiClient.patch<{ data: Subscription }>(`/admin/subscriptions/${id}`, patch)
  return data.data
}
