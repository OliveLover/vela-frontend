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

// 요청: idToken 첨부 (만료됐으면 선제 갱신)
apiClient.interceptors.request.use(async (config) => {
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
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true
      try {
        const token = await refreshTokens()
        original.headers.Authorization = `Bearer ${token}`
        return apiClient(original)
      } catch {
        clearTokens()
        window.location.href = '/login'
        return Promise.reject(error)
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
