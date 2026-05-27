import { useEffect, useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import styles from './BookingFormModal.module.css'
import type { Booking, BookingStatus } from './BookingsPage.tsx'

const statusLabel: Record<BookingStatus, string> = {
  confirmed: '예약',
  paid: '결제',
  unpaid: '미수금',
  cancelled: '취소',
  noshow: '노쇼',
}

const statusColor: Record<BookingStatus, string> = {
  confirmed: '#6366f1',
  paid: '#22c55e',
  unpaid: '#d97706',
  cancelled: '#9ca3af',
  noshow: '#ef4444',
}

interface BookingFormModalProps {
  isOpen: boolean
  onClose: () => void
  booking: Booking | null
  onSave: (data: Omit<Booking, 'booking_id'>) => void
  onStatusChange: (id: string, status: BookingStatus) => void
  onDelete: (id: string) => void
}

const defaultForm = {
  date: new Date().toISOString().split('T')[0],
  start_time: '10:00',
  end_time: '11:00',
  customer_name: '',
  service_name: '',
  staff_name: '',
  status: 'confirmed' as BookingStatus,
  memo: '',
}

const serviceOptions = ['커트', '염색', '파마', '클리닉']
const staffOptions = ['김매니저', '이스태프']

export default function BookingFormModal({
  isOpen,
  onClose,
  booking,
  onSave,
  onStatusChange,
  onDelete,
}: BookingFormModalProps) {
  const [form, setForm] = useState(defaultForm)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (booking) {
      setForm({
        date: booking.date,
        start_time: booking.start_time,
        end_time: booking.end_time,
        customer_name: booking.customer_name,
        service_name: booking.service_name,
        staff_name: booking.staff_name,
        status: booking.status,
        memo: booking.memo ?? '',
      })
    } else {
      setForm(defaultForm)
    }
    setConfirmDelete(false)
  }, [booking, isOpen])

  const handleSubmit = () => onSave(form)

  const handleStatusChange = (status: BookingStatus) => {
    setForm({ ...form, status })
    if (booking) onStatusChange(booking.booking_id, status)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={booking ? '예약 상세' : '예약 추가'}
      size="md"
      footer={
        confirmDelete ? (
          <>
            <button
              className={styles.cancelBtn}
              onClick={() => setConfirmDelete(false)}
            >
              취소
            </button>
            <button
              className={styles.confirmDeleteBtn}
              onClick={() => {
                onDelete(booking!.booking_id)
                onClose()
              }}
            >
              삭제 확인
            </button>
          </>
        ) : booking ? (
          <>
            <button
              className={styles.deleteBtn}
              onClick={() => setConfirmDelete(true)}
            >
              삭제
            </button>
            <div style={{ flex: 1 }} />
            <button className={styles.cancelBtn} onClick={onClose}>
              취소
            </button>
            <button className={styles.saveBtn} onClick={handleSubmit}>
              저장
            </button>
          </>
        ) : (
          <>
            <button className={styles.cancelBtn} onClick={onClose}>
              취소
            </button>
            <button className={styles.saveBtn} onClick={handleSubmit}>
              저장
            </button>
          </>
        )
      }
    >
      {confirmDelete ? (
        <div className={styles.confirmBox}>
          <p className={styles.confirmText}>
            <strong>{booking?.customer_name}</strong>님의 예약을
            삭제하시겠습니까?
            <br />
            삭제된 예약은 복구할 수 없습니다.
          </p>
        </div>
      ) : (
        <div className={styles.form}>
          {booking && (
            <div className={styles.statusRow}>
              {(Object.keys(statusLabel) as BookingStatus[]).map((s) => (
                <button
                  key={s}
                  className={`${styles.statusChip} ${form.status === s ? styles.statusChipActive : ''}`}
                  style={
                    form.status === s
                      ? {
                          background: statusColor[s],
                          borderColor: statusColor[s],
                        }
                      : {}
                  }
                  onClick={() => handleStatusChange(s)}
                >
                  {statusLabel[s]}
                </button>
              ))}
            </div>
          )}

          <div className={styles.field}>
            <label className={styles.label}>날짜</label>
            <input
              className={styles.input}
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
          </div>

          <div className={styles.row2}>
            <div className={styles.field}>
              <label className={styles.label}>시작 시간</label>
              <input
                className={styles.input}
                type="time"
                value={form.start_time}
                onChange={(e) =>
                  setForm({ ...form, start_time: e.target.value })
                }
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>종료 시간</label>
              <input
                className={styles.input}
                type="time"
                value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })}
              />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>고객명</label>
            <input
              className={styles.input}
              type="text"
              placeholder="고객 이름"
              value={form.customer_name}
              onChange={(e) =>
                setForm({ ...form, customer_name: e.target.value })
              }
            />
          </div>

          <div className={styles.row2}>
            <div className={styles.field}>
              <label className={styles.label}>서비스</label>
              <select
                className={styles.input}
                value={form.service_name}
                onChange={(e) =>
                  setForm({ ...form, service_name: e.target.value })
                }
              >
                <option value="">선택</option>
                {serviceOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>담당 스태프</label>
              <select
                className={styles.input}
                value={form.staff_name}
                onChange={(e) =>
                  setForm({ ...form, staff_name: e.target.value })
                }
              >
                <option value="">선택</option>
                {staffOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>메모</label>
            <textarea
              className={styles.textarea}
              placeholder="요청사항, 특이사항 등"
              value={form.memo}
              onChange={(e) => setForm({ ...form, memo: e.target.value })}
              rows={3}
            />
          </div>
        </div>
      )}
    </Modal>
  )
}
