import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../../api/queryKeys.ts'
import type { Subscription } from '../types.ts'
import { getSubscriptions, updateSubscription } from './subscriptions.api.ts'

export function useSubscriptions() {
  return useQuery({
    queryKey: qk.subscriptions.all(),
    queryFn: getSubscriptions,
  })
}

export function useUpdateSubscription() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Subscription> }) =>
      updateSubscription(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.subscriptions.all() }),
  })
}
