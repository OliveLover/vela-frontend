import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

// 알림(종모양) 클릭으로 들어왔을 때(navigate state의 focusId) 목록이 로드되자마자 그 항목을
// 찾아 콜백을 한 번만 실행 — 여러 목록 페이지(직원/서비스/회원권/구독/고객)에서 공통으로 재사용
export function useFocusTarget<T>(
  items: T[],
  getId: (item: T) => string,
  onFound: (item: T) => void
) {
  const location = useLocation()
  const focusId = (location.state as { focusId?: string } | null)?.focusId
  const handledRef = useRef(false)

  useEffect(() => {
    if (!focusId || handledRef.current || items.length === 0) return
    const found = items.find((item) => getId(item) === focusId)
    if (found) {
      handledRef.current = true
      onFound(found)
    }
  }, [focusId, items, getId, onFound])
}
