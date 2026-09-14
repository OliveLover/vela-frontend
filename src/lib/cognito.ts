import { CognitoUserPool } from 'amazon-cognito-identity-js'

// Cognito 사용 중단 예정 (Java 백엔드 자체 인증으로 전환) - 값이 없어도 앱이 죽지 않도록 임시 placeholder
const userPool = new CognitoUserPool({
  UserPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID || 'ap-northeast-2_placeholder',
  ClientId: import.meta.env.VITE_COGNITO_CLIENT_ID || 'placeholder',
})

export default userPool

export function clearSession(): void {
  userPool.getCurrentUser()?.signOut()
  localStorage.removeItem('vela-social-tokens')
}

// --- 3. 소셜 로그인 시작 (Hosted UI 리다이렉트) ---
export function signInWithProvider(
  provider: 'Google'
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
