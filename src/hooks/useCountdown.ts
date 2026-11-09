import { useEffect, useRef, useState } from 'react'

// 메일 재발송 버튼처럼 "n초 뒤에 다시 누를 수 있음"을 보여줄 때 씀 — start(60)을 부르면
// 그 순간부터 1초마다 remaining이 줄어들다 0에서 멈춤
export function useCountdown() {
  const [remaining, setRemaining] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const start = (seconds: number) => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    setRemaining(seconds)
    intervalRef.current = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          if (intervalRef.current) clearInterval(intervalRef.current)
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  const reset = () => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    setRemaining(0)
  }

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [])

  return { remaining, start, reset }
}

// useCountdown과 달리 서버가 내려준 "만료시각"에서 매번 다시 계산하는 버전 — 컴포넌트가
// 언마운트됐다 다시 마운트돼도(모달 닫았다 열기 등) 정확한 값을 보여줌. expiresAt은
// "발급시각 + validityMinutes"로 저장된 값이고, 쿨다운은 발급시각 기준으로 cooldownSeconds만큼
export function useCooldownFromExpiry(
  expiresAt: string | null | undefined,
  validityMinutes: number,
  cooldownSeconds = 60
) {
  const computeRemaining = () => {
    if (!expiresAt) return 0
    const cooldownUntilMs = new Date(expiresAt).getTime() - validityMinutes * 60 * 1000 + cooldownSeconds * 1000
    return Math.max(0, Math.ceil((cooldownUntilMs - Date.now()) / 1000))
  }

  const [remaining, setRemaining] = useState(computeRemaining)

  // expiresAt이 바뀌면(다른 직원으로 전환 등) 렌더 중에 바로 다시 계산 — effect에서 동기
  // setState하는 걸 피하기 위한 렌더 타임 파생 상태 패턴
  const [prevExpiresAt, setPrevExpiresAt] = useState(expiresAt)
  if (expiresAt !== prevExpiresAt) {
    setPrevExpiresAt(expiresAt)
    setRemaining(computeRemaining())
  }

  useEffect(() => {
    if (remaining <= 0) return
    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(interval)
    // expiresAt이 바뀔 때만 인터벌을 새로 세팅하면 됨(remaining을 넣으면 매초 인터벌이
    // 재생성됨) — remaining은 위 렌더타임 분기에서 이미 최신값으로 맞춰져 있어서 안전
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt])

  return remaining
}
