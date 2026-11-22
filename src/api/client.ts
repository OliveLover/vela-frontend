import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import {
  clearTokens,
  getIdToken,
  isTokenExpired,
  refreshTokens,
} from '../lib/auth.ts'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true, // HttpOnly 쿠키(vela_refresh) 자동 전송
})

// 인증 없이 호출되는 엔드포인트 — 401이 나도 "로그인 실패" 자체 응답이지
// "세션 만료"가 아니므로 토큰 첨부/refresh 재시도 대상에서 제외
const PUBLIC_AUTH_PATHS = ['/auth/login', '/auth/signup', '/auth/reissue', '/admin/auth/login']

function isPublicAuthRequest(url?: string): boolean {
  return !!url && PUBLIC_AUTH_PATHS.some((path) => url.includes(path))
}

// 요청: idToken 첨부 (만료됐으면 선제 갱신)
apiClient.interceptors.request.use(async (config) => {
  if (isPublicAuthRequest(config.url)) return config

  let token = getIdToken()
  if (token && isTokenExpired(token)) {
    try {
      token = await refreshTokens()
    } catch {
      token = null
    }
  }
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// 응답: 401이면 refresh 후 1회 재시도
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined
    const isAuthEndpoint = isPublicAuthRequest(original?.url)

    if (error.response?.status === 401 && original && !original._retry && !isAuthEndpoint) {
      original._retry = true
      try {
        const token = await refreshTokens()
        original.headers.Authorization = `Bearer ${token}`
        return apiClient(original)
      } catch {
        clearTokens()
        window.location.href = '/login'
        return Promise.reject(normalizeError(error))
      }
    }
    return Promise.reject(normalizeError(error))
  }
)

// ── 에러 모양 정규화 ──
export interface ApiError {
  status: number
  message: string
  code?: string
}

function normalizeError(error: AxiosError): ApiError {
  const data = error.response?.data as
    | { message?: string; code?: string; error?: { message?: string; code?: string } }
    | undefined
  const nested = data?.error
  return {
    status: error.response?.status ?? 0,
    message: nested?.message ?? data?.message ?? error.message ?? '알 수 없는 오류',
    code: nested?.code ?? data?.code,
  }
}

export default apiClient
