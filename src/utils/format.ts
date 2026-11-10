export function formatPrice(price: number) {
  if (price === 0) return '무료'
  return `${price.toLocaleString()}원`
}

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}분`
  return m > 0 ? `${h}시간 ${m}분` : `${h}시간`
}

export function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR')
}

// "2026년 11월 8일" 형식 — 조회 기간 표시용(예약/회원권/정기구독/수납 이력 상단 문구)
export function formatDateLong(date: string) {
  const d = new Date(date)
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`
}

// 알림 피드용 — "방금 전"/"5분 전"처럼 상대 시간으로 표시, 하루 넘으면 날짜로
export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return '방금 전'
  if (diffMin < 60) return `${diffMin}분 전`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour}시간 전`
  return formatDate(isoDate)
}

// 화면 표시용 하이픈 포맷 — 서버로 보낼 땐 숫자만 남겨서 전송 (DB엔 하이픈 없이 저장)
export function formatPhoneNumber(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  if (digits.startsWith('02')) {
    if (digits.length <= 2) return digits
    if (digits.length <= 5) return `${digits.slice(0, 2)}-${digits.slice(2)}`
    if (digits.length <= 9) return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`
  }
  if (digits.length <= 3) return digits
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`
  if (digits.length <= 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`
}
