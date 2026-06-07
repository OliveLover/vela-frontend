import { CognitoUserPool } from 'amazon-cognito-identity-js'

const userPool = new CognitoUserPool({
  UserPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID,
  ClientId: import.meta.env.VITE_COGNITO_CLIENT_ID,
})

export default userPool

export function clearSession(): void {
  userPool.getCurrentUser()?.signOut()
  localStorage.removeItem('vela-social-tokens')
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
