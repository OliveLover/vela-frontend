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

interface UserResponse {
  id: string
  email: string
  name: string
  role: string
  needs_onboarding: boolean
}

function LoginPage() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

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

      // 1. Cognito 인증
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

      // 2. 토큰 저장 + DB 동기화 (없으면 생성, 있으면 조회)
      setTokens(idToken)
      const result = await apiClient.post('/auth/register', {
        refresh_token: refreshToken,
      })
      const user = result.data.data as UserResponse

      // 3. 프로필 미완성 → 추가 정보 입력 화면
      if (user.needs_onboarding) {
        navigate('/signup/profile', {
          replace: true,
          state: { email: user.email, name: user.name ?? '' },
        })
        return
      }

      // 4. 완전한 유저 → 대시보드
      setAuth({
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role as Role,
      })

      if (user.role === 'SUPER_ADMIN') navigate('/admin/dashboard')
      else if (user.role === 'OWNER') navigate('/owner/dashboard')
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

  return (
    <div className={styles.container}>
      <img src={waveBg} className={styles.waveBg} alt="" />
      <div className={styles.card}>
        <div className={styles.cardTop}>
          <svg
            className={styles.waveSvg}
            viewBox="0 0 400 560"
            preserveAspectRatio="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <clipPath id="winterClip">
                <path
                  d="M0,0 L400,0 L400,260 C260,390 100,260 0,360 Z"
                  fill="white"
                />
              </clipPath>
            </defs>
            <image
              href={winterBg}
              x="0"
              y="0"
              width="400"
              height="360"
              preserveAspectRatio="xMidYMid slice"
              clipPath="url(#winterClip)"
            />
            <path
              d="M0,360 C100,260 260,390 400,260 L400,560 L0,560 Z"
              fill="white"
            />
          </svg>
          <div className={styles.welcome}>
            <p>WELCOME</p>
            <p>VELA</p>
          </div>
        </div>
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
          <button
            className={styles.loginBtn}
            onClick={handleLogin}
            disabled={loading}
          >
            {loading ? <Spinner size={18} /> : '로그인'}
          </button>
          <div className={styles.social}>
            <button
              className={styles.socialBtn}
              onClick={() => signInWithProvider('Google')}
            >
              <FcGoogle size={28} />
            </button>
          </div>
          <div className={styles.links}>
            <span>비밀번호를 잊으셨나요?</span>
            <span>
              계정이 없으신가요?{' '}
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault()
                  navigate('/signup')
                }}
              >
                가입하기
              </a>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
