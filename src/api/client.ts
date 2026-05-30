import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { clearSession, getAccessToken, refreshSession } from '../lib/cognito.ts'
// ↑ cognito.ts에 이 3개 함수가 있다고 가정 (아래 설명 참고)

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

// ── 요청: 토큰 첨부 ──
apiClient.interceptors.request.use(async (config) => {
  const token = await getAccessToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// ── 응답: 401이면 refresh 후 1회 재시도 ──
interface RetriableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined

    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true
      try {
        await refreshSession() // refresh 토큰으로 세션 갱신
        const token = await getAccessToken()
        if (token) {
          original.headers.Authorization = `Bearer ${token}`
        }
        return apiClient(original) // 원래 요청 재시도
      } catch {
        clearSession()
        window.location.href = '/login' // 최후의 수단 (나중에 개선)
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
    | { message?: string; code?: string }
    | undefined
  return {
    status: error.response?.status ?? 0,
    message: data?.message ?? error.message ?? '알 수 없는 오류',
    code: data?.code,
  }
}

export default apiClient
