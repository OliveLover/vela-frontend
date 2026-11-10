import type { ReactNode } from 'react'
import type { ShopActivity } from './types.ts'
import {
  IoCalendarOutline,
  IoCardOutline,
  IoNotificationsOutline,
  IoPersonOutline,
  IoPricetagOutline,
  IoRepeatOutline,
  IoTicketOutline,
  IoWalletOutline,
} from 'react-icons/io5'

interface ActivityVisual {
  icon: ReactNode
  color: string
}

// 메시지 문구(백엔드가 고정된 한국어 패턴으로 내려줌)로 종류를 구분해서 아이콘/색을 고름 —
// "예약 결제를"처럼 여러 키워드가 겹칠 수 있어서, 더 구체적인 키워드부터 순서대로 검사
const RULES: { keyword: string; icon: ReactNode; color: string }[] = [
  { keyword: '충전', icon: <IoWalletOutline size={15} />, color: '#ec4899' },
  { keyword: '회원권', icon: <IoTicketOutline size={15} />, color: '#f59e0b' },
  { keyword: '정기구독', icon: <IoRepeatOutline size={15} />, color: '#14b8a6' },
  { keyword: '서비스', icon: <IoPricetagOutline size={15} />, color: '#6b7280' },
  { keyword: '직원', icon: <IoPersonOutline size={15} />, color: '#3b82f6' },
  { keyword: '결제', icon: <IoCardOutline size={15} />, color: '#22c55e' },
  { keyword: '예약', icon: <IoCalendarOutline size={15} />, color: '#6366f1' },
]

export function getActivityVisual(message: string): ActivityVisual {
  const rule = RULES.find((r) => message.includes(r.keyword))
  return rule ?? { icon: <IoNotificationsOutline size={15} />, color: '#6b7280' }
}

// "OO님이 " 부분만 굵게 보이도록 메시지를 둘로 쪼갬
export function splitActorFromMessage(message: string): { actorPart: string; restPart: string } {
  const idx = message.indexOf('님이 ')
  if (idx === -1) return { actorPart: '', restPart: message }
  return { actorPart: message.slice(0, idx + 3), restPart: message.slice(idx + 3) }
}

// 알림 클릭 시 이동할 경로 — 사장님/직원 역할에 따라 라우트 프리픽스가 다름. BOOKING은
// 그룹 예약이어도 그 그룹에 속한 예약 하나의 id면 충분(예약 페이지가 알아서 같은 그룹을 묶어서 보여줌)
export function getActivityTargetRoute(
  activity: ShopActivity,
  isOwner: boolean
): { path: string; state: Record<string, string> } | null {
  if (!activity.target_type || !activity.target_id) return null
  const prefix = isOwner ? '/owner' : '/shop'

  switch (activity.target_type) {
    case 'BOOKING':
      return {
        path: `${prefix}/bookings`,
        state: { focusId: activity.target_id, focusDate: activity.target_date ?? '' },
      }
    case 'STAFF':
      return { path: `${prefix}/staff`, state: { focusId: activity.target_id } }
    case 'SERVICE':
      return { path: `${prefix}/services`, state: { focusId: activity.target_id } }
    case 'MEMBERSHIP_PLAN':
      return { path: `${prefix}/memberships`, state: { focusId: activity.target_id } }
    case 'SUBSCRIPTION_PLAN':
      return { path: `${prefix}/subscription-plans`, state: { focusId: activity.target_id } }
    case 'CUSTOMER':
      return { path: `${prefix}/customers`, state: { focusId: activity.target_id } }
    default:
      return null
  }
}
