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
