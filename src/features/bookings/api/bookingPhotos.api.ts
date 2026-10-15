import apiClient from '../../../api/client.ts'
import type { BookingPhoto } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

interface BookingPhotoResponseDto {
  photo_id: string
  type: string
  url: string
}

// 사진은 예약(booking)이 아니라 방문(booking_group) 단위로 저장됨(2026-10-14) — 서비스
// 하나하나가 아니라 방문 전체 기준으로 보통 한 장씩 찍으므로, groupId로 올리고 지움
export async function uploadBookingPhoto(
  groupId: string,
  type: 'before' | 'after',
  file: File
): Promise<BookingPhoto> {
  const formData = new FormData()
  formData.append('type', type.toUpperCase())
  formData.append('file', file)
  const { data } = await apiClient.post<ApiResponse<BookingPhotoResponseDto>>(
    `/booking-groups/${groupId}/photos`,
    formData,
    // apiClient 인스턴스가 기본 Content-Type을 application/json으로 고정해 둬서, 그냥 문자열로
    // 덮어쓰면 boundary 없이 깨짐 — undefined로 지워야 axios/브라우저가 FormData로부터
    // boundary 포함한 multipart/form-data를 자동으로 채움
    { headers: { 'Content-Type': undefined } }
  )
  return { photo_id: data.data.photo_id, type: data.data.type as 'BEFORE' | 'AFTER', url: data.data.url }
}

export async function deleteBookingPhoto(groupId: string, photoId: string): Promise<void> {
  await apiClient.delete(`/booking-groups/${groupId}/photos/${photoId}`)
}
