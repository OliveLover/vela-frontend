// API returns times as "오전 9:00" / "오후 2:30" (Korean AM/PM) — normalise to total minutes.
export function parseTimeMinutes(time: string): number {
  if (time.startsWith('오전') || time.startsWith('오후')) {
    const isPm = time.startsWith('오후')
    const [h, m] = time.slice(3).split(':').map(Number)
    const h24 = isPm ? (h === 12 ? 12 : h + 12) : (h === 12 ? 0 : h)
    return h24 * 60 + m
  }
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

// Convert API time ("오전 9:00" or "HH:mm") to "HH:mm" for <input type="time">.
export function toHHMM(time: string): string {
  if (!time.startsWith('오')) return time
  const isPm = time.startsWith('오후')
  const [h, m] = time.slice(3).split(':').map(Number)
  const h24 = isPm ? (h === 12 ? 12 : h + 12) : (h === 12 ? 0 : h)
  return `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

// "HH:mm"에 분(minutesToAdd)을 더한 "HH:mm" 반환 (자정 넘어가면 감싸줌)
export function addMinutesToTime(time: string, minutesToAdd: number): string {
  const [h, m] = time.split(':').map(Number)
  const total = ((h * 60 + m + minutesToAdd) % 1440 + 1440) % 1440
  const newH = Math.floor(total / 60)
  const newM = total % 60
  return `${String(newH).padStart(2, '0')}:${String(newM).padStart(2, '0')}`
}
