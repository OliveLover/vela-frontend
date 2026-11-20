import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import { toast } from '../../../store/toastStore.ts'
import type { CreateBookingGroupInput, ProcessGroupPaymentInput, ProcessRefundInput } from '../types.ts'
import {
  createBookingGroup,
  getBookingGroupPayments,
  getBookingGroupRefunds,
  processGroupPayment,
  refundBookingGroup,
  updateBookingGroupNote,
} from './bookingGroups.api.ts'

function apiMsg(err: unknown, fallback: string): string {
  const e = err as ApiError | undefined
  return e?.message ? `${fallback}: ${e.message}` : fallback
}

function invalidateCustomers(qc: ReturnType<typeof useQueryClient>) {
  const userId = useAuthStore.getState().user?.userId
  if (userId) qc.invalidateQueries({ queryKey: qk.customers.all(userId) })
}

// useBookings.ts의 invalidateDashboard와 동일 — 그룹 결제/환불도 대시보드 집계에 영향을 주므로
function invalidateDashboard(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['dashboard'] })
}

export function useCreateBookingGroup(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateBookingGroupInput) => createBookingGroup(input, shopId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.history(shopId) })
      invalidateDashboard(qc)
      toast.success('예약이 추가됐어요')
    },
    onError: (err) => {
      console.error('[createBookingGroup]', err)
      toast.error(apiMsg(err, '예약 추가에 실패했어요'))
    },
  })
}

export function useProcessGroupPayment(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ groupId, req }: { groupId: string; req: ProcessGroupPaymentInput }) =>
      processGroupPayment(groupId, req, shopId),
    onSuccess: (group, { groupId }) => {
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.history(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.paymentHistoryAll(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.groupPaymentHistory(groupId) })
      for (const b of group.bookings) {
        qc.invalidateQueries({ queryKey: qk.customers.bookings(b.customer_id) })
      }
      invalidateCustomers(qc)
      invalidateDashboard(qc)
      const receiptNumber = group.bookings[0]?.receipt_number
      toast.success(receiptNumber ? `결제가 처리됐어요 (수납번호 ${receiptNumber})` : '결제가 처리됐어요')
    },
    onError: (err) => {
      console.error('[processGroupPayment]', err)
      toast.error(apiMsg(err, '결제 처리에 실패했어요'))
    },
  })
}

// 그룹 자신의 카드/현금/계좌이체 결제 내역 — 단건의 usePaymentHistory(singular)와 같은 역할
export function useBookingGroupPayments(groupId: string | undefined) {
  return useQuery({
    queryKey: qk.bookings.groupPaymentHistory(groupId ?? ''),
    queryFn: () => getBookingGroupPayments(groupId!),
    enabled: !!groupId,
  })
}

export function useBookingGroupRefunds(groupId: string | undefined) {
  return useQuery({
    queryKey: qk.bookings.groupRefunds(groupId ?? ''),
    queryFn: () => getBookingGroupRefunds(groupId!),
    enabled: !!groupId,
  })
}

export function useRefundBookingGroup(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ groupId, req }: { groupId: string; req: ProcessRefundInput }) =>
      refundBookingGroup(groupId, req, shopId),
    onSuccess: (group, { groupId }) => {
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.history(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.paymentHistoryAll(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.groupRefunds(groupId) })
      for (const b of group.bookings) {
        qc.invalidateQueries({ queryKey: qk.customers.bookings(b.customer_id) })
      }
      invalidateCustomers(qc)
      invalidateDashboard(qc)
      toast.success('환불 처리됐어요')
    },
    onError: (err) => {
      console.error('[refundBookingGroup]', err)
      toast.error(apiMsg(err, '환불 처리에 실패했어요'))
    },
  })
}

// 서비스별 메모 대신 방문(그룹) 전체 메모 하나를 저장 — 결제 흐름과 분리된 독립 저장(단건
// 예약의 '메모 저장'과 같은 역할)
export function useUpdateBookingGroupNote(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ groupId, note }: { groupId: string; note: string }) => updateBookingGroupNote(groupId, note),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.history(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.paymentHistoryAll(shopId) })
      toast.success('메모가 저장됐어요')
    },
    onError: (err) => {
      console.error('[updateBookingGroupNote]', err)
      toast.error(apiMsg(err, '메모 저장에 실패했어요'))
    },
  })
}
