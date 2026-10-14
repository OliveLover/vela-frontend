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

export async function uploadBookingPhoto(
  bookingId: string,
  type: 'before' | 'after',
  file: File
): Promise<BookingPhoto> {
  const formData = new FormData()
  formData.append('type', type.toUpperCase())
  formData.append('file', file)
  const { data } = await apiClient.post<ApiResponse<BookingPhotoResponseDto>>(
    `/bookings/${bookingId}/photos`,
    formData,
    // apiClient 인스턴스가 기본 Content-Type을 application/json으로 고정해 둬서, 그냥 문자열로
    // 덮어쓰면 boundary 없이 깨짐 — undefined로 지워야 axios/브라우저가 FormData로부터
    // boundary 포함한 multipart/form-data를 자동으로 채움
    { headers: { 'Content-Type': undefined } }
  )
  return { photo_id: data.data.photo_id, type: data.data.type as 'BEFORE' | 'AFTER', url: data.data.url }
}

export async function deleteBookingPhoto(bookingId: string, photoId: string): Promise<void> {
  await apiClient.delete(`/bookings/${bookingId}/photos/${photoId}`)
}
