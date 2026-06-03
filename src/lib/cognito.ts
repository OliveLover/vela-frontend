import { CognitoUserPool } from 'amazon-cognito-identity-js'

const userPool = new CognitoUserPool({
  UserPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID,
  ClientId: import.meta.env.VITE_COGNITO_CLIENT_ID,
})

export default userPool

const SOCIAL_TOKEN_KEY = 'vela-social-tokens'

interface SocialTokens {
  idToken: string
  accessToken: string
  refreshToken: string
}

// --- 1. 소셜 토큰 관리 ---
export function setSocialTokens(tokens: SocialTokens) {
  localStorage.setItem(SOCIAL_TOKEN_KEY, JSON.stringify(tokens))
}

export function getSocialTokens(): SocialTokens | null {
  const data = localStorage.getItem(SOCIAL_TOKEN_KEY)
  return data ? (JSON.parse(data) as SocialTokens) : null
}

export function clearSocialTokens() {
  localStorage.removeItem(SOCIAL_TOKEN_KEY)
}

// --- 2. 통합 토큰/세션 로직 ---
// 백엔드(AuthMiddleware)는 idToken의 claims(email/name/sub)를 읽으므로
// accessToken이 아니라 idToken을 보낸다.
export async function getAccessToken(): Promise<string | null> {
  // A. 일반 로그인 (Cognito SDK) 우선 확인
  const user = userPool.getCurrentUser()
  if (user) {
    return new Promise((resolve) => {
      user.getSession((err: Error | null, session: any) => {
        if (err || !session || !session.isValid()) {
          // 일반 세션이 유효하지 않으면 소셜 idToken
          resolve(getSocialTokens()?.idToken || null)
        } else {
          resolve(session.getIdToken().getJwtToken())
        }
      })
    })
  }

  // B. 일반 세션이 없으면 소셜 idToken
  return getSocialTokens()?.idToken || null
}

export async function refreshSession(): Promise<void> {
  const socialTokens = getSocialTokens()

  // 소셜 로그인인 경우 — refresh_token으로 새 토큰 발급
  if (socialTokens?.refreshToken) {
    const res = await fetch(
      `${import.meta.env.VITE_COGNITO_DOMAIN}/oauth2/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: import.meta.env.VITE_COGNITO_CLIENT_ID,
          refresh_token: socialTokens.refreshToken,
        }),
      }
    )
    if (!res.ok) throw new Error('소셜 세션 갱신 실패')
    const data = await res.json()
    setSocialTokens({
      idToken: data.id_token,
      accessToken: data.access_token,
      // refresh_token은 재발급 시 응답에 없을 수 있어 기존 것 유지
      refreshToken: data.refresh_token || socialTokens.refreshToken,
    })
    return
  }

  // 일반 로그인은 SDK가 getSession 시 자동 갱신하므로 별도 처리 불필요
  throw new Error('갱신할 세션이 없습니다.')
}

export function clearSession(): void {
  userPool.getCurrentUser()?.signOut()
  clearSocialTokens()
}

// --- 3. 소셜 로그인 시작 (Hosted UI 리다이렉트) ---
export function signInWithProvider(
  provider: 'Google' | 'Apple' | 'Naver' | 'Kakao'
) {
  const state = Math.random().toString(36).substring(7)
  sessionStorage.setItem('oauth_state', state)

  const params = new URLSearchParams({
    client_id: import.meta.env.VITE_COGNITO_CLIENT_ID,
    response_type: 'code',
    scope: 'email openid profile',
    redirect_uri: import.meta.env.VITE_COGNITO_REDIRECT_URI,
    identity_provider: provider,
    state,
  })
  window.location.href = `${import.meta.env.VITE_COGNITO_DOMAIN}/oauth2/authorize?${params.toString()}`
}
