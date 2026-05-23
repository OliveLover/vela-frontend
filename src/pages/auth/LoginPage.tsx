import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.ts'
import { useAuthStore } from '../../store/authStore.ts'

function LoginPage() {
  const navigate = useNavigate()
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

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

      if (user?.role === 'SUPER_ADMIN') {
        navigate('/admin/dashboard')
      } else if (user?.role === 'BRAND_OWNER') {
        navigate('/brand/dashboard')
      } else {
        navigate('/shop/dashboard')
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'NEW_PASSWORD_REQUIRED') {
        setError('임시 비밀번호입니다. 관리자에게 문의해주세요.')
      } else {
        const message =
          err instanceof Error ? err.message : '로그인에 실패했습니다.'
        setError(message)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h1>Vela</h1>
      <input
        type="email"
        placeholder="이메일"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        type="password"
        placeholder="비밀번호"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {error && <p>{error}</p>}
      <button onClick={handleLogin} disabled={loading}>
        {loading ? '로그인 중...' : '로그인'}
      </button>
    </div>
  )
}

export default LoginPage
