import type { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// client.ts가 모듈 로드 시점에 ../lib/auth.ts의 함수들을 가져다 쓰므로, 실제 fetch/localStorage
// 대신 전부 Mock으로 바꿔치기 — 인터셉터 "로직"만 보는 거지 실제 토큰 갱신 자체는 auth.test.ts가
// 이미 커버함
vi.mock('../lib/auth.ts', () => ({
  getIdToken: vi.fn(),
  isTokenExpired: vi.fn(),
  refreshTokens: vi.fn(),
  clearTokens: vi.fn(),
}))

import { clearTokens, getIdToken, isTokenExpired, refreshTokens } from '../lib/auth.ts'
import apiClient from './client.ts'

// axios는 등록된 인터셉터를 interceptors.request/response.handlers 배열에 들고 있음 — 실제
// 네트워크를 안 거치고 인터셉터 함수 자체를 직접 호출해서 로직만 단위 테스트함
type Handler<T> = { fulfilled?: T; rejected?: T }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const requestHandlers = (apiClient.interceptors.request as any).handlers as Handler<
  (config: InternalAxiosRequestConfig) => Promise<InternalAxiosRequestConfig>
>[]
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const responseHandlers = (apiClient.interceptors.response as any).handlers as Handler<
  (error: AxiosError) => Promise<unknown>
>[]
const requestInterceptor = requestHandlers[0].fulfilled!
const responseErrorInterceptor = responseHandlers[0].rejected!

function configOf(url: string, overrides: Partial<InternalAxiosRequestConfig> = {}): InternalAxiosRequestConfig {
  return { url, headers: {} as InternalAxiosRequestConfig['headers'], ...overrides } as InternalAxiosRequestConfig
}

function axiosErrorOf(status: number, config: InternalAxiosRequestConfig): AxiosError {
  return {
    isAxiosError: true,
    config,
    response: { status, data: {}, statusText: '', headers: {}, config },
    message: 'Request failed',
    name: 'AxiosError',
    toJSON: () => ({}),
  } as unknown as AxiosError
}

describe('apiClient 요청 인터셉터', () => {
  afterEach(() => {
    vi.resetAllMocks()
  })

  it('/auth/login 같은 공개 경로는 토큰 체크 없이 그대로 통과한다', async () => {
    const config = await requestInterceptor(configOf('/auth/login'))

    expect(config.headers.Authorization).toBeUndefined()
    expect(isTokenExpired).not.toHaveBeenCalled()
  })

  it('토큰이 있고 안 만료됐으면 그 토큰을 그대로 Authorization에 붙인다', async () => {
    vi.mocked(getIdToken).mockReturnValue('valid-token')
    vi.mocked(isTokenExpired).mockReturnValue(false)

    const config = await requestInterceptor(configOf('/bookings'))

    expect(config.headers.Authorization).toBe('Bearer valid-token')
    expect(refreshTokens).not.toHaveBeenCalled()
  })

  it('토큰이 만료됐으면 보내기 전에 refreshTokens()를 먼저 호출한다', async () => {
    vi.mocked(getIdToken).mockReturnValue('expired-token')
    vi.mocked(isTokenExpired).mockReturnValue(true)
    vi.mocked(refreshTokens).mockResolvedValue('new-token')

    const config = await requestInterceptor(configOf('/bookings'))

    expect(refreshTokens).toHaveBeenCalledTimes(1)
    expect(config.headers.Authorization).toBe('Bearer new-token')
  })

  it('만료된 토큰인데 refresh마저 실패하면 Authorization 없이 그냥 요청을 보낸다', async () => {
    vi.mocked(getIdToken).mockReturnValue('expired-token')
    vi.mocked(isTokenExpired).mockReturnValue(true)
    vi.mocked(refreshTokens).mockRejectedValue(new Error('REFRESH_FAILED'))

    const config = await requestInterceptor(configOf('/bookings'))

    expect(config.headers.Authorization).toBeUndefined()
  })
})

describe('apiClient 응답 인터셉터 (401 재시도)', () => {
  const originalLocation = window.location

  beforeEach(() => {
    // 실제 네트워크 대신 adapter를 바꿔치기 — apiClient(original) 재시도 호출이 여기로 들어옴
    apiClient.defaults.adapter = vi.fn().mockResolvedValue({
      data: { success: true }, status: 200, statusText: 'OK', headers: {}, config: {},
    })
    // jsdom은 실제 페이지 이동을 구현 안 해서(href 대입해도 조용히 무시됨), 직접 교체해서
    // "로그인 페이지로 보냈는지"를 값 대입 여부로 확인
    Object.defineProperty(window, 'location', { value: { href: '' }, writable: true })
  })

  afterEach(() => {
    vi.resetAllMocks()
    Object.defineProperty(window, 'location', { value: originalLocation, writable: true })
  })

  it('401이면 refresh 후 원래 요청을 1회 재시도한다', async () => {
    vi.mocked(refreshTokens).mockResolvedValue('new-token')
    const config = configOf('/bookings')

    await responseErrorInterceptor(axiosErrorOf(401, config))

    expect(refreshTokens).toHaveBeenCalledTimes(1)
    expect(config.headers.Authorization).toBe('Bearer new-token')
    expect(apiClient.defaults.adapter).toHaveBeenCalledTimes(1)
  })

  it('이미 한 번 재시도한 요청(_retry=true)이면 또 재시도하지 않는다', async () => {
    const config = configOf('/bookings', { _retry: true } as Partial<InternalAxiosRequestConfig>)

    await expect(responseErrorInterceptor(axiosErrorOf(401, config))).rejects.toBeDefined()

    expect(refreshTokens).not.toHaveBeenCalled()
  })

  it('/auth/reissue 같은 공개 경로는 401이어도 재시도 로직을 안 탄다', async () => {
    const config = configOf('/auth/reissue')

    await expect(responseErrorInterceptor(axiosErrorOf(401, config))).rejects.toBeDefined()

    expect(refreshTokens).not.toHaveBeenCalled()
  })

  it('재시도용 refresh마저 실패하면 토큰을 지우고 로그인 페이지로 보낸다', async () => {
    vi.mocked(refreshTokens).mockRejectedValue(new Error('REFRESH_FAILED'))
    const config = configOf('/bookings')

    await expect(responseErrorInterceptor(axiosErrorOf(401, config))).rejects.toBeDefined()

    expect(clearTokens).toHaveBeenCalledTimes(1)
    expect(window.location.href).toContain('/login')
  })

  it('401이 아닌 에러는 재시도 없이 그대로 reject한다', async () => {
    const config = configOf('/bookings')

    await expect(responseErrorInterceptor(axiosErrorOf(500, config))).rejects.toBeDefined()

    expect(refreshTokens).not.toHaveBeenCalled()
  })
})
