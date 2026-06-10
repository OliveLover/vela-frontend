import {
  AuthenticationDetails,
  CognitoUser,
  CognitoUserAttribute,
} from 'amazon-cognito-identity-js'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import apiClient from '../../api/client.ts'
import { useTypewriter } from '../../hooks/useTypewriter.ts'
import { setTokens } from '../../lib/auth.ts'
import userPool from '../../lib/cognito.ts'
import { useAuthStore } from '../../store/authStore.ts'
import styles from './SignupPage.module.css'
import VelaConstellation from './VelaConstellation.tsx'

type StepKey = 'email' | 'password' | 'code' | 'name' | 'phone' | 'shop'

const STEPS: Array<{
  key: StepKey
  question: string
  placeholder: string
  inputType: string
}> = [
  {
    key: 'email',
    question: '어떤 이메일을 사용하시나요?',
    placeholder: 'example@email.com',
    inputType: 'email',
  },
  {
    key: 'password',
    question: '비밀번호를 설정해주세요.',
    placeholder: '8자 이상, 대문자·소문자·숫자 포함',
    inputType: 'password',
  },
  {
    key: 'code',
    question: '이메일로 인증 코드를 발송했습니다.\n코드를 입력해주세요.',
    placeholder: '인증 코드 6자리',
    inputType: 'text',
  },
  {
    key: 'name',
    question: '이름을 입력해주세요...',
    placeholder: '이름',
    inputType: 'text',
  },
  {
    key: 'phone',
    question: '연락처를 알려주세요...',
    placeholder: '010-0000-0000',
    inputType: 'tel',
  },
  {
    key: 'shop',
    question: '매장 이름은 무엇인가요?',
    placeholder: '예: 벨라네일 강남점',
    inputType: 'text',
  },
]

function formatPhone(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  if (digits.startsWith('02')) {
    if (digits.length < 3) return digits
    if (digits.length < 6) return `${digits.slice(0, 2)}-${digits.slice(2)}`
    if (digits.length < 10)
      return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`
  }
  if (digits.length < 4) return digits
  if (digits.length < 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`
  if (digits.length < 11)
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
}

function validatePassword(pw: string): string {
  if (pw.length < 8) return '비밀번호는 8자 이상이어야 합니다.'
  if (!/[A-Z]/.test(pw)) return '대문자를 포함해주세요.'
  if (!/[a-z]/.test(pw)) return '소문자를 포함해주세요.'
  if (!/[0-9]/.test(pw)) return '숫자를 포함해주세요.'
  return ''
}

export default function SignupPage() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()

  const [step, setStep] = useState(0)
  const [values, setValues] = useState<Record<StepKey, string>>({
    email: '',
    password: '',
    code: '',
    name: '',
    phone: '',
    shop: '',
  })
  const [current, setCurrent] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const [resendLoading, setResendLoading] = useState(false)
  const [resendMsg, setResendMsg] = useState('')

  const confirmRef = useRef<HTMLInputElement>(null)

  const isDone = step >= STEPS.length
  const currentStep = STEPS[Math.min(step, STEPS.length - 1)]

  const progress = (() => {
    const base = step / STEPS.length
    const typing = isDone
      ? 0
      : Math.min(current.trim().length / 4, 1) * (1 / STEPS.length) * 0.5
    return Math.min(base + typing, 1)
  })()

  const questionText = isDone
    ? `회원가입이 완료되었습니다!\n${values.name}님, Vela에 오신 것을 환영합니다 ✦`
    : currentStep.question
  const typed = useTypewriter(questionText, 90)

  const handleNext = async () => {
    if (isDone) return
    const key = currentStep.key

    if (key !== 'password' && !current.trim()) {
      setError('입력해주세요.')
      return
    }
    setError('')
    setResendMsg('')

    if (key === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(current)) {
        setError('올바른 이메일을 입력해주세요.')
        return
      }
      setValues((v) => ({ ...v, email: current.trim() }))
      setCurrent('')
      setStep(1)

    } else if (key === 'password') {
      if (!current) { setError('비밀번호를 입력해주세요.'); return }
      const pwErr = validatePassword(current)
      if (pwErr) { setError(pwErr); return }
      if (current !== confirmPassword) {
        setError('비밀번호가 일치하지 않습니다.')
        return
      }
      // 비밀번호 설정 완료 → signUp → 인증 코드 발송
      setLoading(true)
      try {
        await new Promise<void>((resolve, reject) => {
          const attrs = [
            new CognitoUserAttribute({ Name: 'email', Value: values.email }),
          ]
          userPool.signUp(values.email, current, attrs, [], (err) => {
            if (err) reject(err)
            else resolve()
          })
        })
        setValues((v) => ({ ...v, password: current }))
        setCurrent('')
        setConfirmPassword('')
        setStep(2)
      } catch (err: unknown) {
        const cognitoErr = err as { code?: string; message?: string }
        if (cognitoErr.code === 'UsernameExistsException') {
          setError('이미 가입된 이메일입니다. 로그인 페이지를 이용해주세요.')
        } else {
          setError(cognitoErr.message ?? '회원가입에 실패했습니다.')
        }
      } finally {
        setLoading(false)
      }

    } else if (key === 'code') {
      setLoading(true)
      try {
        await new Promise<void>((resolve, reject) => {
          const cognitoUser = new CognitoUser({
            Username: values.email,
            Pool: userPool,
          })
          cognitoUser.confirmRegistration(current, true, (err) => {
            if (err) reject(err)
            else resolve()
          })
        })
        setValues((v) => ({ ...v, code: current }))
        setCurrent('')
        setStep(3)
      } catch (err: unknown) {
        const cognitoErr = err as { code?: string; message?: string }
        if (cognitoErr.code === 'CodeMismatchException') {
          setError('인증 코드가 올바르지 않습니다.')
        } else if (cognitoErr.code === 'ExpiredCodeException') {
          setError('인증 코드가 만료되었습니다. 코드를 다시 받아주세요.')
        } else {
          setError(cognitoErr.message ?? '인증에 실패했습니다.')
        }
      } finally {
        setLoading(false)
      }

    } else {
      // name, phone, shop
      setValues((v) => ({ ...v, [key]: current.trim() }))
      setCurrent('')
      setStep((s) => s + 1)
    }
  }

  const handleSubmit = async () => {
    try {
      setLoading(true)
      setError('')
      setConnected(true)

      // 실제 비밀번호로 바로 로그인
      const { idToken, refreshToken } = await new Promise<{
        idToken: string
        refreshToken: string
      }>((resolve, reject) => {
        const cognitoUser = new CognitoUser({
          Username: values.email,
          Pool: userPool,
        })
        const authDetails = new AuthenticationDetails({
          Username: values.email,
          Password: values.password,
        })
        cognitoUser.authenticateUser(authDetails, {
          onSuccess: (result) => {
            resolve({
              idToken: result.getIdToken().getJwtToken(),
              refreshToken: result.getRefreshToken().getToken(),
            })
          },
          onFailure: reject,
        })
      })

      setTokens(idToken)

      // 백엔드 DB에 유저 생성
      await apiClient.post('/auth/register', { refresh_token: refreshToken })

      // 프로필 완료 + 매장 생성
      const result = await apiClient.post('/auth/signup', {
        name: values.name,
        phone: values.phone,
        shop_name: values.shop,
      })

      const { user, shop } = result.data.data

      setAuth({
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        shopId: shop.id,
      })

      setTimeout(() => {
        if (user.role === 'OWNER')
          navigate('/owner/dashboard', { replace: true })
        else navigate('/shop/dashboard', { replace: true })
      }, 1600)
    } catch (err: unknown) {
      const anyErr = err as { message?: string }
      setError(anyErr.message ?? '가입 처리 중 오류가 발생했습니다.')
      setConnected(false)
    } finally {
      setLoading(false)
    }
  }

  const handleResendCode = async () => {
    setResendMsg('')
    setResendLoading(true)
    try {
      await new Promise<void>((resolve, reject) => {
        const cognitoUser = new CognitoUser({
          Username: values.email,
          Pool: userPool,
        })
        cognitoUser.resendConfirmationCode((err) => {
          if (err) reject(err)
          else resolve()
        })
      })
      setResendMsg('인증 코드를 다시 발송했습니다.')
    } catch (err: unknown) {
      const cognitoErr = err as { message?: string }
      setResendMsg(cognitoErr.message ?? '재발송에 실패했습니다.')
    } finally {
      setResendLoading(false)
    }
  }

  const handleBack = () => {
    setError('')
    setResendMsg('')
    if (step === 0) {
      navigate('/login')
      return
    }
    if (isDone) {
      setCurrent(values.shop)
      setStep(STEPS.length - 1)
      return
    }
    const prevKey = STEPS[step - 1].key
    if (prevKey === 'password') {
      setCurrent('')
      setConfirmPassword('')
    } else {
      setCurrent(values[prevKey])
    }
    setStep((s) => s - 1)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (currentStep.key === 'password') {
        confirmRef.current?.focus()
      } else {
        handleNext()
      }
    }
  }

  const handleConfirmKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleNext()
  }

  return (
    <div className={styles.container}>
      <div className={styles.bg}>
        <VelaConstellation progress={progress} connected={connected} />
      </div>

      <div className={styles.console}>
        <button className={styles.backBtn} onClick={handleBack}>
          ← 이전
        </button>

        <p className={styles.welcome}>→ welcome to VELA</p>

        {/* 완료된 단계들 */}
        {STEPS.slice(0, step).map((s) => (
          <p key={s.key} className={styles.answered}>
            ✦{' '}
            {s.key === 'password'
              ? '••••••••'
              : s.key === 'code'
                ? '인증 완료'
                : values[s.key]}
          </p>
        ))}

        {/* 현재 질문 */}
        <p className={styles.question}>
          {typed}
          <span className={styles.cursor} />
        </p>

        {/* 입력 or 완료 버튼 */}
        {!isDone ? (
          <>
            {currentStep.key === 'password' ? (
              <>
                <div className={styles.inputRow}>
                  <span className={styles.inputMarker}>✦</span>
                  <input
                    className={styles.input}
                    type="password"
                    placeholder={currentStep.placeholder}
                    value={current}
                    onChange={(e) => setCurrent(e.target.value)}
                    onKeyDown={handleKeyDown}
                    autoFocus
                  />
                </div>
                <div className={styles.inputRow}>
                  <span className={styles.inputMarker}>✦</span>
                  <input
                    ref={confirmRef}
                    className={styles.input}
                    type="password"
                    placeholder="비밀번호 확인"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onKeyDown={handleConfirmKeyDown}
                  />
                </div>
              </>
            ) : (
              <div className={styles.inputRow}>
                <span className={styles.inputMarker}>✦</span>
                <input
                  className={styles.input}
                  type={currentStep.inputType}
                  placeholder={currentStep.placeholder}
                  value={current}
                  onChange={(e) => {
                    const raw = e.target.value
                    setCurrent(
                      currentStep.key === 'phone' ? formatPhone(raw) : raw
                    )
                  }}
                  onKeyDown={handleKeyDown}
                  autoFocus
                />
              </div>
            )}
            {error && <p className={styles.error}>{error}</p>}
            <button
              className={styles.next}
              onClick={handleNext}
              disabled={loading}
            >
              {loading
                ? currentStep.key === 'password'
                  ? '코드 발송 중...'
                  : '처리 중...'
                : 'Enter ↵'}
            </button>
            {currentStep.key === 'code' && (
              <>
                <button
                  className={styles.resendBtn}
                  onClick={handleResendCode}
                  disabled={resendLoading}
                >
                  {resendLoading ? '발송 중...' : '코드 다시 받기'}
                </button>
                {resendMsg && <p className={styles.resendMsg}>{resendMsg}</p>}
              </>
            )}
          </>
        ) : (
          <>
            {error && <p className={styles.error}>{error}</p>}
            <button
              className={styles.next}
              onClick={handleSubmit}
              disabled={loading}
            >
              {loading ? '별자리를 잇는 중...' : 'Enter ↵'}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
