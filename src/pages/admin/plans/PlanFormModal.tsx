import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import type { Plan, PlanInput } from '../../../features/admin/plans/types.ts'
import styles from './PlanFormModal.module.css'

interface PlanFormModalProps {
  isOpen: boolean
  onClose: () => void
  plan: Plan | null
  onSave: (data: PlanInput) => void
}

interface FormState {
  name: string
  description: string
  sort_order: string
  price: string
  annual_price: string
  max_staff: string
  max_photo_per_session: string
  is_active: boolean
  is_default: boolean
}

const defaultForm: FormState = {
  name: '',
  description: '',
  sort_order: '1',
  price: '0',
  annual_price: '0',
  max_staff: '2',
  max_photo_per_session: '',
  is_active: true,
  is_default: false,
}

function toFormState(plan: Plan): FormState {
  return {
    name: plan.name,
    description: plan.description ?? '',
    sort_order: String(plan.sort_order),
    price: String(plan.price),
    annual_price: String(plan.annual_price),
    max_staff: plan.max_staff === null ? '' : String(plan.max_staff),
    max_photo_per_session:
      plan.max_photo_per_session === null
        ? ''
        : String(plan.max_photo_per_session),
    is_active: plan.is_active,
    is_default: plan.is_default,
  }
}

function toInput(form: FormState): PlanInput {
  return {
    name: form.name,
    description: form.description.trim() === '' ? null : form.description.trim(),
    sort_order: parseInt(form.sort_order, 10) || 0,
    price: parseInt(form.price, 10) || 0,
    annual_price: parseInt(form.annual_price, 10) || 0,
    max_staff: form.max_staff === '' ? null : parseInt(form.max_staff, 10),
    max_photo_per_session:
      form.max_photo_per_session === ''
        ? null
        : parseInt(form.max_photo_per_session, 10),
    is_active: form.is_active,
    is_default: form.is_default,
  }
}

export default function PlanFormModal({
  isOpen,
  onClose,
  plan,
  onSave,
}: PlanFormModalProps) {
  const [form, setForm] = useState<FormState>(defaultForm)

  // 모달이 열리거나 대상 plan이 바뀔 때 폼을 다시 채움 — effect 대신 렌더링 중 비교(React 공식
  // "Adjusting state when a prop changes" 패턴)로 처리해 불필요한 추가 렌더를 피함
  const [prevPlan, setPrevPlan] = useState(plan)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (plan !== prevPlan || isOpen !== prevIsOpen) {
    setPrevPlan(plan)
    setPrevIsOpen(isOpen)
    setForm(plan ? toFormState(plan) : defaultForm)
  }

  const set = (key: keyof FormState, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSubmit = () => {
    onSave(toInput(form))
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
        <div className={styles.field}>
          <label className={styles.label}>플랜 이름</label>
          <input
            className={styles.input}
            type="text"
            placeholder="플랜 이름을 입력하세요."
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>설명</label>
          <textarea
            className={styles.textarea}
            placeholder="플랜 소개 문구를 입력하세요"
            rows={3}
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
          />
        </div>

        <div className={styles.row2}>
          <div className={styles.field}>
            <label className={styles.label}>월 가격 (원)</label>
            <input
              className={styles.input}
              type="number"
              placeholder="월 가격을 입력하세요."
              value={form.price}
              onChange={(e) => set('price', e.target.value)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>연간 가격 (원)</label>
            <input
              className={styles.input}
              type="number"
              placeholder="연간 가격을 입력하세요."
              value={form.annual_price}
              onChange={(e) => set('annual_price', e.target.value)}
            />
          </div>
        </div>

        <div className={styles.row2}>
          <div className={styles.field}>
            <label className={styles.label}>최대 직원 수</label>
            <input
              className={styles.input}
              type="number"
              placeholder="무제한이면 비워두세요"
              value={form.max_staff}
              onChange={(e) => set('max_staff', e.target.value)}
            />
            <span className={styles.hint}>비우면 무제한</span>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>시술 사진 (장)</label>
            <input
              className={styles.input}
              type="number"
              placeholder="불가이면 비워두세요"
              value={form.max_photo_per_session}
              onChange={(e) => set('max_photo_per_session', e.target.value)}
            />
            <span className={styles.hint}>비우면 불가 / 시술 전·후 각 N장</span>
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>정렬 순서</label>
          <input
            className={styles.input}
            type="number"
            placeholder="정렬 순서를 입력하세요."
            value={form.sort_order}
            onChange={(e) => set('sort_order', e.target.value)}
          />
        </div>

        <div className={styles.toggleRow}>
          <span className={styles.label}>활성화</span>
          <button
            className={`${styles.toggle} ${form.is_active ? styles.toggleOn : ''}`}
            onClick={() => set('is_active', !form.is_active)}
          />
        </div>

        <div className={styles.toggleRow}>
          <span className={styles.label}>기본 구독</span>
          <button
            className={`${styles.toggle} ${form.is_default ? styles.toggleOn : ''}`}
            onClick={() => set('is_default', !form.is_default)}
          />
        </div>
        <span className={styles.hint}>신규 가입 매장에 자동으로 배정돼요. 하나만 켤 수 있어요(다른 플랜의 기본 설정은 자동 해제됩니다)</span>
      </div>
    </Modal>
  )
}
