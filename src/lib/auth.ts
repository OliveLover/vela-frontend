const ID_TOKEN_KEY = 'vela_id_token'

// ── 토큰 저장 / 조회 ──────────────────────────────────────────
export function setTokens(idToken: string): void {
  localStorage.setItem(ID_TOKEN_KEY, idToken)
}

export function getIdToken(): string | null {
  return localStorage.getItem(ID_TOKEN_KEY)
}

export function clearTokens(): void {
  localStorage.removeItem(ID_TOKEN_KEY)
}

// ── JWT payload 디코드 (검증 X — 서명 검증은 백엔드 담당) ──────
export function decodeJwt<T = Record<string, unknown>>(token: string): T {
  const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
  const json = decodeURIComponent(
    atob(base64)
      .split('')
      .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
      .join('')
  )
  return JSON.parse(json)
}

// ── idToken 만료 여부 (exp 클레임 확인) ───────────────────────
// skewSeconds: 만료 직전 여유. 30초 전부터 만료로 간주해 미리 갱신.
export function isTokenExpired(token: string, skewSeconds = 30): boolean {
  try {
    const payload = decodeJwt<{ exp?: number }>(token)
    if (!payload.exp) return true
    return Date.now() >= (payload.exp - skewSeconds) * 1000
  } catch {
    return true
  }
}

// ── 백엔드 /auth/refresh로 새 idToken 발급 ───────────────────
// 백엔드가 HttpOnly 쿠키의 refreshToken으로 Cognito에 갱신 요청
export async function refreshTokens(): Promise<string> {
  const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
  })

  if (!res.ok) throw new Error('REFRESH_FAILED')

  const data = await res.json()
  setTokens(data.id_token)
  return data.id_token as string
}

// ── 정상 로그아웃: 백엔드 쿠키 삭제 + 로컬 토큰 정리 ──────────
export async function logout(): Promise<void> {
  try {
    await fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    })
  } finally {
    clearTokens()
    if (window.location.pathname !== '/login') {
      window.location.href = '/login'
    }
  }
}

