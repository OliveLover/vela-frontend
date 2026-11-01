import { useEffect, useState } from 'react'

export function useTypewriter(text: string, speed = 60) {
  const [displayed, setDisplayed] = useState('')

  // text/speed가 바뀌면 처음부터 다시 타이핑 — effect 대신 렌더링 중 비교로 리셋
  const [prevText, setPrevText] = useState(text)
  const [prevSpeed, setPrevSpeed] = useState(speed)
  if (text !== prevText || speed !== prevSpeed) {
    setPrevText(text)
    setPrevSpeed(speed)
    setDisplayed('')
  }

  useEffect(() => {
    let i = 0
    const timer = setInterval(() => {
      i++
      setDisplayed(text.slice(0, i))
      if (i >= text.length) clearInterval(timer)
    }, speed)
    return () => clearInterval(timer)
  }, [text, speed])

  return displayed
}
