import {
  CognitoUserPool,
  type CognitoUserSession,
} from 'amazon-cognito-identity-js'

const userPool = new CognitoUserPool({
  UserPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID,
  ClientId: import.meta.env.VITE_COGNITO_CLIENT_ID,
})

export default userPool

export function getSession(): Promise<CognitoUserSession | null> {
  return new Promise((resolve, reject) => {
    const user = userPool.getCurrentUser()
    if (!user) {
      resolve(null)
      return
    }
    user.getSession((err: Error | null, session: CognitoUserSession | null) => {
      if (err) reject(err)
      else resolve(session)
    })
  })
}

export async function getAccessToken(): Promise<string | null> {
  const session = await getSession()
  if (session && session.isValid()) {
    return session.getIdToken().getJwtToken()
  }
  return getSocialToken() // 이메일 세션 없으면 소셜 토큰
}

export async function refreshSession(): Promise<void> {
  const session = await getSession()
  if (!session || !session.isValid()) {
    throw new Error('세션 갱신 실패')
  }
}

export function clearSession(): void {
  const user = userPool.getCurrentUser()
  user?.signOut()
}

const COGNITO_DOMAIN = import.meta.env.VITE_COGNITO_DOMAIN
const REDIRECT_URI = import.meta.env.VITE_COGNITO_REDIRECT_URI
const CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID

// 소셜 로그인 시작 — Cognito Hosted UI로 리다이렉트
export function signInWithProvider(
  provider: 'Google' | 'Apple' | 'Naver' | 'Kakao'
) {
  // CSRF(Cross Sige Requres Forgery) 공격방지
  const state = Math.random().toString(36).substring(7)

  // 2. [추가] 브라우저 세션에 저장 (이게 있어야 나중에 AuthCallbackPage에서 비교 가능)
  sessionStorage.setItem('oauth_state', state)

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'code',
    scope: 'email openid profile',
    redirect_uri: REDIRECT_URI,
    identity_provider: provider,
    state: state,
  })
  window.location.href = `${COGNITO_DOMAIN}/oauth2/authorize?${params.toString()}`
}

const SOCIAL_TOKEN_KEY = 'vela-social-token'
export function setSocialToken(idToken: string) {
  localStorage.setItem(SOCIAL_TOKEN_KEY, idToken)
}

export function getSocialToken(): string | null {
  return localStorage.getItem(SOCIAL_TOKEN_KEY)
}

export function clearSocialToken() {
  localStorage.removeItem(SOCIAL_TOKEN_KEY)
}
