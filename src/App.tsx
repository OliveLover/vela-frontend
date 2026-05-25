import { useEffect, useState } from 'react'
import { RouterProvider } from 'react-router-dom'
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
  const { setAuth } = useAuthStore()

  useEffect(() => {
    const cognitoUser = userPool.getCurrentUser()
    if (!cognitoUser) {
      setReady(true)
      return
    }
    cognitoUser.getSession((err: Error | null, session: any) => {
      if (!err && session?.isValid()) {
        const payload = session.getIdToken().decodePayload()
        const token = session.getIdToken().getJwtToken()
        setAuth(
          {
            userId: payload.sub,
            email: payload.email,
            name: payload.name,
            role: payload['custom:role'],
            brandId: payload['custom:brandId'],
            shopId: payload['custom:shopId'],
          },
          token
        )
      }
      setReady(true)
    })
  }, [])

  if (!ready) return null // 세션 확인 전까지 렌더링 블락

  return <RouterProvider router={router} />
}

export default App
