import type { ConsultationStatus } from './types'

export const consultationStatusLabel: Record<ConsultationStatus, string> = {
  confirmed: '상담',
  in_progress: '상담중',
  cancelled: '취소',
  noshow: '노쇼',
}

// 예약 블록과 한눈에 구분되게 보라색 계열로 — 캘린더에서 같은 레인에 나란히 보일 때 색만으로도
// 예약인지 상담인지 바로 알 수 있어야 함
export const consultationStatusColor: Record<ConsultationStatus, string> = {
  confirmed: '#7c3aed',
  in_progress: '#a21caf',
  cancelled: '#9ca3af',
  noshow: '#ef4444',
}
