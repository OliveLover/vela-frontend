import apiClient from '../../../api/client.ts'
import type { PaymentHistory } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

const USE_MOCK = false

let mockPayments: Record<string, PaymentHistory[]> = {
  '1': [
    {
      payment_id: 'p1',
      date: '2026-05-10',
      service_name: '커트',
      amount: 30000,
      paid_amount: 30000,
      payment_method: 'card',
      is_settled: true,
    },
    {
      payment_id: 'p2',
      date: '2026-04-15',
      service_name: '염색',
      amount: 80000,
      paid_amount: 80000,
      payment_method: 'cash',
      is_settled: true,
    },
    {
      payment_id: 'p3',
      date: '2026-03-22',
      service_name: '파마',
      amount: 100000,
      paid_amount: 100000,
      payment_method: 'card',
      is_settled: true,
    },
  ],
  '2': [
    {
      payment_id: 'p4',
      date: '2026-04-20',
      service_name: '커트',
      amount: 30000,
      paid_amount: 30000,
      payment_method: 'card',
      is_settled: true,
    },
    {
      payment_id: 'p5',
      date: '2026-03-10',
      service_name: '염색',
      amount: 80000,
      paid_amount: 0,
      payment_method: 'unpaid',
      is_settled: false,
    },
  ],
  '3': [
    {
      payment_id: 'p6',
      date: '2026-05-18',
      service_name: '커트',
      amount: 30000,
      paid_amount: 0,
      payment_method: 'unpaid',
      is_settled: false,
    },
    {
      payment_id: 'p7',
      date: '2026-04-01',
      service_name: '파마',
      amount: 100000,
      paid_amount: 100000,
      payment_method: 'transfer',
      is_settled: true,
    },
  ],
}

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms))

export async function getPaymentHistories(customerId: string): Promise<PaymentHistory[]> {
  if (USE_MOCK) {
    await delay()
    return mockPayments[customerId] ?? []
  }
  const { data } = await apiClient.get<ApiResponse<PaymentHistory[]>>(`/shop/customers/${customerId}/payments`)
  return data.data
}

export async function settlePayment(paymentId: string, amount: number): Promise<PaymentHistory> {
  if (USE_MOCK) {
    await delay()
    for (const customerId in mockPayments) {
      const payments = mockPayments[customerId]
      const idx = payments.findIndex((p) => p.payment_id === paymentId)
      if (idx !== -1) {
        const p = payments[idx]
        const newPaidAmount = p.paid_amount + amount
        const isSettled = newPaidAmount >= p.amount
        const updated: PaymentHistory = {
          ...p,
          paid_amount: newPaidAmount,
          is_settled: isSettled,
          payment_method: isSettled ? 'cash' : p.payment_method,
        }
        mockPayments = {
          ...mockPayments,
          [customerId]: payments.map((pay, i) => (i === idx ? updated : pay)),
        }
        return updated
      }
    }
    throw new Error('Payment not found')
  }
  const { data } = await apiClient.patch<ApiResponse<PaymentHistory>>(`/shop/bookings/${paymentId}/settle`, { amount })
  return data.data
}
