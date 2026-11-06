import { useState } from 'react'
import { MdAdd, MdCalendarMonth, MdCalendarViewWeek, MdClose, MdSearch } from 'react-icons/md'
import Modal from '../../../components/ui/modal/Modal.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import { useServices } from '../../../features/services/api/useServices.ts'
import type {
  CycleUnit,
  SubscriptionItemType,
  SubscriptionPlan,
  SubscriptionPlanInput,
} from '../../../features/subscriptions/types.ts'
import ServiceFormModal from '../services/ServiceFormModal.tsx'
import { useAuthStore } from '../../../store/authStore.ts'
import { toast } from '../../../store/toastStore.ts'
import styles from './SubscriptionPlanFormModal.module.css'

interface SubscriptionPlanFormModalProps {
  isOpen: boolean
  onClose: () => void
  plan: SubscriptionPlan | null
  onSave: (data: SubscriptionPlanInput) => void
}

const cycleLabel: Record<CycleUnit, string> = { WEEK: '주', MONTH: '월' }

const defaultForm: SubscriptionPlanInput = {
  name: '',
  price: 0,
  duration_months: 1,
  items: [],
  is_active: true,
}

const discountPercents = [0, 10, 20, 30, 40, 50]

function toNumberOrZero(raw: string): number {
  const digits = raw.replace(/\D/g, '')
  return digits === '' ? 0 : parseInt(digits, 10)
}
// 금액 입력창엔 천단위 콤마를 붙여서 보여줌(0은 빈칸으로)
function formatMoney(value: number): string {
  return value === 0 ? '' : value.toLocaleString()
}

export default function SubscriptionPlanFormModal({
  isOpen,
  onClose,
  plan,
  onSave,
}: SubscriptionPlanFormModalProps) {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''
  const { data: serviceList = [] } = useServices(userId)
  const activeServices = serviceList.filter((s) => s.is_active)

  const [form, setForm] = useState<SubscriptionPlanInput>(defaultForm)
  // 검색해서 고른 뒤 아직 "서비스 추가"를 안 눌러 확정 전인 후보 — 돋보기로 상세를 확인하고
  // 타입/주기당 횟수(또는 금액)/주기도 여기서 미리 정한 뒤 추가하면 그제서야 오른쪽 목록에 한 줄로 쌓임
  const [candidateServiceId, setCandidateServiceId] = useState<string | undefined>(undefined)
  const [candidateName, setCandidateName] = useState('')
  const [candidateType, setCandidateType] = useState<SubscriptionItemType>('COUNT')
  const [candidateCount, setCandidateCount] = useState(1)
  const [candidateAmount, setCandidateAmount] = useState(0)
  const [candidateCycleUnit, setCandidateCycleUnit] = useState<CycleUnit>('MONTH')
  const [candidateAllowRollover, setCandidateAllowRollover] = useState(false)
  const [candidateRolloverCap, setCandidateRolloverCap] = useState(0)
  const [candidateDetailOpen, setCandidateDetailOpen] = useState(false)
  const [pricePickerOpen, setPricePickerOpen] = useState(false)
  const [customPercent, setCustomPercent] = useState('')

  const resetCandidate = () => {
    setCandidateServiceId(undefined)
    setCandidateName('')
    setCandidateType('COUNT')
    setCandidateCount(1)
    setCandidateAmount(0)
    setCandidateCycleUnit('MONTH')
    setCandidateAllowRollover(false)
    setCandidateRolloverCap(0)
  }

  const [prevPlan, setPrevPlan] = useState(plan)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (plan !== prevPlan || isOpen !== prevIsOpen) {
    setPrevPlan(plan)
    setPrevIsOpen(isOpen)
    if (plan) {
      setForm({
        name: plan.name,
        price: plan.price,
        duration_months: plan.duration_months,
        items: plan.items.map((i) => ({
          service_id: i.service_id,
          // AMOUNT 타입은 서비스가 없어서 service_name이 곧 직접 지은 이름(백엔드가 그렇게 내려줌)
          name: i.type === 'AMOUNT' ? i.service_name : undefined,
          type: i.type,
          count_per_cycle: i.count_per_cycle,
          amount_per_cycle: i.amount_per_cycle,
          cycle_unit: i.cycle_unit,
          allow_rollover: i.allow_rollover,
          rollover_cap_amount: i.rollover_cap_amount,
        })),
        is_active: plan.is_active,
      })
    } else {
      setForm(defaultForm)
    }
    resetCandidate()
  }

  // 이미 추가된 서비스는 검색 후보에서 빼서 같은 서비스가 중복으로 쌓이지 않게 함
  const addedServiceIds = new Set(form.items.map((i) => i.service_id))
  const candidateOptions = activeServices.filter((s) => !addedServiceIds.has(s.service_id))
  const candidateService = serviceList.find((s) => s.service_id === candidateServiceId) ?? null

  // 기존에 저장된 항목(plan.items)의 service_inactive/service_name을 service_id로 찾기 위한
  // 맵 — form.items(입력용 타입)엔 이 정보가 없어서, 원본 응답에서 끌어옴. 이번에 새로 추가한
  // 항목은 활성 서비스 중에서만 고를 수 있어 애초에 해당 없음
  const originalItemByServiceId = new Map(
    (plan?.items ?? []).filter((i) => i.service_id).map((i) => [i.service_id as string, i])
  )

  // 지금 구성한 서비스들을 낱개로 따로따로 샀다면 얼마였을지 — 횟수형은 가격 × 주기당 횟수,
  // 금액형은 주기당 금액을 그대로 다 더한 값(주/월 주기가 섞여 있어도 보정 없이 단순 합산.
  // 판매가 대비 할인폭 가늠용 참고치)
  const configuredValue = form.items.reduce((sum, item) => {
    if (item.type === 'AMOUNT') {
      return sum + (item.amount_per_cycle ?? 0)
    }
    const price = serviceList.find((s) => s.service_id === item.service_id)?.price ?? 0
    return sum + price * (item.count_per_cycle ?? 0)
  }, 0)
  const totalValue = configuredValue * form.duration_months

  const addItem = () => {
    if (candidateType === 'COUNT' && !candidateServiceId) {
      toast.warning('먼저 서비스를 검색해서 선택해주세요')
      return
    }
    if (candidateType === 'AMOUNT' && !candidateName.trim()) {
      toast.warning('이름을 입력해주세요')
      return
    }
    if (candidateType === 'AMOUNT' && candidateAllowRollover && candidateRolloverCap <= 0) {
      toast.warning('이월 한도를 입력해주세요')
      return
    }
    setForm({
      ...form,
      items: [...form.items, {
        service_id: candidateType === 'COUNT' ? candidateServiceId : undefined,
        name: candidateType === 'AMOUNT' ? candidateName.trim() : undefined,
        type: candidateType,
        count_per_cycle: candidateType === 'COUNT' ? Math.max(candidateCount, 1) : undefined,
        amount_per_cycle: candidateType === 'AMOUNT' ? Math.max(candidateAmount, 1) : undefined,
        cycle_unit: candidateCycleUnit,
        allow_rollover: candidateType === 'AMOUNT' && candidateAllowRollover,
        rollover_cap_amount: candidateType === 'AMOUNT' && candidateAllowRollover ? candidateRolloverCap : undefined,
      }],
    })
    resetCandidate()
  }

  const removeItem = (index: number) => {
    setForm({ ...form, items: form.items.filter((_, i) => i !== index) })
  }

  const applyCustomPercent = () => {
    if (customPercent === '') {
      toast.warning('할인율을 입력해주세요')
      return
    }
    const percent = Number(customPercent)
    const price = Math.round(totalValue * (1 - percent / 100))
    setForm({ ...form, price })
    setPricePickerOpen(false)
    setCustomPercent('')
  }

  const handleSave = () => {
    if (!form.name.trim()) {
      toast.error('구독 이름을 입력해주세요.')
      return
    }
    if (form.items.length === 0) {
      toast.error('서비스를 하나 이상 추가해주세요.')
      return
    }
    onSave({ ...form, duration_months: Math.max(form.duration_months, 1) })
  }

  return (
    <>
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={plan ? '구독 상품 상세' : '구독 상품 추가'}
      size="lg"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={onClose}>
            취소
          </button>
          <button className={styles.saveBtn} onClick={handleSave}>
            저장
          </button>
        </>
      }
    >
      <div className={styles.layout}>
        <div className={styles.form}>
          <div className={styles.field}>
            <label className={styles.label}>구독 이름 <span className={styles.required}>*</span></label>
            <input
              className={styles.input}
              type="text"
              placeholder="정기구독권 이름을 입력해주세요."
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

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
            <div className={styles.field}>
              <label className={styles.label}>유효 개월수</label>
              <input
                className={styles.input}
                type="text"
                inputMode="numeric"
                placeholder="유효 개월수를 입력하세요."
                // 입력 중엔 최소 1 강제 없이 자유롭게 비웠다 다시 쓸 수 있게 하고(안 그러면 "1"이
                // 바로 다시 채워져서 지우고 새로 입력하는 게 안 돼서 "12"처럼 앞에 붙어버림),
                // 포커스를 벗어날 때만 최소 1로 보정
                value={form.duration_months === 0 ? '' : String(form.duration_months)}
                onChange={(e) => setForm({ ...form, duration_months: toNumberOrZero(e.target.value) })}
                onBlur={() => setForm((f) => (f.duration_months === 0 ? { ...f, duration_months: 1 } : f))}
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

          {plan?.service_inactive && (
            <p className={styles.serviceInactiveBanner}>
              구성 항목 중 연결된 서비스가 삭제되었거나 비활성화된 게 있어요.
              <br />
              구독 판매를 위해서는 서비스를 먼저 활성화하거나, 해당 항목을 빼거나 다른 서비스로 바꿔주세요.
              <br />
              (이미 이 구독을 가진 고객은 계속 쓸 수 있어요.)
            </p>
          )}

          <div className={styles.field}>
            <label className={styles.label}>타입</label>
            <div className={styles.typeToggle}>
              <button
                type="button"
                className={`${styles.typeBtn} ${candidateType === 'COUNT' ? styles.typeBtnActive : ''}`}
                onClick={() => setCandidateType('COUNT')}
              >
                횟수형
              </button>
              <button
                type="button"
                className={`${styles.typeBtn} ${candidateType === 'AMOUNT' ? styles.typeBtnActive : ''}`}
                onClick={() => setCandidateType('AMOUNT')}
              >
                금액형
              </button>
            </div>
            <span className={styles.helper}>
              {candidateType === 'COUNT'
                ? '특정 서비스에만 쓸 수 있고, 주기마다 남은 횟수가 초기화돼요.'
                : '서비스에 묶이지 않고 아무 시술에나 쓸 수 있는 포인트예요.'}
            </span>
          </div>

          {/* 횟수형/금액형 중 뭘 고르냐에 따라 이 박스 안 내용이 통째로 바뀜 — 하나의 눈에 보이는
              영역으로 묶어서 "여기가 타입 따라 바뀌는 부분"임을 분명히 보여줌 */}
          <div
            className={`${styles.candidateConfigBox} ${
              candidateType === 'AMOUNT'
                ? candidateAllowRollover
                  ? styles.candidateConfigBoxAmountRollover
                  : styles.candidateConfigBoxAmount
                : ''
            }`}
          >
            {candidateType === 'COUNT' ? (
              <>
                <div className={styles.field}>
                  <label className={`${styles.label} ${styles.searchLabelRow}`}>
                    서비스 검색
                    {candidateServiceId && (
                      <button
                        type="button"
                        className={styles.candidateDetailBtn}
                        onClick={() => setCandidateDetailOpen(true)}
                        aria-label="서비스 상세 보기"
                      >
                        <MdSearch size={14} />
                      </button>
                    )}
                  </label>
                  <SearchSelectField
                    label=""
                    placeholder="시술명으로 검색"
                    value={candidateServiceId}
                    options={candidateOptions.map((s) => ({ id: s.service_id, name: s.name }))}
                    onSelect={(id) => setCandidateServiceId(id)}
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label}>주기당 횟수</label>
                  <div className={styles.candidateConfigRow}>
                    <div className={styles.itemCountWrap}>
                      <input
                        className={styles.itemCountInput}
                        type="text"
                        inputMode="numeric"
                        placeholder="횟수"
                        value={candidateCount === 0 ? '' : String(candidateCount)}
                        onChange={(e) => setCandidateCount(toNumberOrZero(e.target.value))}
                        onBlur={() => setCandidateCount((c) => (c === 0 ? 1 : c))}
                      />
                      <span className={styles.itemCountUnit}>회</span>
                    </div>
                    <button
                      type="button"
                      className={`${styles.itemCycleBtn} ${candidateCycleUnit === 'WEEK' ? styles.itemCycleBtnActive : ''}`}
                      onClick={() => setCandidateCycleUnit('WEEK')}
                    >
                      <MdCalendarViewWeek size={18} />
                      주
                    </button>
                    <button
                      type="button"
                      className={`${styles.itemCycleBtn} ${candidateCycleUnit === 'MONTH' ? styles.itemCycleBtnActive : ''}`}
                      onClick={() => setCandidateCycleUnit('MONTH')}
                    >
                      <MdCalendarMonth size={18} />
                      월
                    </button>
                  </div>
                  <span className={styles.helper}>
                    {candidateServiceId && (
                      <>
                        이 서비스는 {cycleLabel[candidateCycleUnit]}마다 {candidateCount}회 이용할 수 있고,
                        <br />
                        {cycleLabel[candidateCycleUnit]}마다 남은 횟수가 초기화돼요(이월 없음).
                      </>
                    )}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className={styles.field}>
                  <label className={styles.label}>서비스명</label>
                  <input
                    className={styles.input}
                    type="text"
                    placeholder="서비스명을 입력하세요."
                    value={candidateName}
                    onChange={(e) => setCandidateName(e.target.value)}
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label}>주기당 금액 (원)</label>
                  <div className={styles.candidateConfigRow}>
                    <div className={styles.itemCountWrap}>
                      <input
                        className={styles.itemCountInput}
                        type="text"
                        inputMode="numeric"
                        placeholder="금액"
                        value={formatMoney(candidateAmount)}
                        onChange={(e) => setCandidateAmount(toNumberOrZero(e.target.value))}
                      />
                    </div>
                    <button
                      type="button"
                      className={`${styles.itemCycleBtn} ${candidateCycleUnit === 'WEEK' ? styles.itemCycleBtnActive : ''}`}
                      onClick={() => setCandidateCycleUnit('WEEK')}
                    >
                      <MdCalendarViewWeek size={18} />
                      주
                    </button>
                    <button
                      type="button"
                      className={`${styles.itemCycleBtn} ${candidateCycleUnit === 'MONTH' ? styles.itemCycleBtnActive : ''}`}
                      onClick={() => setCandidateCycleUnit('MONTH')}
                    >
                      <MdCalendarMonth size={18} />
                      월
                    </button>
                  </div>

                  <div className={styles.toggleRow}>
                    <span className={styles.label}>이월 허용</span>
                    <button
                      type="button"
                      className={`${styles.toggle} ${candidateAllowRollover ? styles.toggleOn : ''}`}
                      onClick={() => setCandidateAllowRollover((v) => !v)}
                    />
                  </div>

                  {candidateAllowRollover ? (
                    <div className={`${styles.itemCountWrap} ${styles.rolloverCapWrap}`}>
                      <input
                        className={styles.itemCountInput}
                        type="text"
                        inputMode="numeric"
                        placeholder="이월 한도 (예: 20,000)"
                        value={formatMoney(candidateRolloverCap)}
                        onChange={(e) => setCandidateRolloverCap(toNumberOrZero(e.target.value))}
                      />
                    </div>
                  ) : null}

                  <span className={styles.helper}>
                    {candidateAllowRollover
                      ? <>{cycleLabel[candidateCycleUnit]}마다 {candidateAmount.toLocaleString()}원이 채워지고, 못 쓴 금액은 최대 {candidateRolloverCap.toLocaleString()}원까지 다음 주기로 이월돼요.</>
                      : <>{cycleLabel[candidateCycleUnit]}마다 {candidateAmount.toLocaleString()}원으로 초기화돼요(이월 없음).</>}
                  </span>
                </div>
              </>
            )}
          </div>

          <button type="button" className={styles.addItemBtn} onClick={addItem}>
            <MdAdd size={16} />
            서비스 추가
          </button>
        </div>

        <div className={styles.lineList}>
          <div className={`${styles.field} ${styles.itemListField}`}>
            <label className={styles.label}>서비스별 구성</label>
            <div className={styles.itemList}>
              {form.items.length === 0 && (
                <span className={styles.itemListEmpty}>왼쪽에서 서비스를 검색해 추가하세요</span>
              )}
              {form.items.map((item, index) => {
                const original = item.service_id ? originalItemByServiceId.get(item.service_id) : undefined
                const serviceName = item.type === 'AMOUNT'
                  ? (item.name ?? '')
                  : (serviceList.find((s) => s.service_id === item.service_id)?.name ?? original?.service_name ?? '알 수 없는 서비스')
                const isServiceInactive = item.type === 'COUNT' && !!original?.service_inactive
                return (
                <div key={index} className={styles.itemRow}>
                  <button
                    type="button"
                    className={styles.itemRemoveBtn}
                    onClick={() => removeItem(index)}
                  >
                    <MdClose size={14} />
                  </button>
                  <span className={styles.itemServiceName}>
                    {serviceName}{isServiceInactive ? ' (종료됨)' : ''}
                  </span>
                  <span className={styles.itemReadonlyCount}>
                    {item.type === 'AMOUNT'
                      ? `${(item.amount_per_cycle ?? 0).toLocaleString()}원 / ${cycleLabel[item.cycle_unit]}${item.allow_rollover ? ` · 이월 ~${(item.rollover_cap_amount ?? 0).toLocaleString()}원` : ''}`
                      : `${item.count_per_cycle}회 / ${cycleLabel[item.cycle_unit]}`}
                  </span>
                </div>
                )
              })}
            </div>
          </div>

          <div className={styles.configuredValueBox}>
            <div className={styles.configuredValueRow}>
              <span className={styles.configuredValueLabel}>예상 구성 서비스 가치 합계 (주기 1회 기준)</span>
              <span className={styles.configuredValueAmount}>{configuredValue.toLocaleString()}원</span>
            </div>
            <div className={styles.configuredValueRowTotal}>
              <span className={styles.configuredValueLabel}>예상 유효기간({form.duration_months}개월) 전체 가치</span>
              <button
                type="button"
                className={styles.configuredValueAmountBtn}
                onClick={() => setPricePickerOpen(true)}
              >
                {totalValue.toLocaleString()}원
              </button>
            </div>
            <span className={styles.configuredValueHint}>금액을 누르면 할인율을 적용해 판매가로 바로 넣을 수 있어요</span>
          </div>
        </div>
      </div>
    </Modal>

    <ServiceFormModal
      isOpen={candidateDetailOpen}
      onClose={() => setCandidateDetailOpen(false)}
      service={candidateService}
      onSave={() => {}}
      readOnly
    />

    <Modal
      isOpen={pricePickerOpen}
      onClose={() => { setPricePickerOpen(false); setCustomPercent('') }}
      title="할인율로 판매가 계산"
      size="sm"
    >
      <div className={styles.percentList}>
        <div className={styles.percentBaseRow}>
          <span className={styles.configuredValueLabel}>예상 유효기간({form.duration_months}개월) 전체 가치</span>
          <span className={styles.configuredValueAmount}>{totalValue.toLocaleString()}원</span>
        </div>

        <div className={styles.customPercentWrap}>
          <input
            className={styles.customPercentInput}
            type="text"
            inputMode="numeric"
            placeholder="직접 입력 (예: 33)"
            value={customPercent}
            onChange={(e) => setCustomPercent(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              // preventDefault 안 하면: 모달이 닫히면서 포커스가 이 모달을 열었던 버튼으로
              // 되돌아가는데, 그 시점에 브라우저의 Enter 기본 동작(포커스된 버튼 클릭)이 뒤늦게
              // 걸려서 그 버튼이 다시 클릭되고 모달이 바로 재오픈되는 버그가 있었음
              e.preventDefault()
              applyCustomPercent()
            }}
          />
          <span className={styles.customPercentUnit}>%</span>
        </div>
        {discountPercents.map((percent) => {
          // 첫 번째 줄(0%)은 직접입력 칸에 값이 있으면 "정가" 대신 그 할인율/결과를 보여줌 —
          // 입력 없으면 그대로 정가(할인 없음) 역할
          const effectivePercent = percent === 0 && customPercent !== '' ? Number(customPercent) : percent
          const price = Math.round(totalValue * (1 - effectivePercent / 100))
          const label = percent === 0
            ? (customPercent !== '' ? `${customPercent}% 할인` : '정가 (할인 없음)')
            : `${percent}% 할인`
          return (
            <button
              key={percent}
              type="button"
              className={styles.percentRow}
              onClick={() => {
                setForm({ ...form, price })
                setPricePickerOpen(false)
              }}
            >
              <span className={styles.percentLabel}>{label}</span>
              <span className={styles.percentAmount}>{price.toLocaleString()}원</span>
            </button>
          )
        })}

        <span className={styles.percentHint}>계산 결과가 소수점이 나오면 반올림해서 원 단위로 보여줘요.</span>
      </div>
    </Modal>
    </>
  )
}
