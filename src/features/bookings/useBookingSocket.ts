import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'

export function useBookingSocket(shopId: string | undefined) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!shopId) return

    let ws: WebSocket | null = null
    let retryTimer: ReturnType<typeof setTimeout> | null = null
    let stopped = false

    const connect = () => {
      if (stopped) return

      const wsBase =
        (import.meta.env.VITE_WS_BASE_URL as string) ||
        (() => {
          const api = import.meta.env.VITE_API_BASE_URL as string
          return api.startsWith('http')
            ? new URL(api).origin.replace(/^http/, 'ws')
            : window.location.origin.replace(/^http/, 'ws')
        })()
      ws = new WebSocket(`${wsBase}/ws?shop_id=${shopId}`)

      ws.onmessage = () => {
        queryClient.invalidateQueries({ queryKey: ['bookings', shopId] })
      }

      ws.onclose = () => {
        if (!stopped) {
          retryTimer = setTimeout(connect, 3000)
        }
      }

      ws.onerror = () => ws?.close()
    }

    // StrictMode가 effect를 두 번 실행할 때 첫 연결이 즉시 닫히는 걸 방지
    const initTimer = setTimeout(connect, 50)

    return () => {
      stopped = true
      clearTimeout(initTimer)
      if (retryTimer) clearTimeout(retryTimer)
      ws?.close()
    }
  }, [shopId, queryClient])
}
