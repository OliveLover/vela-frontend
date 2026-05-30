import apiClient from '../../../api/client.ts'
import type { Revenue } from '../types.ts'

const USE_MOCK = true

const mockRevenues: Revenue[] = [
  {
    revenue_id: '1',
    shop_id: 'shop-1',
    date: '2026-05-10',
    customer_name: '김민지',
    service_name: '커트',
    staff_name: '김매니저',
    amount: 30000,
    payment_method: 'card',
    type: 'payment',
  },
  {
    revenue_id: '2',
    shop_id: 'shop-1',
    date: '2026-05-10',
    customer_name: '이수진',
    service_name: '염색',
    staff_name: '이스태프',
    amount: 80000,
    payment_method: 'cash',
    type: 'payment',
  },
  {
    revenue_id: '3',
    shop_id: 'shop-1',
    date: '2026-05-10',
    customer_name: '박지현',
    service_name: '파마',
    staff_name: '김매니저',
    amount: 100000,
    payment_method: 'card',
    type: 'payment',
  },
  {
    revenue_id: '4',
    shop_id: 'shop-1',
    date: '2026-05-09',
    customer_name: '홍길동',
    service_name: '커트',
    staff_name: '이스태프',
    amount: 30000,
    payment_method: 'transfer',
    type: 'payment',
  },
  {
    revenue_id: '5',
    shop_id: 'shop-1',
    date: '2026-05-09',
    customer_name: '최지원',
    service_name: '염색',
    staff_name: '김매니저',
    amount: 80000,
    payment_method: 'card',
    type: 'payment',
  },
  {
    revenue_id: '6',
    shop_id: 'shop-1',
    date: '2026-05-08',
    customer_name: '이수진',
    service_name: '커트',
    staff_name: '이스태프',
    amount: 30000,
    payment_method: 'cash',
    type: 'refund',
  },
  {
    revenue_id: '7',
    shop_id: 'shop-1',
    date: '2026-05-21',
    customer_name: '김고은',
    service_name: '커트',
    staff_name: '김매니저',
    amount: 20000,
    payment_method: 'unpaid',
    type: 'payment',
  },
]

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms))

export async function getRevenues(
  shopId: string,
  from: string,
  to: string
): Promise<Revenue[]> {
  if (USE_MOCK) {
    await delay()
    return mockRevenues.filter(
      (r) => r.shop_id === shopId && r.date >= from && r.date <= to
    )
  }
  const { data } = await apiClient.get<Revenue[]>('/revenues', {
    params: { shop_id: shopId, from, to },
  })
  return data
}
