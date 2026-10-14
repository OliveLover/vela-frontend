import { useMutation, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { toast } from '../../../store/toastStore.ts'
import { deleteBookingPhoto, uploadBookingPhoto } from './bookingPhotos.api.ts'

function apiMsg(err: unknown, fallback: string): string {
  const e = err as ApiError | undefined
  return e?.message ? `${fallback}: ${e.message}` : fallback
}

export function useUploadBookingPhoto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ bookingId, type, file }: { bookingId: string; type: 'before' | 'after'; file: File; customerId: string }) =>
      uploadBookingPhoto(bookingId, type, file),
    onSuccess: (_photo, { customerId }) => {
      qc.invalidateQueries({ queryKey: qk.customers.bookings(customerId) })
    },
    onError: (err) => {
      console.error('[uploadBookingPhoto]', err)
      toast.error(apiMsg(err, '사진 업로드에 실패했어요'))
    },
  })
}

export function useDeleteBookingPhoto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ bookingId, photoId }: { bookingId: string; photoId: string; customerId: string }) =>
      deleteBookingPhoto(bookingId, photoId),
    onSuccess: (_void, { customerId }) => {
      qc.invalidateQueries({ queryKey: qk.customers.bookings(customerId) })
      toast.success('사진이 삭제됐어요')
    },
    onError: (err) => {
      console.error('[deleteBookingPhoto]', err)
      toast.error(apiMsg(err, '사진 삭제에 실패했어요'))
    },
  })
}
