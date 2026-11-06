import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import type { Service, ServiceInput } from '../../../features/services/types.ts'
import styles from './ServiceFormModal.module.css'

interface ServiceFormModalProps {
  isOpen: boolean
  onClose: () => void
  service: Service | null
  onSave: (data: ServiceInput) => void
  // true면 조회 전용 — 입력 비활성화하고 저장 버튼 없이 닫기만 가능. 다른 화면(구독 상품 구성 등)에서
  // 서비스 상세를 보여줄 때 전용 뷰를 새로 안 만들고 이 모달을 그대로 재사용하려고 추가함
  readOnly?: boolean
}

const defaultForm = {
  name: '',
  price: 0,
  duration_minutes: 60,
  is_active: true,
}

// 가격 입력창엔 천단위 콤마를 붙여서 보여줌(0은 빈칸으로)
function formatMoney(value: number): string {
  return value === 0 ? '' : value.toLocaleString()
}

export default function ServiceFormModal({
  isOpen,
  onClose,
  service,
  onSave,
  readOnly = false,
}: ServiceFormModalProps) {
  const [form, setForm] = useState(defaultForm)

  const [prevService, setPrevService] = useState(service)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (service !== prevService || isOpen !== prevIsOpen) {
    setPrevService(service)
    setPrevIsOpen(isOpen)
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
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={service ? '서비스 상세' : '서비스 추가'}
      size="md"
      footer={
        readOnly ? (
          <button className={styles.cancelBtn} onClick={onClose}>
            닫기
          </button>
        ) : (
          <>
            <button className={styles.cancelBtn} onClick={onClose}>
              취소
            </button>
            <button
              className={styles.saveBtn}
              onClick={() => onSave(form)}
              disabled={!form.name.trim()}
            >
              저장
            </button>
          </>
        )
      }
    >
      <div className={styles.form}>
        <div className={styles.field}>
          <label className={styles.label}>서비스명 <span className={styles.required}>*</span></label>
          <input
            className={styles.input}
            type="text"
            placeholder="서비스명을 입력해주세요."
            value={form.name}
            disabled={readOnly}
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
              placeholder="가격을 입력하세요."
              value={formatMoney(form.price)}
              disabled={readOnly}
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
              placeholder="소요 시간을 입력하세요."
              value={String(form.duration_minutes)}
              disabled={readOnly}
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
            disabled={readOnly}
            onClick={() => setForm({ ...form, is_active: !form.is_active })}
          />
        </div>
      </div>
    </Modal>
  )
}
