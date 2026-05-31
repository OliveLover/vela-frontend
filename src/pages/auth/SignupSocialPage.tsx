import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

interface SocialSignupState {
  email: string
  name: string
  sub: string
}

export default function SignupSocialPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as SocialSignupState | null

  // 소셜 로그인 안 거치고 직접 들어온 경우 방어
  if (!state?.email) {
    return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        <p>잘못된 접근입니다.</p>
        <button onClick={() => navigate('/login', { replace: true })}>
          로그인으로 돌아가기
        </button>
      </div>
    )
  }

  const [form, setForm] = useState({
    name: state.name ?? '',
    phone: '',
    shopName: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async () => {
    if (!form.name || !form.phone || !form.shopName) {
      setError('모든 항목을 입력해주세요.')
      return
    }
    try {
      setLoading(true)
      setError('')

      // TODO: 백엔드 가입 API 연결
      // 백엔드가 할 일:
      //   1. Cognito custom:role = OWNER, custom:shopId 세팅 (Admin API)
      //   2. DynamoDB에 shop + owner 레코드 생성
      //   3. 갱신된 토큰 반환 (custom:role 포함)
      // 지금은 자리만 비워둠
      console.log('가입 요청:', {
        sub: state.sub,
        email: state.email,
        name: form.name,
        phone: form.phone,
        shopName: form.shopName,
        role: 'OWNER',
      })

      // 백엔드 연결 전까지는 일단 로그인으로 (실제로는 가입 완료 후 대시보드)
      alert('가입 폼 작동 확인! (백엔드 연결은 추후)')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : '가입 처리 중 오류가 발생했습니다.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: 400, margin: '60px auto', padding: 24 }}>
      <h1>매장 등록</h1>
      <p>Google 계정으로 가입을 완료해주세요.</p>

      <label>이메일</label>
      <input value={state.email} disabled />

      <label>이름</label>
      <input
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
      />

      <label>전화번호</label>
      <input
        value={form.phone}
        placeholder="010-0000-0000"
        onChange={(e) => setForm({ ...form, phone: e.target.value })}
      />

      <label>매장 이름</label>
      <input
        value={form.shopName}
        placeholder="예: 벨라네일 강남점"
        onChange={(e) => setForm({ ...form, shopName: e.target.value })}
      />

      {error && <p style={{ color: 'red' }}>{error}</p>}

      <button onClick={handleSubmit} disabled={loading}>
        {loading ? '처리 중...' : '가입 완료'}
      </button>
    </div>
  )
}
