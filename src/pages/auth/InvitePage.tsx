import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Spinner from '../../components/ui/loader/Spinner.tsx'
import { getInviteByToken } from '../../features/staff/api/staff.api.ts'
import type { InviteInfo } from '../../features/staff/types.ts'
import apiClient from '../../api/client.ts'
import { signInWithProvider } from '../../lib/cognito.ts'
import { useAuthStore } from '../../store/authStore.ts'
import styles from './InvitePage.module.css'

export const INVITE_TOKEN_KEY = 'vela_invite_token'

const roleLabel: Record<string, string> = {
  MANAGER: '매니저',
  STAFF: '스태프',
}

export default function InvitePage() {
  const { token } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const { user, isAuthenticated, setAuth } = useAuthStore()

  const [invite, setInvite] = useState<InviteInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [accepting, setAccepting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!token) return
    getInviteByToken(token)
      .then(setInvite)
      .catch(() => setError('유효하지 않거나 만료된 초대 링크입니다.'))
      .finally(() => setLoading(false))
  }, [token])

  const handleLoginAndAccept = () => {
    if (!token) return
    localStorage.setItem(INVITE_TOKEN_KEY, token)
    signInWithProvider('Google')
  }

  const handleAccept = async () => {
    if (!token || !user) return
    setAccepting(true)
    try {
      const res = await apiClient.post(`/invitations/${token}/accept`)
      const updatedShops = res.data?.data?.shops
      if (updatedShops) {
        setAuth({ ...user, shops: updatedShops })
      }
      setDone(true)
    } catch {
      setError('초대 수락에 실패했습니다. 이미 처리됐거나 만료된 링크일 수 있어요.')
    } finally {
      setAccepting(false)
    }
  }

  if (loading) {
    return (
      <div className={styles.center}>
        <Spinner />
      </div>
    )
  }

  if (done) {
    return (
      <div className={styles.center}>
        <div className={styles.card}>
          <div className={styles.iconSuccess}>✓</div>
          <h2 className={styles.title}>초대를 수락했어요!</h2>
          <p className={styles.desc}>오너의 승인을 기다려 주세요. 승인되면 해당 매장에 접근할 수 있어요.</p>
          <button className={styles.primaryBtn} onClick={() => navigate('/login')}>
            확인
          </button>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={styles.center}>
        <div className={styles.card}>
          <div className={styles.iconError}>!</div>
          <h2 className={styles.title}>초대 링크 오류</h2>
          <p className={styles.desc}>{error}</p>
          <button className={styles.primaryBtn} onClick={() => navigate('/login')}>
            로그인으로 이동
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.center}>
      <div className={styles.card}>
        <div className={styles.shopBadge}>{invite?.shop_name}</div>
        <h2 className={styles.title}>초대가 도착했어요</h2>
        <p className={styles.desc}>
          <strong>{invite?.shop_name}</strong>에서 <strong>{roleLabel[invite?.role ?? ''] ?? invite?.role}</strong>로
          초대했어요.
        </p>

        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>만료일</span>
          <span className={styles.infoValue}>
            {invite?.expires_at
              ? new Date(invite.expires_at).toLocaleDateString('ko-KR')
              : '-'}
          </span>
        </div>

        {isAuthenticated ? (
          <>
            <p className={styles.loginedAs}>{user?.email} 계정으로 수락합니다</p>
            <button
              className={styles.primaryBtn}
              onClick={handleAccept}
              disabled={accepting}
            >
              {accepting ? '처리 중...' : '초대 수락하기'}
            </button>
          </>
        ) : (
          <>
            <p className={styles.desc}>초대를 수락하려면 로그인이 필요해요.</p>
            <button className={styles.primaryBtn} onClick={handleLoginAndAccept}>
              Google로 로그인 후 수락
            </button>
          </>
        )}
      </div>
    </div>
  )
}
