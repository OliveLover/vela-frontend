import type { BookingStatus } from './types'

export const statusLabel: Record<BookingStatus, string> = {
  confirmed: '예약',
  paid: '결제',
  unpaid: '미수금',
  cancelled: '취소',
  noshow: '노쇼',
}

export const statusColor: Record<BookingStatus, string> = {
  confirmed: '#6366f1',
  paid: '#22c55e',
  unpaid: '#d97706',
  cancelled: '#9ca3af',
  noshow: '#ef4444',
}

// 미수금은 별도 버튼이 아니라 결제 처리(PaymentModal)에서 남은 금액이 있을 때 자동으로 결정됨
export const statusChipOrder: BookingStatus[] = ['confirmed', 'paid', 'cancelled', 'noshow']
