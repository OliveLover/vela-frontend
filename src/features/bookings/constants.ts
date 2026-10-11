import type { BookingStatus } from './types'

export const statusLabel: Record<BookingStatus, string> = {
  confirmed: '예약',
  in_progress: '시술중',
  paid: '결제',
  unpaid: '미수금',
  cancelled: '취소',
  noshow: '노쇼',
  refunded: '환불',
}

export const statusColor: Record<BookingStatus, string> = {
  confirmed: '#6366f1',
  in_progress: '#0d9488',
  paid: '#22c55e',
  unpaid: '#d97706',
  cancelled: '#9ca3af',
  noshow: '#ef4444',
  refunded: '#dc2626',
}

// 미수금은 별도 버튼이 아니라 결제 처리(PaymentModal)에서 남은 금액이 있을 때 자동으로 결정됨
export const statusChipOrder: BookingStatus[] = ['confirmed', 'in_progress', 'paid', 'cancelled', 'noshow']

// 하루 타임라인이 그리는 시간 범위. 이 범위 밖 시간으로 예약하면 화면에 안 보이니
// BookingFormModal에서 이 범위로 생성/수정을 막음(BookingsPage의 타임라인과 반드시 같은 값을 써야 함)
export const OPERATING_START_HOUR = 8
export const OPERATING_END_HOUR = 23
