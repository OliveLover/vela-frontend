import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import apiClient from '../../api/client.ts'
import { useCountdown } from '../../hooks/useCountdown.ts'
import { toast } from '../../store/toastStore.ts'
import styles from './LoginPage.module.css'
import waveBg from '../../assets/login_bg_wave_gradation.png'

export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const resendCooldown = useCountdown()

  const handleSubmit = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return
    setLoading(true)
    try {
      await apiClient.post('/auth/forgot-password', { email })
    } finally {
      // 이메일이 실제로 존재하는지 여부와 무관하게 항상 같은 성공 화면을 보여줌(존재 여부 유추 방지)
      setLoading(false)
      setSent(true)
      resendCooldown.start(60)
    }
  }

  const handleResend = async () => {
    setLoading(true)
    try {
      await apiClient.post('/auth/forgot-password', { email })
      toast.success('다시 보냈어요')
      resendCooldown.start(60)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.container}>
      <img src={waveBg} className={styles.waveBg} alt="" />
      <div className={styles.card}>
        <div className={styles.cardBottom} style={{ paddingTop: 36 }}>
          {sent ? (
            <>
              <p className={styles.forgotTitle}>메일함을 확인해주세요</p>
              <p className={styles.forgotDesc}>
                <strong>{email}</strong>로 비밀번호 재설정 링크를 보냈어요(가입된 이메일인 경우에만).
                <br />1시간 이내에 링크를 눌러주세요.
              </p>
              <button className={styles.loginBtn} onClick={() => navigate('/login', { replace: true })}>
                로그인 화면으로
              </button>
              <button
                type="button"
                className={styles.resendLink}
                onClick={handleResend}
                disabled={loading || resendCooldown.remaining > 0}
              >
                {resendCooldown.remaining > 0 ? `${resendCooldown.remaining}초 후 다시 보내기` : '메일을 못 받으셨나요? 다시 보내기'}
              </button>
            </>
          ) : (
            <>
              <p className={styles.forgotTitle}>비밀번호를 잊으셨나요?</p>
              <p className={styles.forgotDesc}>가입하신 이메일을 입력하시면 재설정 링크를 보내드려요.</p>
              <input
                className={styles.input}
                type="email"
                placeholder="이메일"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                autoFocus
              />
              <button className={styles.loginBtn} onClick={handleSubmit} disabled={loading || !email}>
                {loading ? '보내는 중...' : '재설정 링크 보내기'}
              </button>
              <div className={styles.links}>
                <span>
                  <a href="#" onClick={(e) => { e.preventDefault(); navigate('/login') }}>
                    로그인으로 돌아가기
                  </a>
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
