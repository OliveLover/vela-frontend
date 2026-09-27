import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { toast } from '../../../store/toastStore.ts'
import type { CreateBookingInput, ProcessPaymentInput, UpdateBookingInput } from '../types.ts'
import { createBooking, deleteBooking, getBookings, processPayment, updateBooking } from './bookings.api.ts'

function apiMsg(err: unknown, fallback: string): string {
  const e = err as ApiError | undefined
  return e?.message ? `${fallback}: ${e.message}` : fallback
}

export function useBookings(shopId: string, from: string, to: string) {
  return useQuery({
    queryKey: qk.bookings.list(shopId, from, to),
    queryFn: () => getBookings(shopId, from, to),
    enabled: !!shopId && !!from && !!to,
  })
}

export function useCreateBooking(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateBookingInput) => createBooking(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
      toast.success('결제가 처리됐어요')
    },
    onError: (err) => {
      console.error('[processPayment]', err)
      toast.error(apiMsg(err, '결제 처리에 실패했어요'))
    },
  })
}

export function useDeleteBooking(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteBooking(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
      toast.success('예약이 삭제됐어요')
    },
    onError: (err) => {
      console.error('[deleteBooking]', err)
      toast.error(apiMsg(err, '예약 삭제에 실패했어요'))
    },
  })
}
