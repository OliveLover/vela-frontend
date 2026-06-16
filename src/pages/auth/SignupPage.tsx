import {
  AuthenticationDetails,
  CognitoUser,
  CognitoUserAttribute,
} from 'amazon-cognito-identity-js'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import apiClient, { type ApiError } from '../../api/client.ts'
import { setTokens } from '../../lib/auth.ts'
import userPool from '../../lib/cognito.ts'
import { useAuthStore } from '../../store/authStore.ts'
import type { Role } from '../../types/auth.ts'
import styles from './SignupPage.module.css'
import VelaConstellation from './VelaConstellation.tsx'

type Phase = 'email' | 'code' | 'password'

import type { ShopMembership } from '../../types/auth.ts'

interface UserResponse {
  id: string
  email: string
  name: string
  role: string
  is_new: boolean
  needs_onboarding: boolean
  shops: Record<string, ShopMembership>
}

function validatePassword(pw: string): string {
  if (pw.length < 8) return '비밀번호는 8자 이상이어야 합니다.'
  if (!/[A-Z]/.test(pw)) return '대문자를 포함해주세요.'
  if (!/[a-z]/.test(pw)) return '소문자를 포함해주세요.'
  if (!/[0-9]/.test(pw)) return '숫자를 포함해주세요.'
  return ''
}

function genTempPassword(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let rand = ''
  for (let i = 0; i < 8; i++)
    rand += chars[Math.floor(Math.random() * chars.length)]
  return `Vt${rand}Aa1!`
}

export default function SignupPage() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()

  const [phase, setPhase] = useState<Phase>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [resendLoading, setResendLoading] = useState(false)
  const [resendMsg, setResendMsg] = useState('')
  const [showLoginPrompt, setShowLoginPrompt] = useState(false)
  const [emailStatus, setEmailStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken-confirmed' | 'taken-unconfirmed'
  >('idle')

  const tempPasswordRef = useRef('')

  const routeAfterRegister = async (idToken: string, refreshToken: string) => {
    setTokens(idToken)
    const result = await apiClient.post('/auth/register', {
      refresh_token: refreshToken,
    })
    const user = result.data.data as UserResponse

    if (user.is_new || user.needs_onboarding) {
      navigate('/signup/profile', {
        replace: true,
        state: { email: user.email, name: user.name ?? '' },
      })
      return
    }

    const shops = user.shops ?? {}
    setAuth({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as Role,
      shops,
    })
    const activeShop = Object.values(shops).find((s) => s.status === 'active')
    navigate(
      activeShop?.role === 'OWNER' ? '/owner/dashboard' : '/shop/dashboard',
      { replace: true },
    )
  }

  const doSignUp = (tempPw: string) =>
    new Promise<void>((resolve, reject) => {
      const attrs = [new CognitoUserAttribute({ Name: 'email', Value: email })]
      userPool.signUp(email, tempPw, attrs, [], (err) =>
        err ? reject(err) : resolve(),
      )
    })

  const handleCheckEmail = async () => {
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('올바른 이메일 형식을 입력해주세요.')
      return
    }
    setError('')
    setEmailStatus('checking')
    try {
      const result = await apiClient.get<{
        data: { exists: boolean; confirmed: boolean }
      }>(`/auth/signup/check-email?email=${encodeURIComponent(email)}`)
      const { exists, confirmed } = result.data.data
      if (!exists) {
        setEmailStatus('available')
        setShowLoginPrompt(false)
      } else if (confirmed) {
        setEmailStatus('taken-confirmed')
        setShowLoginPrompt(true)
      } else {
        setEmailStatus('taken-unconfirmed')
        setShowLoginPrompt(false)
      }
    } catch {
      setEmailStatus('idle')
      setError('이메일 확인 중 오류가 발생했습니다.')
    }
  }

  const handleSendCode = async () => {
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('올바른 이메일을 입력해주세요.')
      return
    }
    setError('')
    setShowLoginPrompt(false)
    const tempPw = genTempPassword()
    tempPasswordRef.current = tempPw
    setLoading(true)
    try {
      await doSignUp(tempPw)
      setPhase('code')
    } catch (err: unknown) {
      const cognitoErr = err as { code?: string; message?: string }
      if (cognitoErr.code === 'UsernameExistsException') {
        // 이미 존재 → 미완성 계정 삭제 후 재가입 시도
        try {
          await apiClient.delete('/auth/signup/pending', { data: { email } })
          await doSignUp(tempPw)
          setPhase('code')
        } catch (deleteErr: unknown) {
          const apiErr = deleteErr as ApiError
          if (apiErr.code === 'ALREADY_CONFIRMED') {
            setError('이미 가입된 이메일입니다.')
            setShowLoginPrompt(true)
          } else {
            setError('가입 처리 중 오류가 발생했습니다.')
          }
        }
      } else {
        setError(cognitoErr.message ?? '가입 처리 중 오류가 발생했습니다.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyCode = async () => {
    if (!code.trim()) {
      setError('인증 코드를 입력해주세요.')
      return
    }
    setError('')
    setLoading(true)
    try {
      await new Promise<void>((resolve, reject) => {
        const cognitoUser = new CognitoUser({ Username: email, Pool: userPool })
        cognitoUser.confirmRegistration(code, true, (err) =>
          err ? reject(err) : resolve(),
        )
      })
      setPhase('password')
    } catch (err: unknown) {
      const cognitoErr = err as { code?: string; message?: string }
      if (cognitoErr.code === 'CodeMismatchException') {
        setError('인증 코드가 올바르지 않습니다.')
      } else if (cognitoErr.code === 'ExpiredCodeException') {
        setError('인증 코드가 만료되었습니다. 코드를 다시 받아주세요.')
      } else {
        setError(cognitoErr.message ?? '인증 처리 중 오류가 발생했습니다.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleSetPassword = async () => {
    const pwErr = validatePassword(password)
    if (pwErr) {
      setError(pwErr)
      return
    }
    if (password !== confirmPassword) {
      setError('비밀번호가 일치하지 않습니다.')
      return
    }
    setError('')
    setLoading(true)
    try {
      const { idToken, refreshToken } = await new Promise<{
        idToken: string
        refreshToken: string
      }>((resolve, reject) => {
        const cognitoUser = new CognitoUser({ Username: email, Pool: userPool })
        const authDetails = new AuthenticationDetails({
          Username: email,
          Password: tempPasswordRef.current,
        })
        cognitoUser.authenticateUser(authDetails, {
          onSuccess: (result) => {
            cognitoUser.changePassword(
              tempPasswordRef.current,
              password,
              (err) => {
                if (err) { reject(err); return }
                resolve({
                  idToken: result.getIdToken().getJwtToken(),
                  refreshToken: result.getRefreshToken().getToken(),
                })
              },
            )
          },
          onFailure: reject,
        })
      })
      await routeAfterRegister(idToken, refreshToken)
    } catch (err: unknown) {
      const anyErr = err as { message?: string }
      setError(anyErr.message ?? '비밀번호 설정 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  const handleResendCode = async () => {
    setResendMsg('')
    setResendLoading(true)
    try {
      await new Promise<void>((resolve, reject) => {
        const cognitoUser = new CognitoUser({ Username: email, Pool: userPool })
        cognitoUser.resendConfirmationCode((err) =>
          err ? reject(err) : resolve(),
        )
      })
      setResendMsg('인증 코드를 다시 발송했습니다.')
    } catch (err: unknown) {
      const cognitoErr = err as { message?: string }
      setResendMsg(cognitoErr.message ?? '재발송에 실패했습니다.')
    } finally {
      setResendLoading(false)
    }
  }

  const progress =
    phase === 'email' ? 0.1 : phase === 'code' ? 0.35 : 0.6

  return (
    <div className={styles.container}>
      <div className={styles.bg}>
        <VelaConstellation progress={progress} connected={false} />
      </div>

      <div className={styles.console}>
        <p className={styles.welcome}>→ welcome to VELA</p>

        {/* ── 이메일 단계 ── */}
        {phase === 'email' && (
          <>
            <p className={styles.question}>이메일로 가입하기</p>

            <div className={styles.field}>
              <span className={styles.label}>이메일</span>
              <div className={styles.inputRow}>
                <span className={styles.inputMarker}>✦</span>
                <input
                  className={styles.input}
                  type="email"
                  placeholder="example@email.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setEmailStatus('idle')
                    setShowLoginPrompt(false)
                    setError('')
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && handleCheckEmail()}
                  autoFocus
                />
                <button
                  className={styles.checkBtn}
                  type="button"
                  onClick={handleCheckEmail}
                  disabled={emailStatus === 'checking'}
                >
                  {emailStatus === 'checking' ? '확인 중' : '가입 확인'}
                </button>
              </div>
              {emailStatus === 'available' && (
                <p className={styles.matchOk}>✓ 사용 가능한 이메일입니다.</p>
              )}
              {emailStatus === 'taken-confirmed' && (
                <p className={styles.matchErr}>✗ 이미 가입된 이메일입니다.</p>
              )}
              {emailStatus === 'taken-unconfirmed' && (
                <p className={styles.resendMsg}>
                  이미 가입 시도한 이메일입니다. 계속 진행할 수 있습니다.
                </p>
              )}
            </div>

            {error && <p className={styles.error}>{error}</p>}

            {showLoginPrompt ? (
              <button
                className={styles.next}
                onClick={() => navigate('/login')}
              >
                로그인하러 가기 →
              </button>
            ) : (
              <button
                className={styles.next}
                style={{ alignSelf: 'stretch', marginTop: 4 }}
                onClick={handleSendCode}
                disabled={
                  loading ||
                  (emailStatus !== 'available' &&
                    emailStatus !== 'taken-unconfirmed')
                }
              >
                {loading ? '코드 발송 중...' : '인증 코드 발송'}
              </button>
            )}
          </>
        )}

        {/* ── 인증 코드 단계 ── */}
        {phase === 'code' && (
          <>
            <p className={styles.answered}>✦ {email}</p>
            <p className={styles.question}>
              {'인증 코드를 발송했습니다.\n코드를 입력해주세요.'}
            </p>

            <div className={styles.inputRow}>
              <span className={styles.inputMarker}>✦</span>
              <input
                className={styles.input}
                type="text"
                placeholder="인증 코드 6자리"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleVerifyCode()}
                autoFocus
              />
            </div>

            {error && <p className={styles.error}>{error}</p>}

            <button
              className={styles.resendBtn}
              onClick={handleResendCode}
              disabled={resendLoading}
            >
              {resendLoading ? '발송 중...' : '코드 다시 받기'}
            </button>
            {resendMsg && <p className={styles.resendMsg}>{resendMsg}</p>}

            <button
              className={styles.next}
              onClick={handleVerifyCode}
              disabled={loading}
            >
              {loading ? '처리 중...' : 'Enter ↵'}
            </button>
          </>
        )}

        {/* ── 비밀번호 설정 단계 ── */}
        {phase === 'password' && (
          <>
            <p className={styles.answered}>✦ {email}</p>
            <p className={styles.answered}>✦ 인증 완료</p>
            <p className={styles.question}>비밀번호를 설정해주세요.</p>

            <div className={styles.field}>
              <span className={styles.label}>비밀번호</span>
              <div className={styles.inputRow}>
                <span className={styles.inputMarker}>✦</span>
                <input
                  className={styles.input}
                  type="password"
                  placeholder="8자 이상, 대문자·소문자·숫자 포함"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoFocus
                />
              </div>
            </div>

            <div className={styles.field}>
              <span className={styles.label}>비밀번호 확인</span>
              <div className={styles.inputRow}>
                <span className={styles.inputMarker}>✦</span>
                <input
                  className={styles.input}
                  type="password"
                  placeholder="비밀번호 재입력"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSetPassword()}
                />
              </div>
              {confirmPassword.length > 0 &&
                (password === confirmPassword ? (
                  <p className={styles.matchOk}>✓ 비밀번호가 일치합니다.</p>
                ) : (
                  <p className={styles.matchErr}>
                    ✗ 비밀번호가 일치하지 않습니다.
                  </p>
                ))}
            </div>

            {error && <p className={styles.error}>{error}</p>}

            <button
              className={styles.next}
              style={{ alignSelf: 'stretch', marginTop: 4 }}
              onClick={handleSetPassword}
              disabled={
                loading ||
                (confirmPassword.length > 0 && password !== confirmPassword)
              }
            >
              {loading ? '처리 중...' : 'Enter ↵'}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
