import { describe, expect, it } from 'vitest'
import { addMinutesToTime, parseTimeMinutes, toHHMM } from './timeUtils.ts'

describe('parseTimeMinutes', () => {
  it('오전 시간을 분으로 변환한다', () => {
    expect(parseTimeMinutes('오전 9:00')).toBe(540)
  })

  it('오후 시간을 분으로 변환한다', () => {
    expect(parseTimeMinutes('오후 2:30')).toBe(870)
  })

  it('오전 12:00(자정)은 0분으로 변환한다', () => {
    expect(parseTimeMinutes('오전 12:00')).toBe(0)
  })

  it('오후 12:00(정오)은 720분으로 변환한다', () => {
    expect(parseTimeMinutes('오후 12:00')).toBe(720)
  })

  it('오전/오후 없는 "HH:mm" 형식도 그대로 분으로 변환한다', () => {
    expect(parseTimeMinutes('14:30')).toBe(870)
  })
})

describe('toHHMM', () => {
  it('오후 시간을 "HH:mm"으로 변환한다', () => {
    expect(toHHMM('오후 2:30')).toBe('14:30')
  })

  it('오전 시간을 "HH:mm"으로 변환한다', () => {
    expect(toHHMM('오전 9:05')).toBe('09:05')
  })

  it('이미 "HH:mm" 형식이면 그대로 반환한다', () => {
    expect(toHHMM('09:00')).toBe('09:00')
  })
})

describe('addMinutesToTime', () => {
  it('자정을 안 넘는 일반적인 경우', () => {
    expect(addMinutesToTime('09:00', 90)).toBe('10:30')
  })

  it('자정을 넘어가면 다음날로 감싼다', () => {
    expect(addMinutesToTime('23:50', 30)).toBe('00:20')
  })

  it('음수를 더해 자정 이전으로 넘어가면 전날로 감싼다', () => {
    expect(addMinutesToTime('00:10', -30)).toBe('23:40')
  })

  it('정확히 24시간(1440분)을 더하면 원래 시간으로 돌아온다', () => {
    expect(addMinutesToTime('09:00', 1440)).toBe('09:00')
  })
})
