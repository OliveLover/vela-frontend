import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { toast } from '../../../store/toastStore.ts'
import type { PaymentLineItem } from '../../bookings/types.ts'
import type { Customer, CustomerInput } from '../types.ts'
import {
  addCredit,
  blacklistCustomer,
  createCustomer,
  deleteCustomer,
  getAllCreditTopUps,
  getCustomers,
  updateCustomer,
} from './customers.api.ts'

function apiMsg(err: unknown, fallback: string): string {
  const e = err as ApiError | undefined
  return e?.message ? `${fallback}: ${e.message}` : fallback
}

// 백엔드가 아직 검색/필터 파라미터를 지원하지 않아 전체 목록을 받아 프론트에서 필터링함
export function useCustomers(userId: string) {
  return useQuery({
    queryKey: qk.customers.all(userId),
    queryFn: () => getCustomers(),
    enabled: !!userId,
    placeholderData: keepPreviousData,
  })
}

export function useCreateCustomer(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CustomerInput) => createCustomer(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.customers.all(userId) })
      toast.success('고객이 추가됐어요')
    },
    onError: (err) => toast.error(apiMsg(err, '고객 추가에 실패했어요')),
  })
}

export function useUpdateCustomer(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Customer> }) =>
      updateCustomer(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.customers.all(userId) })
      toast.success('저장됐어요')
    },
    onError: (err) => toast.error(apiMsg(err, '저장에 실패했어요')),
  })
}

export function useDeleteCustomer(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteCustomer(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.customers.all(userId) })
      toast.success('고객이 삭제됐어요')
    },
    onError: (err) => toast.error(apiMsg(err, '삭제에 실패했어요')),
  })
}

export function useAddCredit(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payments, checkoutId }: { id: string; payments: PaymentLineItem[]; checkoutId?: string }) =>
      addCredit(id, payments, checkoutId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.customers.all(userId) })
      qc.invalidateQueries({ queryKey: qk.allCreditTopUps.all(userId) })
      toast.success('선결제 잔액이 충전됐어요')
    },
    onError: (err) => toast.error(apiMsg(err, '충전에 실패했어요')),
  })
}

// "수납 이력" 화면의 "선결제 충전" 행용(2026-10-14) — 매장 전체
export function useAllCreditTopUps(userId: string) {
  return useQuery({
    queryKey: qk.allCreditTopUps.all(userId),
    queryFn: () => getAllCreditTopUps(),
    enabled: !!userId,
  })
}

export function useBlacklistCustomer(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isBlacklisted, reason }: { id: string; isBlacklisted: boolean; reason?: string }) =>
      blacklistCustomer(id, isBlacklisted, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.customers.all(userId) })
      toast.success('블랙리스트 상태가 변경됐어요')
    },
    onError: (err) => toast.error(apiMsg(err, '권한이 없거나 처리에 실패했어요')),
  })
}
