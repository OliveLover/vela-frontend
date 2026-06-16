import { AuthenticationDetails, CognitoUser } from 'amazon-cognito-identity-js'
import { useState } from 'react'
import Spinner from '../../components/ui/loader/Spinner.tsx'
import { FcGoogle } from 'react-icons/fc'
import { useNavigate } from 'react-router-dom'
import apiClient from '../../api/client.ts'
import waveBg from '../../assets/login_bg_wave_gradation.png'
import winterBg from '../../assets/login_bg_winter.jpg'
import { setTokens } from '../../lib/auth.ts'
import userPool, { signInWithProvider } from '../../lib/cognito.ts'
import { useAuthStore } from '../../store/authStore.ts'
import type { Role } from '../../types/auth.ts'
import styles from './LoginPage.module.css'

import type { ShopMembership } from '../../types/auth.ts'

interface UserResponse {
  id: string
  email: string
  name: string
  role: string
  needs_onboarding: boolean
  shops: Record<string, ShopMembership>
}

type Step = 'login' | 'forgot-email' | 'forgot-code'

function LoginPage() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // 비밀번호 재설정
  const [step, setStep] = useState<Step>('login')
  const [forgotEmail, setForgotEmail] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const goBack = () => {
    setStep('login')
    setError('')
    setForgotEmail('')
    setResetCode('')
    setNewPassword('')
    setConfirmPassword('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleLogin()
  }

  const handleLogin = async () => {
    if (!email || !password) {
      setError('이메일과 비밀번호를 입력해주세요.')
      return
    }
    try {
      setLoading(true)
      setError('')

      const { idToken, refreshToken } = await new Promise<{
        idToken: string
        refreshToken: string
      }>((resolve, reject) => {
        const cognitoUser = new CognitoUser({ Username: email, Pool: userPool })
        const authDetails = new AuthenticationDetails({
          Username: email,
          Password: password,
        })
        cognitoUser.authenticateUser(authDetails, {
          onSuccess: (result) =>
            resolve({
              idToken: result.getIdToken().getJwtToken(),
              refreshToken: result.getRefreshToken().getToken(),
            }),
          onFailure: reject,
          newPasswordRequired: () => reject(new Error('NEW_PASSWORD_REQUIRED')),
        })
      })

      setTokens(idToken)
      const result = await apiClient.post('/auth/register', {
        refresh_token: refreshToken,
      })
      const user = result.data.data as UserResponse

      if (user.needs_onboarding) {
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
      if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') navigate('/admin/dashboard')
      else if (activeShop?.role === 'OWNER') navigate('/owner/dashboard')
      else navigate('/shop/dashboard')
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'NEW_PASSWORD_REQUIRED') {
        setError('임시 비밀번호입니다. 관리자에게 문의해주세요.')
      } else {
        const anyErr = err as { message?: string }
        setError(anyErr.message ?? '로그인에 실패했습니다.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleSendCode = async () => {
    if (!forgotEmail) {
      setError('이메일을 입력해주세요.')
      return
    }
    setLoading(true)
    setError('')
    await new Promise<void>((resolve, reject) => {
      const cognitoUser = new CognitoUser({ Username: forgotEmail, Pool: userPool })
      cognitoUser.forgotPassword({
        onSuccess: () => resolve(),
        onFailure: reject,
        inputVerificationCode: () => resolve(),
      })
    })
      .then(() => setStep('forgot-code'))
      .catch((err: { message?: string }) => setError(err.message ?? '인증코드 발송에 실패했어요.'))
      .finally(() => setLoading(false))
  }

  const handleResetPassword = async () => {
    if (!resetCode || !newPassword || !confirmPassword) {
      setError('모든 항목을 입력해주세요.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('비밀번호가 일치하지 않아요.')
      return
    }
    if (newPassword.length < 8) {
      setError('비밀번호는 8자 이상이어야 해요.')
      return
    }
    setLoading(true)
    setError('')
    await new Promise<void>((resolve, reject) => {
      const cognitoUser = new CognitoUser({ Username: forgotEmail, Pool: userPool })
      cognitoUser.confirmPassword(resetCode, newPassword, {
        onSuccess: () => resolve(),
        onFailure: reject,
      })
    })
      .then(() => {
        setEmail(forgotEmail)
        goBack()
      })
      .catch((err: { message?: string }) => setError(err.message ?? '비밀번호 변경에 실패했어요.'))
      .finally(() => setLoading(false))
  }

  const cardTop = (
    <div className={styles.cardTop}>
      <svg
        className={styles.waveSvg}
        viewBox="0 0 400 560"
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <clipPath id="winterClip">
            <path d="M0,0 L400,0 L400,260 C260,390 100,260 0,360 Z" fill="white" />
          </clipPath>
        </defs>
        <image
          href={winterBg}
          x="0" y="0" width="400" height="360"
          preserveAspectRatio="xMidYMid slice"
          clipPath="url(#winterClip)"
        />
        <path d="M0,360 C100,260 260,390 400,260 L400,560 L0,560 Z" fill="white" />
      </svg>
      <div className={styles.welcome}>
        <p>WELCOME</p>
        <p>VELA</p>
      </div>
    </div>
  )

  return (
    <div className={styles.container}>
      <img src={waveBg} className={styles.waveBg} alt="" />
      <div className={styles.card}>
        {cardTop}

        {/* 로그인 */}
        {step === 'login' && (
          <div className={styles.cardBottom}>
            <input
              className={styles.input}
              type="email"
              placeholder="이메일"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <input
              className={styles.input}
              type="password"
              placeholder="비밀번호"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            {error && <p className={styles.error}>{error}</p>}
            <button className={styles.loginBtn} onClick={handleLogin} disabled={loading}>
              {loading ? <Spinner size={18} /> : '로그인'}
            </button>
            <div className={styles.social}>
              <button className={styles.socialBtn} onClick={() => signInWithProvider('Google')}>
                <FcGoogle size={28} />
              </button>
            </div>
            <div className={styles.links}>
              <a
                href="#"
                onClick={(e) => { e.preventDefault(); setStep('forgot-email'); setError('') }}
              >
                비밀번호를 잊으셨나요?
              </a>
              <span>
                계정이 없으신가요?{' '}
                <a href="#" onClick={(e) => { e.preventDefault(); navigate('/signup') }}>
                  가입하기
                </a>
              </span>
            </div>
          </div>
        )}

        {/* 이메일 입력 → 인증코드 발송 */}
        {step === 'forgot-email' && (
          <div className={styles.cardBottom}>
            <p className={styles.forgotTitle}>비밀번호 재설정</p>
            <p className={styles.forgotDesc}>가입한 이메일로 인증코드를 보내드려요.</p>
            <input
              className={styles.input}
              type="email"
              placeholder="이메일"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendCode()}
            />
            {error && <p className={styles.error}>{error}</p>}
            <button className={styles.loginBtn} onClick={handleSendCode} disabled={loading}>
              {loading ? <Spinner size={18} /> : '인증코드 발송'}
            </button>
            <div className={styles.links}>
              <a href="#" onClick={(e) => { e.preventDefault(); goBack() }}>← 로그인으로 돌아가기</a>
            </div>
          </div>
        )}

        {/* 인증코드 + 새 비밀번호 입력 */}
        {step === 'forgot-code' && (
          <div className={styles.cardBottom}>
            <p className={styles.forgotTitle}>새 비밀번호 설정</p>
            <p className={styles.forgotDesc}>{forgotEmail}로 발송된 인증코드를 입력해주세요.</p>
            <input
              className={styles.input}
              type="text"
              placeholder="인증코드"
              value={resetCode}
              onChange={(e) => setResetCode(e.target.value)}
            />
            <input
              className={styles.input}
              type="password"
              placeholder="새 비밀번호 (8자 이상)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <input
              className={styles.input}
              type="password"
              placeholder="새 비밀번호 확인"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleResetPassword()}
            />
            {error && <p className={styles.error}>{error}</p>}
            <button className={styles.loginBtn} onClick={handleResetPassword} disabled={loading}>
              {loading ? <Spinner size={18} /> : '비밀번호 변경'}
            </button>
            <div className={styles.links}>
              <a href="#" onClick={(e) => { e.preventDefault(); setStep('forgot-email'); setError('') }}>
                ← 이메일 다시 입력
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default LoginPage
