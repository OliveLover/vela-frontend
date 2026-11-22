import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import apiClient, { type ApiError } from '../../../api/client.ts'
import { setRefreshToken, setTokens } from '../../../lib/auth.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import styles from './AdminLoginPage.module.css'

interface AdminLoginResponseData {
  shop_user_id: string
  user_id: string
  name: string
  email: string
  role: 'SUPER_ADMIN'
  shop_id: string
  shop_name: string
  access_token: string
  refresh_token: string
  picture_url?: string | null
}

// /login(사장님·직원 탭)과 완전히 분리된 전용 로그인 화면 — 메인 UI 어디에도 이 경로로 가는
// 링크를 안 둬서 URL을 직접 알아야만 들어올 수 있음. 비밀번호 + OTP(구글 OTP 앱) 둘 다 맞아야
// /admin/auth/login이 토큰을 내려줌(2026-11-22)
function AdminLoginPage() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [totpCode, setTotpCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleLogin()
  }

  const handleLogin = async () => {
    if (!email || !password || !totpCode) {
      setError('이메일, 비밀번호, OTP 코드를 모두 입력해주세요.')
      return
    }
    try {
      setLoading(true)
      setError('')

      const res = await apiClient.post<{ data: AdminLoginResponseData }>('/admin/auth/login', {
        email,
        password,
        totp_code: totpCode,
      })
      const data = res.data.data

      setTokens(data.access_token)
      setRefreshToken(data.refresh_token)

      setAuth({
        userId: data.shop_user_id,
        email: data.email,
        name: data.name,
        role: 'SUPER_ADMIN',
        picture: data.picture_url ?? undefined,
        shops: {},
      })

      navigate('/admin/dashboard', { replace: true })
    } catch (err) {
      const apiErr = err as ApiError
      setError(apiErr.message ?? '로그인에 실패했습니다.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h1 className={styles.title}>Vela Admin</h1>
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
        <input
          className={styles.input}
          type="text"
          inputMode="numeric"
          maxLength={6}
          placeholder="OTP 코드 6자리"
          value={totpCode}
          onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
          onKeyDown={handleKeyDown}
        />
        {error && <p className={styles.error}>{error}</p>}
        <button className={styles.loginBtn} onClick={handleLogin} disabled={loading}>
          {loading ? <Spinner size={18} /> : '로그인'}
        </button>
      </div>
    </div>
  )
}

export default AdminLoginPage
