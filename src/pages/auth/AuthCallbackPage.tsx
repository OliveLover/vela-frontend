import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import apiClient from '../../api/client.ts'
import { setSocialTokens } from '../../lib/cognito.ts'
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
    const stateFromUrl = params.get('state') // URL에서 state를 꺼냄
    const savedState = sessionStorage.getItem('oauth_state') // 브라우저에 저장해둔 state를 꺼냄

    // 1. 보안 검증: state가 일치하는지 확인
    if (!stateFromUrl || stateFromUrl !== savedState) {
      setError('인증 정보가 일치하지 않습니다. (CSRF 의심)')
      return
    }

    // 2. 검증 통과 후 sessionStorage 삭제 (보안상 1회용)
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
        // 소셜 토큰 저장 → 이후 apiClient가 자동으로 헤더에 첨부
        setSocialTokens({
          idToken: data.id_token,
          accessToken: data.access_token,
          refreshToken: data.refresh_token, // 이 녀석이 있어야 나중에 갱신이 가능합니다!
        })

        // 백엔드에 유저 조회/생성 요청
        const result = await apiClient.post('/auth/social')
        const user = result.data.data as SocialUser

        if (user.is_new) {
          // 신규 유저 → 추가정보 입력 페이지
          navigate('/signup/social', {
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
            : '로그인 처리 중 오류가 발생했습니다.'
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
    <div style={{ padding: 40, textAlign: 'center' }}>
      <p>로그인 처리 중...</p>
    </div>
  )
}
