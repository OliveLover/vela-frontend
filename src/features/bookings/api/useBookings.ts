import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import {
  createBooking,
  deleteBooking,
  getBookings,
  updateBooking,
  type BookingInput,
} from './bookings.api.ts'

// 목록 조회
export function useBookings(shopId: string) {
  return useQuery({
    queryKey: qk.bookings.all(shopId),
    queryFn: () => getBookings(shopId),
    enabled: !!shopId, // shopId 없으면 호출 안 함
  })
}

// 생성
export function useCreateBooking(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: BookingInput) => createBooking(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
    },
  })
}

// 수정
export function useUpdateBooking(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<BookingInput> }) =>
      updateBooking(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
    },
  })
}

// 삭제
export function useDeleteBooking(shopId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteBooking(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bookings.all(shopId) })
    },
  })
}
