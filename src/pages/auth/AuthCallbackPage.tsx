import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore.ts'
import type { Role } from '../../types/auth.ts'

const COGNITO_DOMAIN = import.meta.env.VITE_COGNITO_DOMAIN
const CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID
const REDIRECT_URI = import.meta.env.VITE_COGNITO_REDIRECT_URI

interface IdTokenPayload {
  sub: string
  email: string
  name?: string
  picture?: string
  'custom:role'?: Role
  'custom:brandId'?: string
  'custom:shopId'?: string
}

// JWT 디코드 (payload만, 검증은 안 함 — 서명 검증은 백엔드에서)
function decodeJwt(token: string): IdTokenPayload {
  const base64Url = token.split('.')[1]
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
  const json = decodeURIComponent(
    atob(base64)
      .split('')
      .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
      .join('')
  )
  return JSON.parse(json)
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
        const payload = decodeJwt(data.id_token)

        // custom:role 유무로 신규/기존 분기
        const role = payload['custom:role']

        if (!role) {
          // 소셜 신규 유저 → 회원가입 페이지로 (email/name 넘김)
          navigate('/signup/social', {
            replace: true,
            state: {
              email: payload.email,
              name: payload.name ?? '',
              sub: payload.sub,
            },
          })
          return
        }

        // 기존 유저 → 로그인 완료
        setAuth({
          userId: payload.sub,
          email: payload.email,
          name: payload.name ?? '',
          role,
          brandId: payload['custom:brandId'],
          shopId: payload['custom:shopId'],
          picture: payload.picture,
        })

        if (role === 'SUPER_ADMIN')
          navigate('/admin/dashboard', { replace: true })
        else if (role === 'OWNER')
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
