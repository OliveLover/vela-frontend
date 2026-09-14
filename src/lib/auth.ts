const ID_TOKEN_KEY = 'vela_id_token'
const REFRESH_TOKEN_KEY = 'vela_refresh_token'

// ── 토큰 저장 / 조회 ──────────────────────────────────────────
// apiClient가 Authorization 헤더에 쓰는 토큰. Cognito 시절엔 id_token,
// 지금(Spring)은 access_token — 이름만 다를 뿐 역할은 동일해서 그대로 재사용.
export function setTokens(idToken: string): void {
  localStorage.setItem(ID_TOKEN_KEY, idToken)
}

export function getIdToken(): string | null {
  return localStorage.getItem(ID_TOKEN_KEY)
}

export function setRefreshToken(refreshToken: string): void {
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY)
}

export function clearTokens(): void {
  localStorage.removeItem(ID_TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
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

// ── /auth/reissue로 액세스/리프레시 토큰 갱신 (로테이션) ──────
// 동시에 여러 요청이 만료를 감지해도 실제 reissue 호출은 1번만 나가도록
// 진행 중인 Promise를 공유 (아니면 회전된 refresh_token이 중복 사용돼
// REFRESH_TOKEN_REUSED로 전체 세션이 날아갈 수 있음)
let refreshPromise: Promise<string> | null = null

export async function refreshTokens(): Promise<string> {
  if (refreshPromise) return refreshPromise

  refreshPromise = (async () => {
    const currentRefreshToken = getRefreshToken()
    if (!currentRefreshToken) throw new Error('NO_REFRESH_TOKEN')

    const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/reissue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: currentRefreshToken }),
    })

    if (!res.ok) {
      // 재사용 탐지(REFRESH_TOKEN_REUSED) 포함 — 갱신 실패는 곧 세션 무효
      clearTokens()
      throw new Error('REFRESH_FAILED')
    }

    const body = await res.json()
    const data = body.data as { access_token: string; refresh_token: string }
    setTokens(data.access_token)
    setRefreshToken(data.refresh_token)
    return data.access_token
  })()

  try {
    return await refreshPromise
  } finally {
    refreshPromise = null
  }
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

