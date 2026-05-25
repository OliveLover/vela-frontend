import { useEffect, useState } from 'react'
import Modal from '../../../components/ui/Modal.tsx'
import styles from './PlanFormModal.module.css'
import type { Plan } from './PlansPage.tsx'

interface PlanFormModalProps {
  isOpen: boolean
  onClose: () => void
  plan: Plan | null
  onSave: (data: Omit<Plan, 'plan_id' | 'created_at' | 'updated_at'>) => void
}

const defaultForm = {
  name: '',
  sort_order: 1,
  price: 0,
  annual_price: 0,
  max_shops: 1 as number | null,
  max_staff: 2 as number | null,
  is_active: true,
}

export default function PlanFormModal({
  isOpen,
  onClose,
  plan,
  onSave,
}: PlanFormModalProps) {
  const [form, setForm] = useState(defaultForm)

  useEffect(() => {
    if (plan) {
      setForm({
        name: plan.name,
        sort_order: plan.sort_order,
        price: plan.price,
        annual_price: plan.annual_price,
        max_shops: plan.max_shops,
        max_staff: plan.max_staff,
        is_active: plan.is_active,
      })
    } else {
      setForm(defaultForm)
    }
  }, [plan, isOpen])

  const handleSubmit = () => {
    onSave(form)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={plan ? '플랜 수정' : '플랜 추가'}
      size="md"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={onClose}>
            취소
          </button>
          <button className={styles.saveBtn} onClick={handleSubmit}>
            저장
          </button>
        </>
      }
    >
      <div className={styles.form}>
        {/* 플랜명 */}
        <div className={styles.field}>
          <label className={styles.label}>플랜 이름</label>
          <input
            className={styles.input}
            type="text"
            placeholder="예: Basic"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>

        {/* 가격 */}
        <div className={styles.row2}>
          <div className={styles.field}>
            <label className={styles.label}>월 가격 (원)</label>
            <input
              className={styles.input}
              type="number"
              placeholder="29000"
              value={form.price}
              onChange={(e) =>
                setForm({ ...form, price: Number(e.target.value) })
              }
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>연간 가격 (원)</label>
            <input
              className={styles.input}
              type="number"
              placeholder="290000"
              value={form.annual_price}
              onChange={(e) =>
                setForm({ ...form, annual_price: Number(e.target.value) })
              }
            />
          </div>
        </div>

        {/* 제한 */}
        <div className={styles.row2}>
          <div className={styles.field}>
            <label className={styles.label}>최대 매장 수</label>
            <input
              className={styles.input}
              type="number"
              placeholder="무제한이면 비워두세요"
              value={form.max_shops ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  max_shops:
                    e.target.value === '' ? null : Number(e.target.value),
                })
              }
            />
            <span className={styles.hint}>비우면 무제한</span>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>최대 스태프 수</label>
            <input
              className={styles.input}
              type="number"
              placeholder="무제한이면 비워두세요"
              value={form.max_staff ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  max_staff:
                    e.target.value === '' ? null : Number(e.target.value),
                })
              }
            />
            <span className={styles.hint}>비우면 무제한</span>
          </div>
        </div>

        {/* 정렬 순서 */}
        <div className={styles.field}>
          <label className={styles.label}>정렬 순서</label>
          <input
            className={styles.input}
            type="number"
            placeholder="1"
            value={form.sort_order}
            onChange={(e) =>
              setForm({ ...form, sort_order: Number(e.target.value) })
            }
          />
        </div>

        {/* 활성화 */}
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
