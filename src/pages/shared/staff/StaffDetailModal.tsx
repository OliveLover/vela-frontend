import { useEffect, useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import type {
  StaffHistory,
  StaffMember,
} from '../../../features/staff/types.ts'
import {
  formatDate,
  formatDuration,
  formatPrice,
} from '../../../utils/format.ts'
import styles from './StaffDetailModal.module.css'

interface StaffDetailModalProps {
  isOpen: boolean
  onClose: () => void
  staff: StaffMember | null
  histories: StaffHistory[]
  onSave: (data: Partial<StaffMember>) => void
  onResign: (user_id: string) => void
}

type Tab = 'basic' | 'history'

export default function StaffDetailModal({
  isOpen,
  onClose,
  staff,
  histories,
  onSave,
  onResign,
}: StaffDetailModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>('basic')
  const [form, setForm] = useState({
    role: 'STAFF' as StaffMember['role'],
    is_active: true,
  })
  const [confirmResign, setConfirmResign] = useState(false)

  useEffect(() => {
    if (staff) setForm({ role: staff.role, is_active: staff.is_active })
    setActiveTab('basic')
    setConfirmResign(false)
  }, [staff, isOpen])

  if (!staff) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={staff.name}
      size="md"
      footer={
        confirmResign ? (
          <>
            <button
              className={styles.cancelBtn}
              onClick={() => setConfirmResign(false)}
            >
              취소
            </button>
            <button
              className={styles.confirmResignBtn}
              onClick={() => onResign(staff.user_id)}
            >
              퇴사 처리
            </button>
          </>
        ) : activeTab === 'basic' ? (
          <>
            {staff.is_active && (
              <button
                className={styles.resignBtn}
                onClick={() => setConfirmResign(true)}
              >
                퇴사 처리
              </button>
            )}
            <div style={{ flex: 1 }} />
            <button className={styles.cancelBtn} onClick={onClose}>
              취소
            </button>
            <button className={styles.saveBtn} onClick={() => onSave(form)}>
              저장
            </button>
          </>
        ) : (
          <button className={styles.cancelBtn} onClick={onClose}>
            닫기
          </button>
        )
      }
    >
      {/* 퇴사 확인 */}
      {confirmResign && (
        <div className={styles.confirmBox}>
          <p className={styles.confirmText}>
            <strong>{staff.name}</strong>을 퇴사 처리하시겠습니까?
            <br />
            퇴사 처리 후 해당 스태프는 매장에 접근할 수 없습니다.
          </p>
        </div>
      )}

      {!confirmResign && (
        <>
          <div className={styles.tabs}>
            <button
              className={`${styles.tab} ${activeTab === 'basic' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('basic')}
            >
              기본 정보
            </button>
            <button
              className={`${styles.tab} ${activeTab === 'history' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('history')}
            >
              시술 이력
            </button>
          </div>

          {/* 기본 정보 */}
          {activeTab === 'basic' && (
            <div className={styles.form}>
              <div className={styles.field}>
                <label className={styles.label}>이름</label>
                <input
                  className={styles.input}
                  type="text"
                  value={staff.name}
                  disabled
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>이메일</label>
                <input
                  className={styles.input}
                  type="text"
                  value={staff.email}
                  disabled
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>역할</label>
                <select
                  className={styles.input}
                  value={form.role}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      role: e.target.value as StaffMember['role'],
                    })
                  }
                  disabled={!staff.is_active}
                >
                  <option value="MANAGER">매니저</option>
                  <option value="STAFF">스태프</option>
                </select>
              </div>
              {staff.left_at && (
                <div className={styles.field}>
                  <label className={styles.label}>퇴사일</label>
                  <input
                    className={styles.input}
                    type="text"
                    value={formatDate(staff.left_at)}
                    disabled
                  />
                </div>
              )}
              <div className={styles.toggleRow}>
                <span className={styles.label}>활성화</span>
                <button
                  className={`${styles.toggle} ${form.is_active ? styles.toggleOn : ''}`}
                  onClick={() =>
                    setForm({ ...form, is_active: !form.is_active })
                  }
                  disabled={!staff.is_active}
                />
              </div>
            </div>
          )}

          {/* 시술 이력 */}
          {activeTab === 'history' && (
            <div className={styles.historyWrap}>
              {histories.length === 0 ? (
                <p className={styles.empty}>시술 이력이 없습니다</p>
              ) : (
                <div className={styles.historyList}>
                  {histories.map((h) => (
                    <div key={h.history_id} className={styles.historyItem}>
                      <div className={styles.historyLeft}>
                        <span className={styles.historyDate}>
                          {formatDate(h.date)}
                        </span>
                        <span className={styles.historyCustomer}>
                          {h.customer_name}
                        </span>
                      </div>
                      <div className={styles.historyRight}>
                        <span className={styles.historyService}>
                          {h.service_name}
                        </span>
                        <div className={styles.historyMeta}>
                          <span>{formatDuration(h.duration_minutes)}</span>
                          <span className={styles.historyPrice}>
                            {formatPrice(h.price)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </Modal>
  )
}
