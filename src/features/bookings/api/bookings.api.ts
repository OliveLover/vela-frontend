import apiClient from '../../../api/client.ts'
import type { Booking, CreateBookingInput, UpdateBookingInput } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getBookings(from: string, to: string): Promise<Booking[]> {
  const { data } = await apiClient.get<ApiResponse<Booking[]>>('/shop/bookings', {
    params: { from, to },
  })
  return data.data
}

export async function createBooking(input: CreateBookingInput): Promise<Booking> {
  const { data } = await apiClient.post<ApiResponse<Booking>>('/shop/bookings', input)
  return data.data
}

export async function updateBooking(id: string, req: UpdateBookingInput): Promise<Booking> {
  const { data } = await apiClient.patch<ApiResponse<Booking>>(`/shop/bookings/${id}`, req)
  return data.data
}

export async function deleteBooking(id: string): Promise<void> {
  await apiClient.delete(`/shop/bookings/${id}`)
}
