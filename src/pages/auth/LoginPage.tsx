import { useState } from 'react'
import { FaApple } from 'react-icons/fa'
import { FcGoogle } from 'react-icons/fc'
import { RiKakaoTalkFill } from 'react-icons/ri'
import { SiNaver } from 'react-icons/si'
import { useNavigate } from 'react-router-dom'
import waveBg from '../../assets/login_bg_wave_gradation.png'
import winterBg from '../../assets/login_bg_winter.jpg'
import { useAuth } from '../../hooks/useAuth.ts'
import { signInWithProvider } from '../../lib/cognito.ts'
import { useAuthStore } from '../../store/authStore.ts'
import styles from './LoginPage.module.css'

function LoginPage() {
  const navigate = useNavigate()
  const { signIn } = useAuth()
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
      await signIn(email, password)
      const { user } = useAuthStore.getState()
      if (user?.role === 'SUPER_ADMIN') navigate('/admin/dashboard')
      else if (user?.role === 'OWNER') navigate('/owner/dashboard')
      else navigate('/shop/dashboard')
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'NEW_PASSWORD_REQUIRED') {
        setError('임시 비밀번호입니다. 관리자에게 문의해주세요.')
      } else {
        setError(err instanceof Error ? err.message : '로그인에 실패했습니다.')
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
            {loading ? '로그인 중...' : '로그인'}
          </button>
          <div className={styles.social}>
            <button
              className={styles.socialBtn}
              onClick={() => signInWithProvider('Google')}
            >
              <FcGoogle size={28} />
            </button>

            <button
              className={styles.socialBtn}
              onClick={() => signInWithProvider('Apple')}
            >
              <FaApple size={28} color="var(--color-gray-900)" />
            </button>

            <button
              className={`${styles.socialBtn} ${styles.naverBtn}`}
              onClick={() => signInWithProvider('Naver')}
            >
              <SiNaver size={20} color="white" />
            </button>

            <button
              className={`${styles.socialBtn} ${styles.kakaoBtn}`}
              onClick={() => signInWithProvider('Kakao')}
            >
              <RiKakaoTalkFill size={37} color="#191919" />
            </button>
          </div>
          <div className={styles.links}>
            <span>비밀번호를 잊으셨나요?</span>
            <span>
              계정이 없으신가요? <a href="#">가입하기</a>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
