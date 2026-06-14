import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../../api/queryKeys.ts'
import { getSubscriptionHistories, getSubscriptions, updateSubscription } from './subscriptions.api.ts'

export function useSubscriptions(page = 0, size = 16, shopName?: string, status?: string) {
  return useQuery({
    queryKey: qk.subscriptions.list(page, size, shopName, status),
    queryFn: () => getSubscriptions({ page, size, shop_name: shopName, status }),
    placeholderData: keepPreviousData,
  })
}

export function useSubscriptionHistories(id: string | null) {
  return useQuery({
    queryKey: qk.subscriptions.histories(id ?? ''),
    queryFn: () => getSubscriptionHistories(id!),
    enabled: !!id,
  })
}

export function useUpdateSubscription() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string
      patch: {
        plan_id: string
        status: string
        current_period_start?: string
        current_period_end?: string
        cancelled_at?: string
        reason?: string
      }
    }) => updateSubscription(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.subscriptions.all() }),
  })
}
