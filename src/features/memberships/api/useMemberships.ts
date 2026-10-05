import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { toast } from '../../../store/toastStore.ts'
import type { PaymentLineItem } from '../../bookings/types.ts'
import type { MembershipPlan, MembershipPlanInput } from '../types.ts'
import {
  adjustCustomerMembership,
  createMembershipPlan,
  deleteMembershipPlan,
  getAllCustomerMemberships,
  getCustomerMemberships,
  getMembershipPlans,
  getMembershipTransactions,
  purchaseMembership,
  updateMembershipPlan,
} from './memberships.api.ts'

export function useMembershipPlans(userId: string) {
  return useQuery({
    queryKey: qk.membershipPlans.all(userId),
    queryFn: () => getMembershipPlans(),
    enabled: !!userId,
    placeholderData: keepPreviousData,
  })
}

export function useCreateMembershipPlan(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: MembershipPlanInput) => createMembershipPlan(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.membershipPlans.all(userId) })
      toast.success('회원권 상품이 추가됐어요')
    },
    onError: () => toast.error('회원권 상품 추가에 실패했어요'),
  })
}

export function useUpdateMembershipPlan(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<MembershipPlan> }) =>
      updateMembershipPlan(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.membershipPlans.all(userId) })
      toast.success('저장됐어요')
    },
    onError: () => toast.error('저장에 실패했어요'),
  })
}

export function useDeleteMembershipPlan(userId: string) {
  const qc = useQueryClient()
  return useMutation<void, ApiError, string>({
    mutationFn: (id: string) => deleteMembershipPlan(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.membershipPlans.all(userId) })
      toast.success('회원권 상품이 삭제됐어요')
    },
    onError: (apiErr) => {
      toast.error(apiErr.message ?? '삭제에 실패했어요')
    },
  })
}

export function useAllCustomerMemberships(userId: string) {
  return useQuery({
    queryKey: qk.allCustomerMemberships.all(userId),
    queryFn: () => getAllCustomerMemberships(),
    enabled: !!userId,
    placeholderData: keepPreviousData,
  })
}

// "회원권 이력"(매장 전체)과 "회원권·구독 조정"(고객 단위) 양쪽에서 다 씀 — customerId를 같이
// 받아서 두 쪽 캐시를 모두 무효화함
export function useAdjustCustomerMembership(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ membershipId, expiresAt, remainingValue }: {
      membershipId: string; expiresAt: string | null; remainingValue: number; customerId?: string
    }) => adjustCustomerMembership(membershipId, expiresAt, remainingValue),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: qk.allCustomerMemberships.all(userId) })
      if (variables.customerId) {
        qc.invalidateQueries({ queryKey: qk.customers.memberships(variables.customerId) })
      }
      toast.success('회원권이 조정됐어요')
    },
    onError: () => toast.error('조정에 실패했어요'),
  })
}

export function useCustomerMemberships(customerId: string | undefined) {
  return useQuery({
    queryKey: qk.customers.memberships(customerId ?? ''),
    queryFn: () => getCustomerMemberships(customerId!),
    enabled: !!customerId,
  })
}

export function useMembershipTransactions(customerId: string | undefined, membershipId: string | undefined) {
  return useQuery({
    queryKey: qk.customers.membershipTransactions(membershipId ?? ''),
    queryFn: () => getMembershipTransactions(customerId!, membershipId!),
    enabled: !!customerId && !!membershipId,
  })
}

export function usePurchaseMembership(customerId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ planId, payments }: { planId: string; payments: PaymentLineItem[] }) =>
      purchaseMembership(customerId!, planId, payments),
    onSuccess: () => {
      if (customerId) qc.invalidateQueries({ queryKey: qk.customers.memberships(customerId) })
      toast.success('회원권이 등록됐어요')
    },
    onError: () => toast.error('회원권 등록에 실패했어요'),
  })
}
