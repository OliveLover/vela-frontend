import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import apiClient, { type ApiError } from '../../api/client.ts'
import { setRefreshToken, setTokens } from '../../lib/auth.ts'
import { useAuthStore } from '../../store/authStore.ts'
import type { ShopMembership } from '../../types/auth.ts'
import styles from './SignupPage.module.css'
import VelaConstellation from './VelaConstellation.tsx'

interface SignupResponseData {
  user_id: string
  email: string
  name: string
  role: 'OWNER' | 'MANAGER' | 'STAFF'
  shop_id: string
  access_token: string
  refresh_token: string
}

function validatePassword(pw: string): string {
  if (pw.length < 8) return '비밀번호는 8자 이상이어야 합니다.'
  if (!/[A-Z]/.test(pw)) return '대문자를 포함해주세요.'
  if (!/[a-z]/.test(pw)) return '소문자를 포함해주세요.'
  if (!/[0-9]/.test(pw)) return '숫자를 포함해주세요.'
  return ''
}

// 화면 표시용 하이픈 포맷 — 서버로 보낼 땐 숫자만 남겨서 전송 (DB엔 하이픈 없이 저장)
function formatPhoneNumber(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  if (digits.startsWith('02')) {
    if (digits.length <= 2) return digits
    if (digits.length <= 5) return `${digits.slice(0, 2)}-${digits.slice(2)}`
    if (digits.length <= 9) return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`
  }
  if (digits.length <= 3) return digits
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`
  if (digits.length <= 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`
}

export default function SignupPage() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()

  const [email, setEmail] = useState('')
  const [emailStatus, setEmailStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [shopName, setShopName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleCheckEmail = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('올바른 이메일 형식을 입력해주세요.')
      return
    }
    setError('')
    setEmailStatus('checking')
    try {
      const res = await apiClient.get<{ data: { exists: boolean } }>('/auth/check-email', {
        params: { email },
      })
      setEmailStatus(res.data.data.exists ? 'taken' : 'available')
    } catch {
      setEmailStatus('idle')
      setError('이메일 확인 중 오류가 발생했습니다.')
    }
  }

  const handleSubmit = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('올바른 이메일 형식을 입력해주세요.')
      return
    }
    if (emailStatus !== 'available') {
      setError('이메일 중복확인을 먼저 해주세요.')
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
    if (!name.trim()) {
      setError('이름을 입력해주세요.')
      return
    }
    if (!shopName.trim()) {
      setError('매장 이름을 입력해주세요.')
      return
    }

    setError('')
    setLoading(true)
    try {
      const res = await apiClient.post<{ data: SignupResponseData }>(
        '/auth/signup',
        {
          email,
          password,
          name,
          phone: phone.replace(/\D/g, '') || undefined,
          shop_name: shopName,
        },
      )
      const data = res.data.data

      setTokens(data.access_token)
      setRefreshToken(data.refresh_token)

      // 백엔드는 shop_id만 내려줌(slug는 서버가 자동 생성, 응답에 없음) —
      // 방금 입력한 매장 이름만 그대로 사용
      const shopMembership: ShopMembership = {
        shop_id: data.shop_id,
        shop_name: shopName,
        shop_slug: '',
        role: 'OWNER',
        status: 'active',
        permissions: {
          services: {
            vela: {
              permissions: {
                bookings: ['read', 'write'],
                customers: ['read', 'write'],
                revenue: ['read', 'write'],
                staff: ['read', 'write'],
                settings: ['read', 'write'],
              },
            },
          },
        },
      }

      // authStore.User.role은 옛 플랫폼 권한(SUPER_ADMIN/ADMIN/USER) 개념 —
      // Spring 백엔드엔 없는 값이라 일반 유저로 두고, 실제 OWNER 여부는 shops 맵으로 판단
      setAuth({
        userId: data.user_id,
        email: data.email,
        name: data.name,
        role: 'USER',
        shops: { [data.shop_id]: shopMembership },
      })

      navigate('/owner/dashboard', { replace: true })
    } catch (err) {
      const apiErr = err as ApiError
      setError(apiErr.message ?? '회원가입 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.bg}>
        <VelaConstellation progress={0.5} connected={false} />
      </div>

      <div className={styles.console}>
        <p className={styles.welcome}>→ welcome to VELA</p>

        <div className={styles.field}>
          <span className={styles.label}>이메일</span>
          <div className={styles.inputRow}>
            <span className={styles.inputMarker}>✦</span>
            <input
              className={styles.input}
              type="email"
              placeholder="example@email.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setEmailStatus('idle')
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleCheckEmail()}
              autoFocus
            />
            <button
              className={styles.checkBtn}
              type="button"
              onClick={handleCheckEmail}
              disabled={emailStatus === 'checking'}
            >
              {emailStatus === 'checking' ? '확인 중' : '중복확인'}
            </button>
          </div>
          {emailStatus === 'available' && (
            <p className={styles.matchOk}>✓ 사용 가능한 이메일입니다.</p>
          )}
          {emailStatus === 'taken' && (
            <p className={styles.matchErr}>✗ 이미 사용 중인 이메일입니다.</p>
          )}
        </div>

        <div className={styles.field}>
          <span className={styles.label}>비밀번호</span>
          <div className={styles.inputRow}>
            <span className={styles.inputMarker}>✦</span>
            <input
              className={styles.input}
              type="password"
              placeholder="8자 이상, 대문자·소문자·숫자 포함"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>비밀번호 확인</span>
          <div className={styles.inputRow}>
            <span className={styles.inputMarker}>✦</span>
            <input
              className={styles.input}
              type="password"
              placeholder="비밀번호 재입력"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          {confirmPassword.length > 0 &&
            (password === confirmPassword ? (
              <p className={styles.matchOk}>✓ 비밀번호가 일치합니다.</p>
            ) : (
              <p className={styles.matchErr}>✗ 비밀번호가 일치하지 않습니다.</p>
            ))}
        </div>

        <div className={styles.field}>
          <span className={styles.label}>이름</span>
          <div className={styles.inputRow}>
            <span className={styles.inputMarker}>✦</span>
            <input
              className={styles.input}
              type="text"
              placeholder="홍길동"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>전화번호 (선택)</span>
          <div className={styles.inputRow}>
            <span className={styles.inputMarker}>✦</span>
            <input
              className={styles.input}
              type="tel"
              placeholder="010-1234-5678"
              value={phone}
              onChange={(e) => setPhone(formatPhoneNumber(e.target.value))}
            />
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>매장 이름</span>
          <div className={styles.inputRow}>
            <span className={styles.inputMarker}>✦</span>
            <input
              className={styles.input}
              type="text"
              placeholder="벨라 헤어"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
            />
          </div>
        </div>

        {error && <p className={styles.error}>{error}</p>}

        <div className={styles.formActions}>
          <button
            className={styles.next}
            onClick={handleSubmit}
            disabled={loading || emailStatus !== 'available'}
          >
            {loading ? '처리 중...' : '가입하기'}
          </button>
        </div>
      </div>
    </div>
  )
}
