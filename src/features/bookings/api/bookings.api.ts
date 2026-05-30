import apiClient from '../../../api/client.ts'
import type { Booking } from '../types.ts'

// 백엔드 뜨기 전까지 true. 뜨면 false로만 바꾸면 됨.
const USE_MOCK = true

// ── mock 데이터 (구 dummyBookings, id 채움) ──
let mockBookings: Booking[] = [
  {
    booking_id: '1',
    shop_id: 'shop-1',
    date: '2026-05-27',
    start_time: '10:00',
    end_time: '11:00',
    customer_id: 'c-1',
    customer_name: '김민지',
    service_id: 's-1',
    service_name: '커트',
    staff_id: 'u-1',
    staff_name: '김매니저',
    status: 'confirmed',
  },
  {
    booking_id: '2',
    shop_id: 'shop-1',
    date: '2026-05-27',
    start_time: '10:30',
    end_time: '12:30',
    customer_id: 'c-2',
    customer_name: '이수진',
    service_id: 's-2',
    service_name: '염색',
    staff_id: 'u-2',
    staff_name: '이스태프',
    status: 'paid',
    amount: 80000,
    paid_amount: 80000,
    payment_method: 'card',
  },
  {
    booking_id: '3',
    shop_id: 'shop-1',
    date: '2026-05-27',
    start_time: '14:00',
    end_time: '16:30',
    customer_id: 'c-3',
    customer_name: '박지현',
    service_id: 's-3',
    service_name: '파마',
    staff_id: 'u-3',
    staff_name: '박스태프',
    status: 'paid',
    amount: 100000,
    paid_amount: 100000,
    payment_method: 'cash',
  },
  {
    booking_id: '4',
    shop_id: 'shop-1',
    date: '2026-05-27',
    start_time: '11:00',
    end_time: '12:00',
    customer_id: 'c-4',
    customer_name: '홍길동',
    service_id: 's-1',
    service_name: '커트',
    staff_id: 'u-1',
    staff_name: '김매니저',
    status: 'unpaid',
    amount: 30000,
    paid_amount: 0,
  },
  {
    booking_id: '5',
    shop_id: 'shop-1',
    date: '2026-05-28',
    start_time: '10:00',
    end_time: '11:00',
    customer_id: 'c-5',
    customer_name: '최지원',
    service_id: 's-1',
    service_name: '커트',
    staff_id: 'u-2',
    staff_name: '이스태프',
    status: 'confirmed',
  },
  {
    booking_id: '6',
    shop_id: 'shop-1',
    date: '2026-05-28',
    start_time: '13:00',
    end_time: '14:00',
    customer_id: 'c-6',
    customer_name: '강지수',
    service_id: 's-1',
    service_name: '커트',
    staff_id: 'u-1',
    staff_name: '김매니저',
    status: 'noshow',
  },
  {
    booking_id: '7',
    shop_id: 'shop-1',
    date: '2026-05-29',
    start_time: '11:00',
    end_time: '12:00',
    customer_id: 'c-7',
    customer_name: '정민수',
    service_id: 's-1',
    service_name: '커트',
    staff_id: 'u-3',
    staff_name: '박스태프',
    status: 'cancelled',
  },
]

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms))

export type BookingInput = Omit<Booking, 'booking_id'>

// 목록 조회
export async function getBookings(shopId: string): Promise<Booking[]> {
  if (USE_MOCK) {
    await delay(2000)
    return mockBookings.filter((b) => b.shop_id === shopId)
  }
  const { data } = await apiClient.get<Booking[]>('/bookings', {
    params: { shop_id: shopId },
  })
  return data
}

// 생성
export async function createBooking(input: BookingInput): Promise<Booking> {
  if (USE_MOCK) {
    await delay()
    const created = { ...input, booking_id: String(Date.now()) }
    mockBookings = [...mockBookings, created]
    return created
  }
  const { data } = await apiClient.post<Booking>('/bookings', input)
  return data
}

// 수정 (부분 업데이트)
export async function updateBooking(
  id: string,
  patch: Partial<BookingInput>
): Promise<Booking> {
  if (USE_MOCK) {
    await delay()
    mockBookings = mockBookings.map((b) =>
      b.booking_id === id ? { ...b, ...patch } : b
    )
    return mockBookings.find((b) => b.booking_id === id)!
  }
  const { data } = await apiClient.patch<Booking>(`/bookings/${id}`, patch)
  return data
}

// 삭제
export async function deleteBooking(id: string): Promise<void> {
  if (USE_MOCK) {
    await delay()
    mockBookings = mockBookings.filter((b) => b.booking_id !== id)
    return
  }
  await apiClient.delete(`/bookings/${id}`)
}
