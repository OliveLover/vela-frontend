import { useMutation, useQueries, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import { toast } from '../../../store/toastStore.ts'
import type { Booking, CreateBookingInput, ProcessPaymentInput, ProcessRefundInput, UpdateBookingInput } from '../types.ts'
import {
  createBooking,
  deleteBooking,
  getBookingHistory,
  getBookingRefunds,
  getBookings,
  getCustomerBookings,
  getCustomerPaymentHistory,
  getPaymentHistory,
  getPaymentHistoryAll,
  processPayment,
  refundBooking,
  updateBooking,
} from './bookings.api.ts'

function apiMsg(err: unknown, fallback: string): string {
  const e = err as ApiError | undefined
  return e?.message ? `${fallback}: ${e.message}` : fallback
}

// 예약 상태 변경/결제/삭제는 백엔드에서 customers의 방문/취소/노쇼 집계도 같이 바꾸는데,
// 프론트는 두 캐시가 분리돼 있어서 따로 무효화해 줘야 고객 관리 쪽에도 최신 값이 반영됨
function invalidateCustomers(qc: QueryClient) {
  const userId = useAuthStore.getState().user?.userId
  if (userId) qc.invalidateQueries({ queryKey: qk.customers.all(userId) })
}

// 대시보드(일별/월별/연별 탭 + 기간 조회)는 예약 생성/결제/환불/삭제로 바뀌는 매출·미수금·
// 방문자수 등을 전부 보여주는데, 쿼리키 구조가 종류마다 달라서(qk.dashboard/dashboardRange/
// dashboardYearlyRevenue/staffDashboard 전부 첫 요소만 'dashboard'로 같음) 그 접두사로 한 번에 무효화함
function invalidateDashboard(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: ['dashboard'] })
}

// 목록 캐시를 바로 갱신해 둬야 invalidateQueries의 refetch가 끝나기 전에 같은 예약을
// 다시 열어도 방금 바뀐 상태(취소/노쇼/결제 등)가 곧바로 보임. 응답엔 shop_id가 안 담겨오니 기존 값 유지
function mergeBookingIntoCache(qc: QueryClient, shopId: string, updated: Booking) {
  qc.setQueriesData<Booking[]>({ queryKey: qk.bookings.all(shopId) }, (old) =>
    old?.map((b) => (b.booking_id === updated.booking_id ? { ...updated, shop_id: b.shop_id } : b))
  )
}

export function useBookings(shopId: string, from: string, to: string) {
  return useQuery({
    queryKey: qk.bookings.list(shopId, from, to),
    queryFn: () => getBookings(shopId, from, to),
    enabled: !!shopId && !!from && !!to,
  })
}

// 캘린더에서 보고 있는 달의 옆 달(이전/다음)을 미리 캐시에 당겨놓기 위한 용도 — 달 이동 시
// 로딩 없이 바로 보이게 하는 게 목적이라, 이미 캐시에 있으면 조용히 스킵됨(React Query 기본 동작)
export function prefetchBookings(qc: QueryClient, shopId: string, from: string, to: string) {
  return qc.prefetchQuery({
    queryKey: qk.bookings.list(shopId, from, to),
    queryFn: () => getBookings(shopId, from, to),
  })
}

export function useCreateBooking(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateBookingInput) => createBooking(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.history(shopId) })
      invalidateDashboard(qc)
      toast.success('예약이 추가됐어요')
    },
    onError: (err) => {
      console.error('[createBooking]', err)
      toast.error(apiMsg(err, '예약 추가에 실패했어요'))
    },
  })
}

export function useUpdateBooking(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, req }: { id: string; req: UpdateBookingInput }) =>
      updateBooking(id, req),
    onSuccess: (updated) => {
      mergeBookingIntoCache(qc, shopId, updated)
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.history(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.paymentHistoryAll(shopId) })
      invalidateCustomers(qc)
      invalidateDashboard(qc)
      toast.success('예약이 수정됐어요')
    },
    onError: (err) => {
      console.error('[updateBooking]', err)
      toast.error(apiMsg(err, '예약 수정에 실패했어요'))
    },
  })
}

export function useProcessPayment(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, req }: { id: string; req: ProcessPaymentInput }) =>
      processPayment(id, req),
    onSuccess: (updated, { id }) => {
      mergeBookingIntoCache(qc, shopId, updated)
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.history(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.paymentHistoryAll(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.paymentHistory(id) })
      qc.invalidateQueries({ queryKey: qk.customers.bookings(updated.customer_id) })
      invalidateCustomers(qc)
      invalidateDashboard(qc)
      toast.success(updated.receipt_number ? `결제가 처리됐어요 (수납번호 ${updated.receipt_number})` : '결제가 처리됐어요')
    },
    onError: (err) => {
      console.error('[processPayment]', err)
      toast.error(apiMsg(err, '결제 처리에 실패했어요'))
    },
  })
}

export function usePaymentHistory(bookingId: string | undefined) {
  return useQuery({
    queryKey: qk.bookings.paymentHistory(bookingId ?? ''),
    queryFn: () => getPaymentHistory(bookingId!),
    enabled: !!bookingId,
  })
}

// 통합 수납 모달에서 여러 예약(그룹)의 결제 내역을 한 번에 불러올 때 씀 — 목록 길이가 매번
// 달라져서(1개~N개) usePaymentHistory를 반복 호출할 수 없어(Hooks 규칙 위반) useQueries로 처리.
// 반환값은 bookingIds와 같은 순서의 배열
export function usePaymentHistories(bookingIds: string[]) {
  return useQueries({
    queries: bookingIds.map((id) => ({
      queryKey: qk.bookings.paymentHistory(id),
      queryFn: () => getPaymentHistory(id),
      enabled: !!id,
    })),
  })
}

// 수납 화면에서 특정 고객의 미수금 예약을 찾을 때 씀
export function useCustomerBookings(customerId: string | undefined) {
  return useQuery({
    queryKey: qk.customers.bookings(customerId ?? ''),
    queryFn: () => getCustomerBookings(customerId!),
    enabled: !!customerId,
  })
}

// "예약 이력" 페이지(매장 전체)에서 씀
export function useBookingHistory(shopId: string) {
  return useQuery({
    queryKey: qk.bookings.history(shopId),
    queryFn: () => getBookingHistory(shopId),
    enabled: !!shopId,
  })
}

// "수납 이력" 페이지(매장 전체)에서 씀
export function usePaymentHistoryAll(shopId: string) {
  return useQuery({
    queryKey: qk.bookings.paymentHistoryAll(shopId),
    queryFn: () => getPaymentHistoryAll(shopId),
    enabled: !!shopId,
  })
}

// 고객 상세 "수납 이력" 탭에서 씀
export function useCustomerPaymentHistory(customerId: string | undefined) {
  return useQuery({
    queryKey: qk.customers.payments(customerId ?? ''),
    queryFn: () => getCustomerPaymentHistory(customerId!),
    enabled: !!customerId,
  })
}

export function useBookingRefunds(bookingId: string | undefined) {
  return useQuery({
    queryKey: qk.bookings.refunds(bookingId ?? ''),
    queryFn: () => getBookingRefunds(bookingId!),
    enabled: !!bookingId,
  })
}

export function useRefundBooking(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, req }: { id: string; req: ProcessRefundInput }) =>
      refundBooking(id, req),
    onSuccess: (updated, { id }) => {
      mergeBookingIntoCache(qc, shopId, updated)
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.history(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.paymentHistoryAll(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.refunds(id) })
      qc.invalidateQueries({ queryKey: qk.customers.bookings(updated.customer_id) })
      invalidateCustomers(qc)
      invalidateDashboard(qc)
      toast.success('환불 처리됐어요')
    },
    onError: (err) => {
      console.error('[refundBooking]', err)
      toast.error(apiMsg(err, '환불 처리에 실패했어요'))
    },
  })
}

export function useDeleteBooking(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteBooking(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.history(shopId) })
      qc.invalidateQueries({ queryKey: qk.bookings.paymentHistoryAll(shopId) })
      invalidateCustomers(qc)
      invalidateDashboard(qc)
      toast.success('예약이 삭제됐어요')
    },
    onError: (err) => {
      console.error('[deleteBooking]', err)
      toast.error(apiMsg(err, '예약 삭제에 실패했어요'))
    },
  })
}
