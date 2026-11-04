import { useMemo, useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import type { MembershipPlan, MembershipPlanInput, MembershipType } from '../../../features/memberships/types.ts'
import { useServices } from '../../../features/services/api/useServices.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import styles from './MembershipPlanFormModal.module.css'

interface MembershipPlanFormModalProps {
  isOpen: boolean
  onClose: () => void
  plan: MembershipPlan | null
  onSave: (data: MembershipPlanInput) => void
}

const defaultForm: MembershipPlanInput = {
  name: '',
  type: 'AMOUNT',
  service_id: undefined,
  price: 0,
  granted_amount: 0,
  granted_count: undefined,
  valid_days: undefined,
  is_active: true,
}

function toNumberOrZero(raw: string): number {
  const digits = raw.replace(/\D/g, '')
  return digits === '' ? 0 : parseInt(digits, 10)
}
function toNumberOrUndefined(raw: string): number | undefined {
  const digits = raw.replace(/\D/g, '')
  return digits === '' ? undefined : parseInt(digits, 10)
}
// 금액 입력창엔 천단위 콤마를 붙여서 보여줌(0은 빈칸으로)
function formatMoney(value: number): string {
  return value === 0 ? '' : value.toLocaleString()
}

export default function MembershipPlanFormModal({
  isOpen,
  onClose,
  plan,
  onSave,
}: MembershipPlanFormModalProps) {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const { data: serviceList = [] } = useServices(userId)
  const activeServices = serviceList.filter((s) => s.is_active)

  const [form, setForm] = useState<MembershipPlanInput>(defaultForm)

  // 지금 연결된 서비스가 비활성/삭제라서 activeServices엔 없어도, 선택값 표시를 위해 옵션에 끼워 넣음
  // (그대로 저장하면 유지, 다른 활성 서비스로 바꾸면 그게 곧 "복구" 경로가 됨). 완전히 삭제된
  // 서비스는 serviceList에도 안 잡혀서, 그럴 땐 plan.service_name(백엔드가 항상 내려줌)으로 대체
  const serviceOptions = useMemo(() => {
    const options = activeServices.map((s) => ({ id: s.service_id, name: s.name }))
    if (form.service_id && !activeServices.some((s) => s.service_id === form.service_id)) {
      const linkedName = serviceList.find((s) => s.service_id === form.service_id)?.name ?? plan?.service_name
      if (linkedName) options.push({ id: form.service_id, name: `${linkedName} (종료됨)` })
    }
    return options
  }, [activeServices, serviceList, form.service_id, plan])

  const [prevPlan, setPrevPlan] = useState(plan)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (plan !== prevPlan || isOpen !== prevIsOpen) {
    setPrevPlan(plan)
    setPrevIsOpen(isOpen)
    if (plan) {
      setForm({
        name: plan.name,
        type: plan.type,
        service_id: plan.service_id,
        price: plan.price,
        granted_amount: plan.granted_amount,
        granted_count: plan.granted_count,
        valid_days: plan.valid_days,
        is_active: plan.is_active,
      })
    } else {
      setForm(defaultForm)
    }
  }

  const handleTypeChange = (type: MembershipType) => {
    setForm({
      ...form,
      type,
      service_id: type === 'AMOUNT' ? undefined : form.service_id,
      granted_amount: type === 'AMOUNT' ? (form.granted_amount ?? 0) : undefined,
      granted_count: type === 'COUNT' ? (form.granted_count ?? 0) : undefined,
    })
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={plan ? '회원권 상품 상세' : '회원권 상품 추가'}
      size="md"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={onClose}>
            취소
          </button>
          <button
            className={styles.saveBtn}
            onClick={() => onSave(form)}
            disabled={
              !form.name.trim() ||
              (form.type === 'AMOUNT' ? !form.granted_amount : !form.granted_count || !form.service_id)
            }
          >
            저장
          </button>
        </>
      }
    >
      <div className={styles.form}>
        <div className={styles.field}>
          <label className={styles.label}>회원권 이름 <span className={styles.required}>*</span></label>
          <input
            className={styles.input}
            type="text"
            placeholder="회원권 이름을 입력하세요."
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>
            타입
            {plan && <span className={styles.hint}>(만든 뒤엔 바꿀 수 없어요)</span>}
          </label>
          <div className={styles.typeToggle}>
            <button
              type="button"
              className={`${styles.typeBtn} ${form.type === 'AMOUNT' ? styles.typeBtnActive : ''}`}
              disabled={!!plan}
              onClick={() => handleTypeChange('AMOUNT')}
            >
              금액형
            </button>
            <button
              type="button"
              className={`${styles.typeBtn} ${form.type === 'COUNT' ? styles.typeBtnActive : ''}`}
              disabled={!!plan}
              onClick={() => handleTypeChange('COUNT')}
            >
              횟수형
            </button>
          </div>
          <span className={styles.helper}>
            {form.type === 'AMOUNT'
              ? '아무 시술에나 쓸 수 있는 금액 선결제예요.'
              : '특정 서비스에만 쓸 수 있고, 방문마다 1회씩 차감돼요.'}
          </span>
        </div>

        {plan?.service_inactive && (
          <p className={styles.serviceInactiveBanner}>
            연결된 서비스가 삭제되었거나 비활성화되어 있어요.
            <br />
            회원권 판매를 위해서는 서비스를 먼저 활성화하거나, 다른 서비스로 바꿔주세요.
            <br />
            (이미 이 회원권을 가진 고객은 계속 쓸 수 있어요.)
          </p>
        )}

        {form.type === 'COUNT' && (
          <SearchSelectField
            label="연결 서비스 *"
            placeholder="시술명으로 검색"
            value={form.service_id}
            options={serviceOptions}
            onSelect={(id) => setForm({ ...form, service_id: id })}
          />
        )}

        <div className={styles.row2}>
          <div className={styles.field}>
            <label className={styles.label}>판매가 (원)</label>
            <input
              className={styles.input}
              type="text"
              inputMode="numeric"
              placeholder="판매가를 입력하세요."
              value={formatMoney(form.price)}
              onChange={(e) => setForm({ ...form, price: toNumberOrZero(e.target.value) })}
            />
          </div>
          {form.type === 'AMOUNT' ? (
            <div className={styles.field}>
              <label className={styles.label}>충전 금액 (원) <span className={styles.required}>*</span></label>
              <input
                className={styles.input}
                type="text"
                inputMode="numeric"
                placeholder="충전 금액을 입력하세요."
                value={formatMoney(form.granted_amount ?? 0)}
                onChange={(e) => setForm({ ...form, granted_amount: toNumberOrZero(e.target.value) })}
              />
            </div>
          ) : (
            <div className={styles.field}>
              <label className={styles.label}>충전 횟수 <span className={styles.required}>*</span></label>
              <input
                className={styles.input}
                type="text"
                inputMode="numeric"
                placeholder="충전 횟수를 입력하세요."
                value={String(form.granted_count ?? 0)}
                onChange={(e) => setForm({ ...form, granted_count: toNumberOrZero(e.target.value) })}
              />
            </div>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label}>유효기간 (일)</label>
          <input
            className={styles.input}
            type="text"
            inputMode="numeric"
            placeholder="무기한이면 비워두세요"
            value={form.valid_days === undefined ? '' : String(form.valid_days)}
            onChange={(e) => setForm({ ...form, valid_days: toNumberOrUndefined(e.target.value) })}
          />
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
