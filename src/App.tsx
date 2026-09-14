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

function App() {
  const [ready, setReady] = useState(false)
  const { clearAuth } = useAuthStore()

  useEffect(() => {
    const idToken = getIdToken()
    if (!idToken) {
      clearAuth()
      setReady(true)
      return
    }
    if (!isTokenExpired(idToken)) {
      // persist된 authStore를 그대로 신뢰 (토큰 자체가 유효하므로)
      setReady(true)
      return
    }
    // 액세스 토큰 만료 → 갱신 시도
    refreshTokens()
      .then(() => setReady(true))
      .catch(() => {
        clearAuth()
        setReady(true)
      })
  }, [])

  if (!ready) return null // 세션 확인 전까지 렌더링 블락

  return <RouterProvider router={router} />
}

export default App
