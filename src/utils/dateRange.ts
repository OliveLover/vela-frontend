function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function toDateStr(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

// 이력 화면들(예약/회원권/정기구독/수납)의 기본 조회 기간 — 오늘부터 1년 전까지
export function getDefaultDateRange(): { from: string; to: string } {
  const to = new Date()
  const from = new Date()
  from.setFullYear(from.getFullYear() - 1)
  return { from: toDateStr(from), to: toDateStr(to) }
}
