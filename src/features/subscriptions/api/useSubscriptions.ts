import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { toast } from '../../../store/toastStore.ts'
import type { PaymentLineItem } from '../../bookings/types.ts'
import type { SubscriptionPlanInput } from '../types.ts'
import {
  createSubscriptionPlan,
  deleteSubscriptionPlan,
  getCustomerSubscriptions,
  getSubscriptionPlans,
  getSubscriptionTransactions,
  purchaseSubscription,
  updateSubscriptionPlan,
} from './subscriptions.api.ts'

export function useSubscriptionPlans(userId: string) {
  return useQuery({
    queryKey: qk.subscriptionPlans.all(userId),
    queryFn: () => getSubscriptionPlans(),
    enabled: !!userId,
    placeholderData: keepPreviousData,
  })
}

export function useCreateSubscriptionPlan(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: SubscriptionPlanInput) => createSubscriptionPlan(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.subscriptionPlans.all(userId) })
      toast.success('구독 상품이 추가됐어요')
    },
    onError: () => toast.error('구독 상품 추가에 실패했어요'),
  })
}

export function useUpdateSubscriptionPlan(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: SubscriptionPlanInput }) =>
      updateSubscriptionPlan(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.subscriptionPlans.all(userId) })
      toast.success('저장됐어요')
    },
    onError: () => toast.error('저장에 실패했어요'),
  })
}

export function useDeleteSubscriptionPlan(userId: string) {
  const qc = useQueryClient()
  return useMutation<void, ApiError, string>({
    mutationFn: (id: string) => deleteSubscriptionPlan(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.subscriptionPlans.all(userId) })
      toast.success('구독 상품이 삭제됐어요')
    },
    onError: (apiErr) => {
      toast.error(apiErr.message ?? '삭제에 실패했어요')
    },
  })
}

export function useCustomerSubscriptions(customerId: string | undefined) {
  return useQuery({
    queryKey: qk.customers.customerSubscriptions(customerId ?? ''),
    queryFn: () => getCustomerSubscriptions(customerId!),
    enabled: !!customerId,
  })
}

export function useSubscriptionTransactions(
  customerId: string | undefined,
  subscriptionId: string | undefined,
  itemId: string | undefined
) {
  return useQuery({
    queryKey: qk.customers.customerSubscriptionTransactions(subscriptionId ?? '', itemId ?? ''),
    queryFn: () => getSubscriptionTransactions(customerId!, subscriptionId!, itemId!),
    enabled: !!customerId && !!subscriptionId && !!itemId,
  })
}

export function usePurchaseSubscription(customerId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ planId, payments }: { planId: string; payments: PaymentLineItem[] }) =>
      purchaseSubscription(customerId!, planId, payments),
    onSuccess: () => {
      if (customerId) qc.invalidateQueries({ queryKey: qk.customers.customerSubscriptions(customerId) })
      toast.success('구독이 등록됐어요')
    },
    onError: () => toast.error('구독 등록에 실패했어요'),
  })
}
