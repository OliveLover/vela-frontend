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
