import { useState } from 'react'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import { useMaintenanceStatus, useUpdateMaintenanceStatus } from '../../../features/maintenance/api/useMaintenance.ts'
import { toast } from '../../../store/toastStore.ts'
import pageStyles from '../../../styles/adminPage.module.css'
import styles from './SettingsPage.module.css'

export default function SettingsPage() {
  const { data: maintenance, isLoading } = useMaintenanceStatus()
  const updateMut = useUpdateMaintenanceStatus()
  const [enabled, setEnabled] = useState(false)
  const [message, setMessage] = useState('')

  // 쿼리 캐시가 이미 따뜻한 상태로 마운트되면(staleTime 안이라 동기적으로 바로 데이터가 와 있는
  // 경우) maintenance 참조가 처음부터 고정값이라 "바뀐 적"이 없어서, maintenance 자체를
  // prevX로 삼아 비교하는 패턴으로는 최초 동기화를 놓침 — 대신 "한 번이라도 동기화했는지"를
  // 별도 플래그로 추적해 콜드/웜 캐시 양쪽 다 정확히 한 번만 초기값을 반영함
  const [synced, setSynced] = useState(false)
  if (!synced && maintenance) {
    setSynced(true)
    setEnabled(maintenance.enabled)
    setMessage(maintenance.message)
  }

  const handleSave = () => {
    updateMut.mutate(
      { enabled, message },
      {
        onSuccess: () => toast.success('저장됐어요'),
        onError: () => toast.error('저장에 실패했어요'),
      }
    )
  }

  if (isLoading) return (
    <div className={pageStyles.pageLoader}>
      <Spinner />
    </div>
  )

  return (
    <div className={pageStyles.page}>
      <AdminPageHeader title="점검모드" subtitle="켜면 SUPER_ADMIN을 제외한 모든 사용자에게 점검 안내 화면이 보여요" />

      <div className={styles.panel}>
        <div className={styles.toggleRow}>
          <div>
            <span className={styles.label}>점검모드 사용</span>
            <p className={styles.hint}>배포 작업 중 서비스 접근을 막을 때 켜세요</p>
          </div>
          <button
            className={`${styles.toggle} ${enabled ? styles.toggleOn : ''}`}
            onClick={() => setEnabled((v) => !v)}
          />
        </div>

        <div className={styles.field}>
          <span className={styles.label}>안내 문구</span>
          <textarea
            className={styles.textarea}
            rows={4}
            placeholder="예: 11/22 02:00~03:00 서버 점검이 진행됩니다."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>

        <button className={styles.saveBtn} onClick={handleSave} disabled={updateMut.isPending}>
          저장
        </button>
      </div>
    </div>
  )
}
