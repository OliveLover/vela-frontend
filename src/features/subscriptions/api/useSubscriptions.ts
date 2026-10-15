import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { toast } from '../../../store/toastStore.ts'
import type { PaymentLineItem, ProcessRefundInput } from '../../bookings/types.ts'
import type { SubscriptionPlanInput } from '../types.ts'
import {
  adjustCustomerSubscriptionExpiry,
  adjustCustomerSubscriptionItem,
  createSubscriptionPlan,
  deleteSubscriptionPlan,
  getAllCustomerSubscriptions,
  getCustomerSubscriptions,
  getSubscriptionPlans,
  getSubscriptionRefunds,
  getSubscriptionTransactions,
  purchaseSubscription,
  refundSubscription,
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

export function useAllCustomerSubscriptions(userId: string) {
  return useQuery({
    queryKey: qk.allCustomerSubscriptions.all(userId),
    queryFn: () => getAllCustomerSubscriptions(),
    enabled: !!userId,
    placeholderData: keepPreviousData,
  })
}

// "정기구독 이력"(매장 전체)과 "회원권·구독 조정"(고객 단위) 양쪽에서 다 씀 — customerId를 같이
// 받아서 두 쪽 캐시를 모두 무효화함
export function useAdjustCustomerSubscriptionExpiry(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ subscriptionId, expiresAt }: { subscriptionId: string; expiresAt: string; customerId?: string }) =>
      adjustCustomerSubscriptionExpiry(subscriptionId, expiresAt),
    // invalidateQueries가 반환하는 Promise를 await/return해야 mutateAsync()가 "재조회까지 끝난
    // 시점"에 resolve됨 — 그래야 모달에서 여러 건을 순서대로 await할 때 재조회 응답끼리 역전되는
    // 걸 막을 수 있음(먼저 보낸 요청의 재조회가 나중에 끝나서 최신 데이터를 덮어쓰는 문제)
    onSuccess: async (_data, variables) => {
      await qc.invalidateQueries({ queryKey: qk.allCustomerSubscriptions.all(userId) })
      if (variables.customerId) {
        await qc.invalidateQueries({ queryKey: qk.customers.customerSubscriptions(variables.customerId) })
      }
      toast.success('유효기간이 조정됐어요')
    },
    onError: () => toast.error('조정에 실패했어요'),
  })
}

export function useAdjustCustomerSubscriptionItem(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ itemId, remainingValue }: { itemId: string; remainingValue: number; customerId?: string }) =>
      adjustCustomerSubscriptionItem(itemId, remainingValue),
    onSuccess: async (_data, variables) => {
      await qc.invalidateQueries({ queryKey: qk.allCustomerSubscriptions.all(userId) })
      if (variables.customerId) {
        await qc.invalidateQueries({ queryKey: qk.customers.customerSubscriptions(variables.customerId) })
      }
      toast.success('구독 항목이 조정됐어요')
    },
    onError: () => toast.error('조정에 실패했어요'),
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
    mutationFn: ({ planId, payments, checkoutId }: { planId: string; payments: PaymentLineItem[]; checkoutId?: string }) =>
      purchaseSubscription(customerId!, planId, payments, checkoutId),
    onSuccess: () => {
      if (customerId) qc.invalidateQueries({ queryKey: qk.customers.customerSubscriptions(customerId) })
      toast.success('구독이 등록됐어요')
    },
    onError: () => toast.error('구독 등록에 실패했어요'),
  })
}

export function useSubscriptionRefunds(subscriptionId: string | undefined) {
  return useQuery({
    queryKey: qk.allCustomerSubscriptions.refunds(subscriptionId ?? ''),
    queryFn: () => getSubscriptionRefunds(subscriptionId!),
    enabled: !!subscriptionId,
  })
}

// 구독 환불(2026-10-14) — "수납 이력"/"정기구독 이력" 화면 양쪽에서 씀
export function useRefundSubscription(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ subscriptionId, req }: { subscriptionId: string; req: ProcessRefundInput; customerId?: string }) =>
      refundSubscription(subscriptionId, req),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: qk.allCustomerSubscriptions.all(userId) })
      qc.invalidateQueries({ queryKey: qk.allCustomerSubscriptions.refunds(variables.subscriptionId) })
      if (variables.customerId) {
        qc.invalidateQueries({ queryKey: qk.customers.customerSubscriptions(variables.customerId) })
      }
      toast.success('환불 처리됐어요')
    },
    onError: () => toast.error('환불 처리에 실패했어요'),
  })
}
