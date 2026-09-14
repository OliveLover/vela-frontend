import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Spinner from '../../components/ui/loader/Spinner.tsx'
import { useAuth } from '../../hooks/useAuth.ts'
import type { ApiError } from '../../api/client.ts'
import waveBg from '../../assets/login_bg_wave_gradation.png'
import winterBg from '../../assets/login_bg_winter.jpg'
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

      const result = await signIn(email, password)

      navigate(result.role === 'OWNER' ? '/owner/dashboard' : '/shop/dashboard', {
        replace: true,
      })
    } catch (err) {
      const apiErr = err as ApiError
      setError(apiErr.message ?? '로그인에 실패했습니다.')
    } finally {
      setLoading(false)
    }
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

        <div className={styles.cardBottom}>
          <input
            className={styles.input}
            type="email"
            placeholder="이메일"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={handleKeyDown}
            autoFocus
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
          <div className={styles.links}>
            <span>
              계정이 없으신가요?{' '}
              <a href="#" onClick={(e) => { e.preventDefault(); navigate('/signup') }}>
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
