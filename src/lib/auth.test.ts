import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getIdToken, getRefreshToken, isTokenExpired, refreshTokens } from './auth.ts'

// decodeJwt가 보는 건 payload 세그먼트뿐이라, header/signature는 아무 문자열이나 넣어도 됨
function fakeToken(payload: Record<string, unknown>): string {
  const payloadSegment = btoa(JSON.stringify(payload))
  return `header.${payloadSegment}.signature`
}

describe('isTokenExpired', () => {
  it('exp가 미래면 false', () => {
    const token = fakeToken({ exp: Math.floor(Date.now() / 1000) + 3600 })
    expect(isTokenExpired(token)).toBe(false)
  })

  it('exp가 과거면 true', () => {
    const token = fakeToken({ exp: Math.floor(Date.now() / 1000) - 3600 })
    expect(isTokenExpired(token)).toBe(true)
  })

  it('exp가 skewSeconds(기본 30초) 이내로 남아있어도 만료로 취급한다', () => {
    const token = fakeToken({ exp: Math.floor(Date.now() / 1000) + 10 })
    expect(isTokenExpired(token)).toBe(true)
  })

  it('exp 클레임이 없으면 true', () => {
    const token = fakeToken({})
    expect(isTokenExpired(token)).toBe(true)
  })

  it('형식이 깨진 토큰이면 true (파싱 실패)', () => {
    expect(isTokenExpired('not-a-valid-jwt')).toBe(true)
  })

  it('skewSeconds를 직접 넘기면 그 값 기준으로 판단한다', () => {
    const token = fakeToken({ exp: Math.floor(Date.now() / 1000) + 5 })
    expect(isTokenExpired(token, 0)).toBe(false)
    expect(isTokenExpired(token, 10)).toBe(true)
  })
})

describe('refreshTokens', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('vela_refresh_token', 'old-refresh-token')
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function mockFetchOnce(ok: boolean, data?: { access_token: string; refresh_token: string }) {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok,
      json: async () => ({ success: ok, data }),
    } as Response)
  }

  it('정상 응답이면 토큰을 저장하고 새 access_token을 반환한다', async () => {
    mockFetchOnce(true, { access_token: 'new-access-token', refresh_token: 'new-refresh-token' })

    const result = await refreshTokens()

    expect(result).toBe('new-access-token')
    expect(getIdToken()).toBe('new-access-token')
    expect(getRefreshToken()).toBe('new-refresh-token')
  })

  it('응답이 실패(!res.ok)면 토큰을 지우고 에러를 던진다', async () => {
    mockFetchOnce(false)

    await expect(refreshTokens()).rejects.toThrow('REFRESH_FAILED')
    expect(getIdToken()).toBeNull()
    expect(getRefreshToken()).toBeNull()
  })

  it('저장된 refresh_token이 없으면 fetch 자체를 안 하고 바로 에러를 던진다', async () => {
    localStorage.clear()

    await expect(refreshTokens()).rejects.toThrow('NO_REFRESH_TOKEN')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('동시에 여러 번 호출해도 실제 fetch는 1번만 나간다', async () => {
    mockFetchOnce(true, { access_token: 'new-access-token', refresh_token: 'new-refresh-token' })

    const [a, b, c] = await Promise.all([refreshTokens(), refreshTokens(), refreshTokens()])

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(a).toBe('new-access-token')
    expect(b).toBe('new-access-token')
    expect(c).toBe('new-access-token')
  })

  it('이전 호출이 끝난 뒤 새로 호출하면 fetch가 다시 나간다 (공유 Promise가 매번 리셋됨)', async () => {
    mockFetchOnce(true, { access_token: 'first-token', refresh_token: 'r1' })
    await refreshTokens()

    mockFetchOnce(true, { access_token: 'second-token', refresh_token: 'r2' })
    const result = await refreshTokens()

    expect(fetch).toHaveBeenCalledTimes(2)
    expect(result).toBe('second-token')
  })
})
