import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MdGroups, MdPerson } from 'react-icons/md'
import Spinner from '../../components/ui/loader/Spinner.tsx'
import { useAuth } from '../../hooks/useAuth.ts'
import { useCountdown } from '../../hooks/useCountdown.ts'
import apiClient, { type ApiError } from '../../api/client.ts'
import waveBg from '../../assets/login_bg_wave_gradation.png'
import winterBg from '../../assets/login_bg_winter.jpg'
import { toast } from '../../store/toastStore.ts'
import styles from './LoginPage.module.css'

const REMEMBERED_EMAIL_KEY = 'vela_remembered_email'
const REMEMBERED_SHOP_SLUG_KEY = 'vela_remembered_shop_slug'

function LoginPage() {
  const navigate = useNavigate()
  const { signIn } = useAuth()
  const [isStaff, setIsStaff] = useState(() => !!localStorage.getItem(REMEMBERED_SHOP_SLUG_KEY))
  const [slugVisible, setSlugVisible] = useState(isStaff)
  const [email, setEmail] = useState(() => localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '')
  const [password, setPassword] = useState('')
  const [shopSlug, setShopSlug] = useState(() => localStorage.getItem(REMEMBERED_SHOP_SLUG_KEY) ?? '')
  const [rememberMe, setRememberMe] = useState(
    () => !!(localStorage.getItem(REMEMBERED_EMAIL_KEY) || localStorage.getItem(REMEMBERED_SHOP_SLUG_KEY))
  )
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  // 이메일 미인증으로 로그인이 막혔을 때만 "인증 메일 재발송" 링크를 보여주기 위한 상태
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null)
  const [resending, setResending] = useState(false)
  const resendCooldown = useCountdown()

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleLogin()
  }

  const switchTab = (staff: boolean) => {
    setIsStaff(staff)
    setError('')
    // 직원 탭으로 갈 땐 바로 마운트해서 들어오는 애니메이션 재생. 사장님 탭으로 돌아갈 땐 여기서
    // 바로 안 지우고 나가는 애니메이션이 끝난 뒤(onAnimationEnd)에 지움 — 그래야 두 방향 다 스무스함
    if (staff) setSlugVisible(true)
  }

  const handleLogin = async () => {
    if (!email || !password || (isStaff && !shopSlug)) {
      setError(isStaff ? '이메일, 비밀번호, 매장 코드를 입력해주세요.' : '이메일과 비밀번호를 입력해주세요.')
      return
    }
    try {
      setLoading(true)
      setError('')
      setUnverifiedEmail(null)

      const result = await signIn(email, password, isStaff, isStaff ? shopSlug : undefined)

      if (rememberMe) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, email)
        if (isStaff) localStorage.setItem(REMEMBERED_SHOP_SLUG_KEY, shopSlug)
        else localStorage.removeItem(REMEMBERED_SHOP_SLUG_KEY)
      } else {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY)
        localStorage.removeItem(REMEMBERED_SHOP_SLUG_KEY)
      }

      navigate(result.role === 'OWNER' ? '/owner/dashboard' : '/shop/dashboard', {
        replace: true,
      })
    } catch (err) {
      const apiErr = err as ApiError
      setError(apiErr.message ?? '로그인에 실패했습니다.')
      if (apiErr.code === 'EMAIL_NOT_VERIFIED') setUnverifiedEmail(email)
    } finally {
      setLoading(false)
    }
  }

  const handleResendVerification = async () => {
    if (!unverifiedEmail) return
    setResending(true)
    try {
      await apiClient.post('/auth/resend-verification', { email: unverifiedEmail })
      toast.success('인증 메일을 다시 보냈어요')
      // 백엔드 쿨다운(60초)과 맞춰서 그동안은 버튼을 비활성화 — 서버도 어차피 막지만, 눌러도
      // 소용없다는 걸 바로 보여주는 게 더 친절함
      resendCooldown.start(60)
    } finally {
      setResending(false)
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
        <p className={styles.welcomeBrand}>벨라</p>
      </div>
    </div>
  )

  return (
    <div className={styles.container}>
      <img src={waveBg} className={styles.waveBg} alt="" />
      <div className={styles.card}>
        {cardTop}

        <div className={styles.cardBottom}>
          <div className={styles.tabs}>
            <div className={`${styles.tabIndicator} ${isStaff ? styles.tabIndicatorStaff : ''}`} />
            <button
              type="button"
              className={`${styles.tab} ${!isStaff ? styles.tabActive : ''}`}
              onClick={() => switchTab(false)}
            >
              <MdPerson size={15} className={styles.tabIcon} />
              사장님
            </button>
            <button
              type="button"
              className={`${styles.tab} ${isStaff ? styles.tabActive : ''}`}
              onClick={() => switchTab(true)}
            >
              <MdGroups size={15} className={styles.tabIcon} />
              직원
            </button>
          </div>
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
          {slugVisible && (
            <div
              className={`${styles.slugWrap} ${isStaff ? styles.fieldIn : styles.fieldOut}`}
              onAnimationEnd={() => { if (!isStaff) setSlugVisible(false) }}
            >
              <div className={styles.slugInner}>
                <input
                  className={styles.input}
                  type="text"
                  placeholder="매장 코드"
                  value={shopSlug}
                  onChange={(e) => setShopSlug(e.target.value)}
                  onKeyDown={handleKeyDown}
                />
              </div>
            </div>
          )}
          <label className={styles.rememberRow}>
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            />
            아이디{isStaff ? '·매장 코드' : ''} 저장
          </label>
          {error && <p className={styles.error}>{error}</p>}
          {unverifiedEmail && (
            <button
              type="button"
              className={styles.resendLink}
              onClick={handleResendVerification}
              disabled={resending || resendCooldown.remaining > 0}
            >
              {resending
                ? '재발송 중...'
                : resendCooldown.remaining > 0
                  ? `${resendCooldown.remaining}초 후 다시 받기`
                  : '인증 메일 다시 받기'}
            </button>
          )}
          <button className={styles.loginBtn} onClick={handleLogin} disabled={loading}>
            {loading ? <Spinner size={18} /> : '로그인'}
          </button>
          <div className={styles.links}>
            {!isStaff && (
              <span>
                <a href="#" onClick={(e) => { e.preventDefault(); navigate('/forgot-password') }}>
                  비밀번호를 잊으셨나요?
                </a>
              </span>
            )}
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
