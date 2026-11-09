import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import apiClient, { type ApiError } from '../../api/client.ts'
import styles from './LoginPage.module.css'
import waveBg from '../../assets/login_bg_wave_gradation.png'

type Status = 'verifying' | 'success' | 'error'

// 가입 메일의 인증 링크(/verify-email?token=...)가 열리는 화면 — 마운트되자마자 토큰을
// 백엔드에 보내서 바로 인증 처리하고 결과만 보여줌(별도 입력 없음)
export default function VerifyEmailPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  // 토큰이 아예 없는 경우는 비동기 요청 없이 바로 판가름 나므로 초기값 계산에서 처리 —
  // effect 본문에서 동기적으로 setState하는 걸 피하기 위함(react-hooks/set-state-in-effect)
  const [status, setStatus] = useState<Status>(token ? 'verifying' : 'error')
  const [error, setError] = useState(token ? '' : '인증 링크가 올바르지 않습니다.')
  const ranRef = useRef(false)

  useEffect(() => {
    if (!token || ranRef.current) return
    ranRef.current = true
    apiClient.post('/auth/verify-email', { token })
      .then(() => setStatus('success'))
      .catch((err: ApiError) => {
        setStatus('error')
        setError(err.message ?? '인증에 실패했습니다.')
      })
  }, [token])

  return (
    <div className={styles.container}>
      <img src={waveBg} className={styles.waveBg} alt="" />
      <div className={styles.card}>
        <div className={styles.cardBottom} style={{ paddingTop: 36 }}>
          {status === 'verifying' && <p>이메일을 인증하는 중이에요...</p>}
          {status === 'success' && (
            <>
              <p className={styles.forgotTitle}>이메일 인증 완료!</p>
              <p className={styles.forgotDesc}>이제 로그인할 수 있어요.</p>
              <button className={styles.loginBtn} onClick={() => navigate('/login', { replace: true })}>
                로그인하러 가기
              </button>
            </>
          )}
          {status === 'error' && (
            <>
              <p className={styles.forgotTitle}>인증에 실패했어요</p>
              <p className={styles.forgotDesc}>{error}</p>
              <button className={styles.loginBtn} onClick={() => navigate('/login', { replace: true })}>
                로그인 화면으로
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
