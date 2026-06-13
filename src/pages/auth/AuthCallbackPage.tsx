import { useEffect, useRef, useState } from 'react'
import Spinner from '../../components/ui/loader/Spinner.tsx'
import { useNavigate } from 'react-router-dom'
import apiClient from '../../api/client.ts'
import { setTokens } from '../../lib/auth.ts'
import { useAuthStore } from '../../store/authStore.ts'
import type { Role } from '../../types/auth.ts'

const COGNITO_DOMAIN = import.meta.env.VITE_COGNITO_DOMAIN
const CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID
const REDIRECT_URI = import.meta.env.VITE_COGNITO_REDIRECT_URI

interface SocialUser {
  id: string
  email: string
  name: string
  role: Role
  provider: string
  is_new: boolean
  needs_onboarding: boolean
}

export default function AuthCallbackPage() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const [error, setError] = useState('')
  const ranRef = useRef(false) // StrictMode 중복 실행 방지

  useEffect(() => {
    if (ranRef.current) return
    ranRef.current = true

    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    const errorParam = params.get('error')
    const stateFromUrl = params.get('state')
    const savedState = sessionStorage.getItem('oauth_state')

    // CSRF 검증: state 일치 확인
    if (!stateFromUrl || stateFromUrl !== savedState) {
      setError('인증 정보가 일치하지 않습니다. (CSRF 의심)')
      return
    }
    sessionStorage.removeItem('oauth_state')

    if (errorParam) {
      setError(`로그인 실패: ${errorParam}`)
      return
    }
    if (!code) {
      setError('인증 코드가 없습니다.')
      return
    }

    const exchangeToken = async () => {
      try {
        const res = await fetch(`${COGNITO_DOMAIN}/oauth2/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            client_id: CLIENT_ID,
            code,
            redirect_uri: REDIRECT_URI,
          }),
        })

        if (!res.ok) {
          throw new Error(`토큰 교환 실패 (${res.status})`)
        }

        const data = await res.json()
        setTokens(data.id_token)

        // 백엔드가 idToken으로 유저 조회/생성, refreshToken은 백엔드가 HttpOnly 쿠키로 저장
        const result = await apiClient.post('/auth/register', {
          refresh_token: data.refresh_token,
        })
        const raw = result.data
        const user = (raw?.data ?? raw) as SocialUser | undefined
        if (!user || typeof user.is_new !== 'boolean') {
          throw new Error(`서버 응답 오류: ${JSON.stringify(raw)}`)
        }

        if (user.is_new || user.needs_onboarding) {
          navigate('/signup/profile', {
            replace: true,
            state: { email: user.email, name: user.name },
          })
          return
        }

        // 기존 유저 → 로그인 완료
        setAuth({
          userId: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        })

        if (user.role === 'SUPER_ADMIN')
          navigate('/admin/dashboard', { replace: true })
        else if (user.role === 'OWNER')
          navigate('/owner/dashboard', { replace: true })
        else navigate('/shop/dashboard', { replace: true })
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : JSON.stringify(err) ?? '로그인 처리 중 오류가 발생했습니다.'
        )
      }
    }

    exchangeToken()
  }, [navigate, setAuth])

  if (error) {
    return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        <p>{error}</p>
        <button onClick={() => navigate('/login', { replace: true })}>
          로그인으로 돌아가기
        </button>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
      <Spinner />
    </div>
  )
}
