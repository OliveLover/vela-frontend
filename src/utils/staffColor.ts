// 백엔드에 직원별 커스텀 색상 필드가 없어서, id 기반으로 고정 팔레트에서 결정적으로 배정
const PALETTE = [
  '#6366f1', '#22c55e', '#d97706', '#ef4444', '#06b6d4',
  '#a855f7', '#ec4899', '#84cc16', '#f59e0b', '#3b82f6',
]

export function staffColor(id: string): string {
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  }
  return PALETTE[hash % PALETTE.length]
}
