import { useEffect, useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import type { Service, ServiceInput } from '../../../features/services/types.ts'
import styles from './ServiceFormModal.module.css'

interface ServiceFormModalProps {
  isOpen: boolean
  onClose: () => void
  service: Service | null
  onSave: (data: ServiceInput) => void
}

const defaultForm = {
  name: '',
  price: 0,
  duration_minutes: 60,
  is_active: true,
}

export default function ServiceFormModal({
  isOpen,
  onClose,
  service,
  onSave,
}: ServiceFormModalProps) {
  const [form, setForm] = useState(defaultForm)

  useEffect(() => {
    if (service) {
      setForm({
        name: service.name,
        price: service.price,
        duration_minutes: service.duration_minutes,
        is_active: service.is_active,
      })
    } else {
      setForm(defaultForm)
    }
  }, [service, isOpen])

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={service ? '서비스 상세' : '서비스 추가'}
      size="sm"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={onClose}>
            취소
          </button>
          <button className={styles.saveBtn} onClick={() => onSave(form)}>
            저장
          </button>
        </>
      }
    >
      <div className={styles.form}>
        <div className={styles.field}>
          <label className={styles.label}>서비스명</label>
          <input
            className={styles.input}
            type="text"
            placeholder="예: 커트"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>

        <div className={styles.row2}>
          <div className={styles.field}>
            <label className={styles.label}>가격 (원)</label>
            <input
              className={styles.input}
              type="text"
              inputMode="numeric"
              placeholder="30000"
              value={String(form.price)}
              onChange={(e) => {
                const raw = e.target.value.replace(/\D/g, '')
                setForm({ ...form, price: raw === '' ? 0 : parseInt(raw, 10) })
              }}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>소요 시간 (분)</label>
            <input
              className={styles.input}
              type="text"
              inputMode="numeric"
              placeholder="60"
              value={String(form.duration_minutes)}
              onChange={(e) => {
                const raw = e.target.value.replace(/\D/g, '')
                setForm({ ...form, duration_minutes: raw === '' ? 0 : parseInt(raw, 10) })
              }}
              onBlur={() =>
                setForm((f) => ({
                  ...f,
                  duration_minutes: Math.round(f.duration_minutes / 10) * 10 || 10,
                }))
              }
            />
          </div>
        </div>

        <div className={styles.toggleRow}>
          <span className={styles.label}>활성화</span>
          <button
            className={`${styles.toggle} ${form.is_active ? styles.toggleOn : ''}`}
            onClick={() => setForm({ ...form, is_active: !form.is_active })}
          />
        </div>
      </div>
    </Modal>
  )
}
