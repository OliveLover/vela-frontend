import { useEffect, useState } from 'react'
import { RouterProvider } from 'react-router-dom'
import { getIdToken, isTokenExpired, refreshTokens, setTokens } from './lib/auth.ts'
import userPool from './lib/cognito.ts'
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
  const { setAuth, isAuthenticated, clearAuth } = useAuthStore()

  useEffect(() => {
    const cognitoUser = userPool.getCurrentUser()
    if (!cognitoUser) {
      // 소셜 로그인 유저: SDK 세션 없이 idToken만 있음
      const idToken = getIdToken()
      if (!idToken) {
        clearAuth()
        setReady(true)
        return
      }
      if (!isTokenExpired(idToken)) {
        setReady(true)
        return
      }
      // idToken 만료 → refresh 시도
      refreshTokens()
        .then(() => setReady(true))
        .catch(() => {
          clearAuth()
          setReady(true)
        })
      return
    }
    cognitoUser.getSession((err: Error | null, session: any) => {
      if (err || !session?.isValid()) {
        // 세션 만료 → 로그아웃 처리
        clearAuth()
      } else {
        // apiClient가 쓸 idToken 항상 갱신
        setTokens(session.getIdToken().getJwtToken())

        if (!isAuthenticated) {
          // persist된 auth가 없을 때만 JWT 클레임으로 복원
          // (소셜 로그인 유저는 custom:role이 JWT에 있음)
          const payload = session.getIdToken().decodePayload()
          setAuth({
            userId: payload.sub,
            email: payload.email,
            name: payload.name,
            role: payload['custom:role'],
            brandId: payload['custom:brandId'],
            shopId: payload['custom:shopId'],
          })
        }
        // isAuthenticated가 이미 true면 persist된 auth 그대로 사용
        // (이메일 가입 유저는 JWT에 role이 없으므로 덮어쓰지 않음)
      }
      setReady(true)
    })
  }, [])

  if (!ready) return null // 세션 확인 전까지 렌더링 블락

  return <RouterProvider router={router} />
}

export default App
