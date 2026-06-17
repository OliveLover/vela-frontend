import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MdAccessTime } from 'react-icons/md'
import apiClient from '../../api/client.ts'
import { clearTokens } from '../../lib/auth.ts'
import { useAuthStore } from '../../store/authStore.ts'
import type { ShopMembership } from '../../types/auth.ts'
import { roleLabel } from '../../utils/roleLabel.ts'
import styles from './InvitePage.module.css'

export default function PendingApprovalPage() {
  const navigate = useNavigate()
  const { user, setAuth, clearAuth } = useAuthStore()
  const [checking, setChecking] = useState(false)

  const pendingShop = user
    ? Object.values(user.shops ?? {}).find((s) => s.status === 'pending')
    : undefined

  const handleRefresh = async () => {
    if (!user) return
    setChecking(true)
    try {
      const res = await apiClient.get('/auth/me')
      const fresh = res.data?.data
      if (!fresh) return

      const shops: Record<string, ShopMembership> = fresh.shops ?? {}
      setAuth({ ...user, shops })

      const activeShop = Object.values(shops).find((s) => s.status === 'active')
      if (activeShop) {
        navigate(activeShop.role === 'OWNER' ? '/owner/dashboard' : '/shop/dashboard', { replace: true })
      }
    } finally {
      setChecking(false)
    }
  }

  const handleLogout = () => {
    clearTokens()
    clearAuth()
    navigate('/login', { replace: true })
  }

  return (
    <div className={styles.center}>
      <div className={styles.card}>
        <div style={{
          width: 56, height: 56, borderRadius: '50%',
          background: '#fef3c7', color: '#d97706',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <MdAccessTime size={28} />
        </div>

        <p className={styles.title}>승인 대기 중</p>

        {pendingShop && (
          <span className={styles.shopBadge}>{pendingShop.shop_name}</span>
        )}

        <p className={styles.desc}>
          매장 관리자가 가입 요청을 승인하면<br />
          서비스를 이용할 수 있어요.
        </p>

        {pendingShop && (
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>역할</span>
            <span className={styles.infoValue}>
              {roleLabel[pendingShop.role] ?? pendingShop.role}
            </span>
          </div>
        )}

        <button className={styles.primaryBtn} onClick={handleRefresh} disabled={checking}>
          {checking ? '확인 중...' : '승인 여부 확인하기'}
        </button>

        <button className={styles.secondaryBtn} onClick={handleLogout}>
          로그아웃
        </button>
      </div>
    </div>
  )
}
