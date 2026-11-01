import { describe, expect, it } from 'vitest'
import { isTokenExpired } from './auth.ts'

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
