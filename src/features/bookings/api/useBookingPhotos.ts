import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { toast } from '../../../store/toastStore.ts'
import { deleteBookingPhoto, getBookingGroupPhotos, getPhotoGallery, uploadBookingPhoto } from './bookingPhotos.api.ts'

function apiMsg(err: unknown, fallback: string): string {
  const e = err as ApiError | undefined
  return e?.message ? `${fallback}: ${e.message}` : fallback
}

// 매장 전체 시술 사진 갤러리 페이지용
export function usePhotoGallery(shopId: string) {
  return useQuery({
    queryKey: qk.bookings.photoGallery(shopId),
    queryFn: getPhotoGallery,
    enabled: !!shopId,
  })
}

// 예약상세 팝업(BookingActionModal)의 "사진 추가" 버튼용 — groupId가 없으면(아직 로드 전) 비활성
export function useBookingGroupPhotos(groupId: string | undefined) {
  return useQuery({
    queryKey: qk.bookings.groupPhotos(groupId ?? ''),
    queryFn: () => getBookingGroupPhotos(groupId!),
    enabled: !!groupId,
  })
}

export function useUploadBookingPhoto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ groupId, type, file }: { groupId: string; type: 'before' | 'after'; file: File; customerId: string }) =>
      uploadBookingPhoto(groupId, type, file),
    onSuccess: (_photo, { groupId, customerId }) => {
      qc.invalidateQueries({ queryKey: qk.customers.bookings(customerId) })
      qc.invalidateQueries({ queryKey: qk.bookings.groupPhotos(groupId) })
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
    mutationFn: ({ groupId, photoId }: { groupId: string; photoId: string; customerId: string }) =>
      deleteBookingPhoto(groupId, photoId),
    onSuccess: (_void, { groupId, customerId }) => {
      qc.invalidateQueries({ queryKey: qk.customers.bookings(customerId) })
      qc.invalidateQueries({ queryKey: qk.bookings.groupPhotos(groupId) })
      toast.success('사진이 삭제됐어요')
    },
    onError: (err) => {
      console.error('[deleteBookingPhoto]', err)
      toast.error(apiMsg(err, '사진 삭제에 실패했어요'))
    },
  })
}
