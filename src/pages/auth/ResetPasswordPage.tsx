import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import apiClient, { type ApiError } from '../../api/client.ts'
import styles from './LoginPage.module.css'
import waveBg from '../../assets/login_bg_wave_gradation.png'

function validatePassword(pw: string): string {
  if (pw.length < 8) return '비밀번호는 8자 이상이어야 합니다.'
  if (!/[A-Z]/.test(pw)) return '비밀번호에 대문자를 포함해주세요.'
  if (!/[a-z]/.test(pw)) return '비밀번호에 소문자를 포함해주세요.'
  if (!/[0-9]/.test(pw)) return '비밀번호에 숫자를 포함해주세요.'
  return ''
}

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const handleSubmit = async () => {
    if (!token) {
      setError('재설정 링크가 올바르지 않습니다.')
      return
    }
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
      await apiClient.post('/auth/reset-password', { token, new_password: password })
      setDone(true)
    } catch (err) {
      setError((err as ApiError).message ?? '비밀번호 재설정에 실패했습니다.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.container}>
      <img src={waveBg} className={styles.waveBg} alt="" />
      <div className={styles.card}>
        <div className={styles.cardBottom} style={{ paddingTop: 36 }}>
          {done ? (
            <>
              <p className={styles.forgotTitle}>비밀번호가 변경됐어요</p>
              <p className={styles.forgotDesc}>새 비밀번호로 다시 로그인해주세요.</p>
              <button className={styles.loginBtn} onClick={() => navigate('/login', { replace: true })}>
                로그인하러 가기
              </button>
            </>
          ) : (
            <>
              <p className={styles.forgotTitle}>새 비밀번호 설정</p>
              <input
                className={styles.input}
                type="password"
                placeholder="새 비밀번호 (8자 이상, 대문자·소문자·숫자 포함)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
              />
              <input
                className={styles.input}
                type="password"
                placeholder="새 비밀번호 확인"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
              />
              {error && <p className={styles.error}>{error}</p>}
              <button className={styles.loginBtn} onClick={handleSubmit} disabled={loading}>
                {loading ? '변경 중...' : '비밀번호 변경'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
