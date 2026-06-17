import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import apiClient from '../../api/client.ts'
import { useTypewriter } from '../../hooks/useTypewriter.ts'
import { useAuthStore } from '../../store/authStore.ts'
import styles from './SignupSocialPage.module.css' // CSS 파일명은 유지
import VelaConstellation from './VelaConstellation.tsx'

interface SocialSignupState {
  email: string
  name: string
  sub: string
  picture?: string
  isInvited?: boolean
}

const STEPS_OWNER = [
  { key: 'name', question: '이름을 입력해주세요...', placeholder: '이름' },
  { key: 'phone', question: '연락처를 알려주세요...', placeholder: '010-0000-0000' },
  { key: 'shopName', question: '매장 이름은 무엇인가요?', placeholder: '예: 벨라네일 강남점' },
] as const

const STEPS_INVITED = [
  { key: 'name', question: '이름을 입력해주세요...', placeholder: '이름' },
  { key: 'phone', question: '연락처를 알려주세요...', placeholder: '010-0000-0000' },
] as const

// 전화번호 자동 하이픈 (휴대폰 / 서울02 / 지역번호 대응)
function formatPhone(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11) // 숫자만, 최대 11자리

  // 서울 지역번호 02
  if (digits.startsWith('02')) {
    if (digits.length < 3) return digits
    if (digits.length < 6) return `${digits.slice(0, 2)}-${digits.slice(2)}`
    if (digits.length < 10)
      return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`
  }

  // 그 외 (010 휴대폰, 031·051 등 3자리 국번)
  if (digits.length < 4) return digits
  if (digits.length < 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`
  if (digits.length < 11)
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
}

export default function SignupProfilePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as SocialSignupState | null
  const isInvited = !!state?.isInvited
  const STEPS = isInvited ? STEPS_INVITED : STEPS_OWNER

  const [step, setStep] = useState(0)
  const [form, setForm] = useState({
    name: '',
    phone: '',
    shopName: '',
  })

  const [current, setCurrent] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false) // 가입 후 별자리 선 연결
  const { setAuth } = useAuthStore()

  useEffect(() => {
    if (step === 0 && state?.name) {
      setCurrent('')
      // 질문 타이핑이 끝난 뒤 이름 채우기 시작
      const questionLen = STEPS[0].question.length
      const startDelay = questionLen * 90 + 300

      const startTimer = setTimeout(() => {
        let i = 0
        const timer = setInterval(() => {
          i++
          setCurrent(state.name.slice(0, i))
          if (i >= state.name.length) clearInterval(timer)
        }, 100)
      }, startDelay)

      return () => clearTimeout(startTimer)
    }
  }, [step, state?.name])

  const isDone = step >= STEPS.length

  const progress = (() => {
    const base = step / STEPS.length // 완료한 단계
    // 현재 입력 중인 글자도 살짝 반영 (한 단계 분량의 절반까지)
    const typing = isDone
      ? 0
      : Math.min(current.trim().length / 4, 1) * (1 / STEPS.length) * 0.5
    return Math.min(base + typing, 1)
  })()

  const questionText = isDone
    ? `회원가입이 완료되었습니다!\n${form.name}님, Vela에 오신 것을 환영합니다 ✦`
    : STEPS[step].question
  const typed = useTypewriter(questionText, 90)

  if (!state?.email) {
    return (
      <div className={styles.container}>
        <div className={styles.console}>
          <p className={styles.question}>잘못된 접근입니다.</p>
          <button
            className={styles.next}
            onClick={() => navigate('/login', { replace: true })}
          >
            로그인으로 돌아가기 →
          </button>
        </div>
      </div>
    )
  }

  const handleNext = () => {
    if (isDone) return
    if (!current.trim()) {
      setError('입력해주세요.')
      return
    }
    setError('')
    setForm({ ...form, [STEPS[step].key]: current.trim() })
    setCurrent('')
    setStep(step + 1)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleNext()
  }

  const handleSubmit = async () => {
    try {
      setLoading(true)
      setError('')
      setConnected(true)

      const body: Record<string, string> = { name: form.name, phone: form.phone }
      if (!isInvited) body.shop_name = form.shopName

      const result = await apiClient.post('/auth/signup', body)

      const { user } = result.data.data // SignupResponse

      // 가입 완료 → 바로 로그인 상태로
      setAuth({
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        shops: user.shops ?? {},
      })

      const activeShop = (Object.values(user.shops ?? {}) as { status: string; role: string }[]).find(
        (s) => s.status === 'active',
      )

      // 별자리 애니메이션 잠깐 보여준 뒤 대시보드로
      setTimeout(() => {
        if (isInvited) navigate('/pending', { replace: true })
        else if (activeShop?.role === 'OWNER') navigate('/owner/dashboard', { replace: true })
        else navigate('/shop/dashboard', { replace: true })
      }, 1600)
    } catch (err) {
      const apiErr = err as { message?: string }
      setError(apiErr.message ?? '가입 처리 중 오류가 발생했습니다.')
      setConnected(false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.container}>
      {/* 배경 별자리 */}
      <div className={styles.bg}>
        <VelaConstellation progress={progress} connected={connected} />
      </div>

      {/* 텍스트 콘솔 */}
      <div className={styles.console}>
        <p className={styles.welcome}>→ welcome to VELA</p>

        {/* 이미 입력한 단계들 — 로그로 쌓임 */}
        {STEPS.slice(0, step).map((s) => (
          <p key={s.key} className={styles.answered}>
            ✦ {form[s.key as keyof typeof form]}
          </p>
        ))}

        {/* 현재 질문 (타이핑) */}
        <p className={styles.question}>
          {typed}
          <span className={styles.cursor} />
        </p>

        {/* 입력 or 완료 버튼 */}
        {!isDone ? (
          <>
            <div className={styles.inputRow}>
              <span className={styles.inputMarker}>✦</span>
              <input
                className={styles.input}
                value={current}
                placeholder={STEPS[step].placeholder}
                onChange={(e) => {
                  const raw = e.target.value
                  setCurrent(
                    STEPS[step].key === 'phone' ? formatPhone(raw) : raw
                  )
                }}
                onKeyDown={handleKeyDown}
                autoFocus
              />
            </div>
            {error && <p className={styles.error}>{error}</p>}
            <button className={styles.next} onClick={handleNext}>
              Enter ↵
            </button>
          </>
        ) : (
          <>
            {error && <p className={styles.error}>{error}</p>}
            <button
              className={styles.next}
              onClick={handleSubmit}
              disabled={loading}
            >
              {loading ? '별자리를 잇는 중...' : 'Enter ↵ '}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
