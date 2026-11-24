import { useEffect } from 'react'
import { getIdToken, isTokenExpired, refreshTokens } from '../../lib/auth.ts'
import { useNotificationStore } from '../../store/notificationStore.ts'
import { toast } from '../../store/toastStore.ts'
import { getRecentActivities } from './api/notifications.api.ts'
import type { ShopActivity } from './types.ts'

// 브라우저 EventSource는 커스텀 헤더를 못 보내서 Authorization 대신 쿼리스트링으로 토큰을
// 넘김(JwtAuthenticationFilter의 쿼리파라미터 fallback이 처리, 2026-11-10). Header.tsx가
// 앱 전체에서 한 번만 마운트돼 있어서 여기서 한 번만 연결하면 됨
export function useActivityStream(shopId: string | undefined) {
  const setInitial = useNotificationStore((s) => s.setInitial)
  const addActivity = useNotificationStore((s) => s.addActivity)

  useEffect(() => {
    if (!shopId) return

    let eventSource: EventSource | null = null
    let cancelled = false

    void (async () => {
      try {
        const activities = await getRecentActivities()
        if (!cancelled) setInitial(activities)
      } catch {
        // 알림은 부가 기능이라 초기 목록 조회가 실패해도 실시간 스트림 연결은 계속 시도
      }

      let token = getIdToken()
      if (token && isTokenExpired(token)) {
        try {
          token = await refreshTokens()
        } catch {
          token = null
        }
      }
      if (!token || cancelled) return

      const url = `${import.meta.env.VITE_API_BASE_URL}/notifications/stream?token=${encodeURIComponent(token)}`
      eventSource = new EventSource(url)
      eventSource.addEventListener('activity', (e) => {
        const activity = JSON.parse((e as MessageEvent).data) as ShopActivity
        addActivity(activity)
        // 플랜 변경(SUPER_ADMIN이 매장 관리에서 다운그레이드 등)은 종모양 뱃지만으로는
        // 놓치기 쉬운 중요한 변경이라 토스트로도 바로 알림(2026-11-23)
        if (activity.target_type === 'PLAN') {
          toast.info(activity.message)
        }
      })
    })()

    return () => {
      cancelled = true
      eventSource?.close()
    }
  }, [shopId, setInitial, addActivity])
}
