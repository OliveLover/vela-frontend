import { useEffect, useRef, useState } from 'react'
import Spinner from '../../components/ui/loader/Spinner.tsx'
import { useNavigate } from 'react-router-dom'
import apiClient from '../../api/client.ts'
import { setTokens } from '../../lib/auth.ts'
import { useAuthStore } from '../../store/authStore.ts'
import type { Role, ShopMembership } from '../../types/auth.ts'

const COGNITO_DOMAIN = import.meta.env.VITE_COGNITO_DOMAIN
const CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID
const REDIRECT_URI = import.meta.env.VITE_COGNITO_REDIRECT_URI

const INVITE_TOKEN_KEY = 'vela_invite_token'

interface SocialUser {
  id: string
  email: string
  name: string
  role: Role
  provider: string
  is_new: boolean
  needs_onboarding: boolean
  shops: Record<string, ShopMembership>
}

function getRedirectPath(user: SocialUser): string {
  if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') {
    return '/admin/dashboard'
  }

  const activeShop = Object.values(user.shops ?? {}).find((s) => s.status === 'active')
  if (!activeShop) {
    const hasPending = Object.values(user.shops ?? {}).some((s) => s.status === 'pending')
    return hasPending ? '/pending' : '/signup/profile'
  }

  if (activeShop.role === 'OWNER') return '/owner/dashboard'
  return '/shop/dashboard'
}

export default function AuthCallbackPage() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const [error, setError] = useState('')
  const ranRef = useRef(false)

  useEffect(() => {
    if (ranRef.current) return
    ranRef.current = true

    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    const errorParam = params.get('error')
    const stateFromUrl = params.get('state')
    const savedState = sessionStorage.getItem('oauth_state')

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

        if (!res.ok) throw new Error(`토큰 교환 실패 (${res.status})`)

        const data = await res.json()
        setTokens(data.id_token)

        const result = await apiClient.post('/auth/register', {
          refresh_token: data.refresh_token,
        })
        const raw = result.data
        const user = (raw?.data ?? raw) as SocialUser | undefined
        if (!user || typeof user.is_new !== 'boolean') {
          throw new Error(`서버 응답 오류: ${JSON.stringify(raw)}`)
        }

        // 초대 토큰이 있으면 수락 처리
        const inviteToken = localStorage.getItem(INVITE_TOKEN_KEY)
        if (inviteToken) {
          try {
            const inviteResult = await apiClient.post(`/invitations/${inviteToken}/accept`)
            const inviteData = inviteResult.data?.data
            localStorage.removeItem(INVITE_TOKEN_KEY)

            // 초대 수락 후 갱신된 shops 정보로 authStore 업데이트
            if (inviteData?.shops) {
              user.shops = inviteData.shops
            }
          } catch (inviteErr) {
            console.error('초대 수락 실패:', inviteErr)
            localStorage.removeItem(INVITE_TOKEN_KEY)
          }
        }

        if (user.is_new || user.needs_onboarding) {
          navigate('/signup/profile', {
            replace: true,
            state: { email: user.email, name: user.name, isInvited: !!inviteToken },
          })
          return
        }

        setAuth({
          userId: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          shops: user.shops ?? {},
        })

        navigate(getRedirectPath(user), { replace: true })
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
