import { useEffect, useState } from 'react'
import { RouterProvider } from 'react-router-dom'
import { getIdToken, isTokenExpired, refreshTokens } from './lib/auth.ts'
import { router } from './router'
import { useAuthStore } from './store/authStore.ts'
import { useThemeStore } from './store/themeStore.ts'

const savedTheme = localStorage.getItem('vela-theme') as 'light' | 'dark' | null
if (savedTheme) {
  document.documentElement.setAttribute('data-theme', savedTheme)
  useThemeStore.getState().setTheme(savedTheme)
}

// 토큰이 없거나(비로그인) 아직 안 만료됐으면 추가 네트워크 호출 없이 바로 준비 완료 — 만료된
// 경우에만 아래 effect가 refreshTokens()를 기다려야 해서 false로 시작함
function isReadyWithoutRefresh(): boolean {
  const idToken = getIdToken()
  return !idToken || !isTokenExpired(idToken)
}

function App() {
  const [ready, setReady] = useState(isReadyWithoutRefresh)
  const { clearAuth } = useAuthStore()

  useEffect(() => {
    const idToken = getIdToken()
    if (!idToken) {
      clearAuth()
      return
    }
    if (!isTokenExpired(idToken)) return // persist된 authStore를 그대로 신뢰 (토큰 자체가 유효하므로)
    // 액세스 토큰 만료 → 갱신 시도
    refreshTokens()
      .then(() => setReady(true))
      .catch(() => {
        clearAuth()
        setReady(true)
      })
  }, [clearAuth])

  if (!ready) return null // 세션 확인 전까지 렌더링 블락

  return <RouterProvider router={router} />
}

export default App
