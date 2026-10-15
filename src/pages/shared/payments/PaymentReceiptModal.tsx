import { useState } from 'react'
import { MdAccountBalance, MdAttachMoney, MdClose, MdCreditCard, MdSearch } from 'react-icons/md'
import type { IconType } from 'react-icons'
import Modal from '../../../components/ui/modal/Modal.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import DeleteConfirmInput from '../../../components/ui/deleteConfirmInput/DeleteConfirmInput.tsx'
import { useBookingRefunds, useRefundBooking } from '../../../features/bookings/api/useBookings.ts'
import { useBookingGroupRefunds, useRefundBookingGroup } from '../../../features/bookings/api/useBookingGroups.ts'
import type { PaymentMethod } from '../../../features/bookings/types.ts'
import { useMembershipRefunds, useRefundMembership } from '../../../features/memberships/api/useMemberships.ts'
import { useRefundSubscription, useSubscriptionRefunds } from '../../../features/subscriptions/api/useSubscriptions.ts'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import type { PaymentHistoryRow } from './paymentHistory.ts'
import styles from './PaymentReceiptModal.module.css'

interface PaymentReceiptModalProps {
  isOpen: boolean
  onClose: () => void
  row: PaymentHistoryRow | null
  shopId: string
  // 'checkout' 합성 행을 열었을 때, 그 안의 한 항목을 눌러 그 항목의 단일 영수증으로 전환할 때 씀
  onSelectSubRow?: (row: PaymentHistoryRow) => void
}

const kindLabel: Record<PaymentHistoryRow['kind'], string> = {
  booking: '예약',
  membership: '회원권 구매',
  subscription: '정기구독 구매',
  credit: '선결제 충전',
  checkout: '수납 묶음',
}

const MAX_REFUND_LINES = 5

const paymentMethods: { value: PaymentMethod; label: string; icon: IconType }[] = [
  { value: 'card', label: '카드', icon: MdCreditCard },
  { value: 'cash', label: '현금', icon: MdAttachMoney },
  { value: 'transfer', label: '계좌이체', icon: MdAccountBalance },
]

interface RefundLine {
  id: string
  method: PaymentMethod
  amount: string
}

function stripToDigits(value: string): string {
  return value.replace(/[^\d]/g, '')
}
function formatDisplay(raw: string): string {
  if (raw === '') return ''
  return Number(raw).toLocaleString()
}

// 수납 이력은 지난 기록을 "확인"만 하는 영수증이라 대부분 수정 기능 없음(조정은 각 도메인
// 화면에서) — 환불만 예외로 여기서 바로 처리(2026-10-10, 수납 이력에서 트리거하기로 확정됨)
export default function PaymentReceiptModal({ isOpen, onClose, row, shopId, onSelectSubRow }: PaymentReceiptModalProps) {
  const { user } = useAuthStore()
  const canManage = user ? getActiveShop(user)?.role !== 'STAFF' : false
  const userId = user?.userId ?? ''

  const [confirmRefund, setConfirmRefund] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [refundLines, setRefundLines] = useState<RefundLine[]>([])
  const [creditRefundAmount, setCreditRefundAmount] = useState('0')

  const isRefunded = row?.statusLabel === '환불'
  const isGroupRow = row?.isGroupRow ?? false
  // 그룹은 "서비스 하나만 부분 환불"이 아니라 그룹 전체를 한 번에 환불함(2026-10-11) — 결제가
  // 그룹 단위로 안 쪼개져 저장되는 것과 같은 이유로, 환불도 그룹 단위 전용 API를 씀. 회원권/구독도
  // 각자 자기 환불 API를 씀(2026-10-14) — 'checkout' 합성 행 자체는 일괄 환불 개념이 없어서 제외
  const canRefund =
    !isRefunded &&
    ((row?.kind === 'booking' && (isGroupRow ? !!row.groupId : !!row.bookingId)) ||
      (row?.kind === 'membership' && !!row.membershipId) ||
      (row?.kind === 'subscription' && !!row.subscriptionId))
  const refundMut = useRefundBooking(shopId)
  const refundGroupMut = useRefundBookingGroup(shopId)
  const refundMembershipMut = useRefundMembership(userId)
  const refundSubscriptionMut = useRefundSubscription(userId)
  const refundsQuery = useBookingRefunds(isRefunded && row?.kind === 'booking' && !isGroupRow ? row?.bookingId : undefined)
  const groupRefundsQuery = useBookingGroupRefunds(isRefunded && row?.kind === 'booking' && isGroupRow ? row?.groupId : undefined)
  const membershipRefundsQuery = useMembershipRefunds(isRefunded && row?.kind === 'membership' ? row?.membershipId : undefined)
  const subscriptionRefundsQuery = useSubscriptionRefunds(isRefunded && row?.kind === 'subscription' ? row?.subscriptionId : undefined)
  const refunds =
    row?.kind === 'membership' ? membershipRefundsQuery.data :
    row?.kind === 'subscription' ? subscriptionRefundsQuery.data :
    isGroupRow ? groupRefundsQuery.data : refundsQuery.data
  const refundPending =
    row?.kind === 'membership' ? refundMembershipMut.isPending :
    row?.kind === 'subscription' ? refundSubscriptionMut.isPending :
    isGroupRow ? refundGroupMut.isPending : refundMut.isPending

  // 모달이 꺼지는(백드롭 클릭/X/ESC 전부 Modal이 이 콜백 하나로 모아줌) 모든 경로에서
  // 확인 단계 상태를 같이 정리 — effect로 isOpen을 감시하는 대신 닫히는 이벤트에서 직접 리셋
  const handleClose = () => {
    setConfirmRefund(false)
    setConfirmText('')
    setRefundLines([])
    onClose()
  }

  if (!row) return null

  const lines: { label: string; amount: number }[] = [
    { label: '카드', amount: row.card },
    { label: '현금', amount: row.cash },
    { label: '계좌이체', amount: row.transfer },
    { label: '선결제 차감', amount: row.credit },
    { label: '회원권 차감', amount: row.membershipAmount },
    { label: '구독 차감', amount: row.subscriptionAmount },
  ].filter((l) => l.amount > 0)

  const total = row.card + row.cash + row.transfer + row.credit + row.membershipAmount + row.subscriptionAmount

  // 실제로 카드/현금/계좌이체로 받은 돈의 합 — 환불 줄 합계가 이걸 넘을 수 없음(크레딧은 별개)
  const maxMoneyRefund = row.card + row.cash + row.transfer
  const refundLinesTotal = refundLines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0)
  const remainingToRefund = Math.max(maxMoneyRefund - refundLinesTotal, 0)

  const openConfirm = () => {
    // 아무것도 미리 안 채움 — 직원이 버튼을 직접 눌러서 어느 수단으로 얼마를 돌려줄지 전부
    // 선택하게 함(자동으로 전액 잡아주면 실수로 그대로 확인 눌러버릴 위험이 있음)
    setRefundLines([])
    setCreditRefundAmount('0')
    setConfirmRefund(true)
  }

  const addRefundLine = (method: PaymentMethod) => {
    if (refundLines.length >= MAX_REFUND_LINES) return
    setRefundLines((prev) => [
      ...prev,
      { id: crypto.randomUUID(), method, amount: remainingToRefund > 0 ? String(remainingToRefund) : '' },
    ])
  }
  const removeRefundLine = (id: string) => setRefundLines((prev) => prev.filter((l) => l.id !== id))
  // 입력 중에 숫자를 강제로 깎지 않음(타이핑하다 줄을 재배분하는 중일 수도 있어서) — 합계가
  // 실제로 받은 금액을 넘으면 아래 경고 문구 + '환불 확인' 비활성화로만 막음(백엔드도 최종 거부함)
  const updateRefundLineAmount = (id: string, value: string) => {
    const digits = stripToDigits(value)
    setRefundLines((prev) => prev.map((l) => (l.id === id ? { ...l, amount: digits } : l)))
  }

  const handleRefund = () => {
    const req = {
      refunds: refundLines
        .filter((l) => (Number(l.amount) || 0) > 0)
        .map((l) => ({ method: l.method, amount: Number(l.amount) || 0 })),
      credit_refund_amount: Number(creditRefundAmount) || 0,
    }
    if (row.kind === 'membership') {
      if (!row.membershipId) return
      refundMembershipMut.mutate({ membershipId: row.membershipId, req }, { onSuccess: handleClose })
      return
    }
    if (row.kind === 'subscription') {
      if (!row.subscriptionId) return
      refundSubscriptionMut.mutate({ subscriptionId: row.subscriptionId, req }, { onSuccess: handleClose })
      return
    }
    if (isGroupRow) {
      if (!row.groupId) return
      refundGroupMut.mutate({ groupId: row.groupId, req }, { onSuccess: handleClose })
      return
    }
    if (!row.bookingId) return
    refundMut.mutate({ id: row.bookingId, req }, { onSuccess: handleClose })
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="수납 영수증"
      size="sm"
      footer={
        confirmRefund ? (
          <>
            <button className={styles.closeBtn} onClick={() => { setConfirmRefund(false); setConfirmText('') }}>
              취소
            </button>
            <button
              className={styles.confirmDeleteBtn}
              disabled={
                confirmText.trim() !== '환불' ||
                refundPending ||
                refundLinesTotal > maxMoneyRefund ||
                (Number(creditRefundAmount) || 0) > row.credit
              }
              onClick={handleRefund}
            >
              환불 확인
            </button>
          </>
        ) : (
          <>
            {canManage && canRefund && (
              <button className={styles.refundBtn} onClick={openConfirm}>
                환불 처리
              </button>
            )}
            <div style={{ flex: 1 }} />
            <button className={styles.closeBtn} onClick={handleClose}>닫기</button>
          </>
        )
      }
    >
      {confirmRefund ? (
        <div className={styles.confirmBox}>
          <p className={styles.confirmText}>
            <strong>{row.customerName}</strong>님의 {row.itemName} 결제를 환불합니다.
            <br />얼마를 어느 수단으로 돌려줄지 직접 입력해 주세요.
            <br /><strong>환불은 되돌릴 수 없습니다.</strong>
          </p>

          <div className={styles.infoBox}>
            {lines.map((l) => (
              <div key={l.label} className={styles.infoRow}>
                <span className={styles.infoLabel}>{l.label} (수납 내역)</span>
                <span className={styles.infoValue}>{l.amount.toLocaleString()}원</span>
              </div>
            ))}
          </div>

          <div className={styles.field}>
            <label className={styles.label}>카드/현금/계좌이체 환불</label>
            <div className={styles.methodGrid}>
              {paymentMethods.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  className={`${styles.methodBtn} ${refundLines.length >= MAX_REFUND_LINES ? styles.methodBtnDisabled : ''}`}
                  onClick={() => addRefundLine(m.value)}
                >
                  <m.icon size={16} />
                  {m.label}
                </button>
              ))}
            </div>
            <span className={styles.helper}>
              실제로 받은 금액은 최대 {maxMoneyRefund.toLocaleString()}원이에요. 나눠 돌려주려면 버튼을 여러 번 누르세요.
            </span>
            <div className={styles.lineBox}>
              {refundLines.length === 0 ? (
                <span className={styles.lineEmpty}>위에서 결제 방법을 눌러 환불 줄을 추가하세요</span>
              ) : (
                refundLines.map((line) => {
                  const method = paymentMethods.find((m) => m.value === line.method)
                  return (
                    <div key={line.id} className={styles.lineRow}>
                      <button type="button" className={styles.lineRemoveBtn} onClick={() => removeRefundLine(line.id)}>
                        <MdClose size={14} />
                      </button>
                      {method && <method.icon size={16} className={styles.lineMethodIcon} />}
                      <span className={styles.lineMethod}>{method?.label}</span>
                      <div className={styles.lineAmountWrap}>
                        <input
                          className={styles.lineInput}
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={formatDisplay(line.amount)}
                          onChange={(e) => updateRefundLineAmount(line.id, e.target.value)}
                        />
                        <span className={styles.lineUnit}>원</span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
            {refundLinesTotal > maxMoneyRefund && (
              <span className={styles.helper} style={{ color: 'var(--color-danger)' }}>
                환불 금액 합계가 실제로 받은 금액({maxMoneyRefund.toLocaleString()}원)보다 많아요.
              </span>
            )}
          </div>

          {row.credit > 0 && (
            <div className={styles.field}>
              <label className={styles.label}>선결제 잔액으로 돌려줄 금액</label>
              <div className={styles.inputUnitWrap}>
                <input
                  className={styles.input}
                  type="text"
                  inputMode="numeric"
                  value={formatDisplay(creditRefundAmount)}
                  onChange={(e) => setCreditRefundAmount(stripToDigits(e.target.value))}
                />
                <span className={styles.inputUnit}>원</span>
              </div>
              <span className={styles.helper}>이 결제가 썼던 선결제 잔액은 최대 {row.credit.toLocaleString()}원이에요. 0으로 두면 고객에게 안 돌려줍니다.</span>
              {(Number(creditRefundAmount) || 0) > row.credit && (
                <span className={styles.helper} style={{ color: 'var(--color-danger)' }}>
                  선결제 환불액이 이 결제가 썼던 선결제 잔액({row.credit.toLocaleString()}원)보다 많아요.
                </span>
              )}
            </div>
          )}
          <DeleteConfirmInput expected="환불" value={confirmText} onChange={setConfirmText} />
        </div>
      ) : row.kind === 'checkout' ? (
      <div className={styles.receipt}>
        <div className={styles.infoBox}>
          {row.receiptNumber && (
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>수납번호</span>
              <span className={styles.infoValue}>{row.receiptNumber}</span>
            </div>
          )}
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>고객</span>
            <span className={styles.infoValue}>{row.customerName}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>전화번호</span>
            <span className={styles.infoValue}>{row.customerPhone}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>일시</span>
            <span className={styles.infoValue}>{row.timeLabel}</span>
          </div>
        </div>

        <hr className={styles.divider} />

        <div className={styles.lineList}>
          <span className={styles.infoLabel}>한 번에 묶여 결제된 항목 — 눌러서 각각 상세/환불을 볼 수 있어요</span>
          {(row.checkoutGroupRows ?? []).map((sub) => {
            const subTotal = sub.card + sub.cash + sub.transfer + sub.credit + sub.membershipAmount + sub.subscriptionAmount
            return (
              <button
                key={sub.id}
                type="button"
                className={styles.checkoutSubRow}
                onClick={() => onSelectSubRow?.(sub)}
              >
                <span className={styles.lineLabel}>
                  {kindLabel[sub.kind]} · {sub.itemName}
                  {sub.statusLabel === '환불' ? ' (환불됨)' : ''}
                  {' · '}
                  <span className={styles.lineValue}>{subTotal.toLocaleString()}원</span>
                </span>
                <MdSearch size={16} />
              </button>
            )
          })}
        </div>

        <hr className={styles.divider} />

        <div className={styles.totalRow}>
          <span>합계</span>
          <span>{total.toLocaleString()}원</span>
        </div>
      </div>
      ) : (
      <div className={styles.receipt}>
        <div className={styles.infoBox}>
          {row.receiptNumber && (
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>수납번호</span>
              <span className={styles.infoValue}>{row.receiptNumber}</span>
            </div>
          )}
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>고객</span>
            <span className={styles.infoValue}>{row.customerName}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>전화번호</span>
            <span className={styles.infoValue}>{row.customerPhone}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>구분</span>
            <StatusBadge label={kindLabel[row.kind]} variant={row.kind === 'booking' ? 'info' : 'teal'} />
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>항목</span>
            <span className={styles.infoValue}>{row.itemName}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>일시</span>
            <span className={styles.infoValue}>{row.timeLabel}</span>
          </div>
          {row.staffName && (
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>담당직원</span>
              <span className={styles.infoValue}>{row.staffName}</span>
            </div>
          )}
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>상태</span>
            <StatusBadge label={row.statusLabel} variant={row.statusVariant} />
          </div>
        </div>

        <hr className={styles.divider} />

        <div className={styles.lineList}>
          {lines.length === 0 ? (
            <div className={styles.lineRow}>
              <span className={styles.lineLabel}>결제 내역 없음</span>
            </div>
          ) : (
            lines.map((l) => (
              <div key={l.label} className={styles.lineRow}>
                <span className={styles.lineLabel}>{l.label}</span>
                <span className={styles.lineValue}>{l.amount.toLocaleString()}원</span>
              </div>
            ))
          )}
          {row.discount > 0 && (
            <div className={styles.lineRow}>
              <span className={styles.lineLabel}>할인</span>
              <span className={styles.lineValueMinus}>-{row.discount.toLocaleString()}원</span>
            </div>
          )}
        </div>

        <hr className={styles.divider} />

        <div className={styles.totalRow}>
          <span>합계</span>
          <span>{total.toLocaleString()}원</span>
        </div>

        {isRefunded && (refunds?.length ?? 0) > 0 && (
          <>
            <hr className={styles.divider} />
            <div className={styles.lineList}>
              <span className={styles.infoLabel}>환불 내역</span>
              {refunds!.map((r) => (
                <div key={r.refund_id} className={styles.lineRow}>
                  <span className={styles.lineLabel}>
                    {r.method === 'card' ? '카드' : r.method === 'cash' ? '현금' : '계좌이체'} 환불
                    {r.refunded_by_name ? ` · ${r.refunded_by_name}` : ''}
                  </span>
                  <span className={styles.lineValueMinus}>-{r.amount.toLocaleString()}원</span>
                </div>
              ))}
            </div>
          </>
        )}

        {row.kind === 'booking' && row.note && (
          <div className={styles.memoBox}>
            <div className={styles.memoLabel}>예약 메모</div>
            <div className={styles.memoText}>{row.note}</div>
          </div>
        )}
      </div>
      )}
    </Modal>
  )
}
