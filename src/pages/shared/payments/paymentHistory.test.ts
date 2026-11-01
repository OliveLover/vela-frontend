import { describe, expect, it } from 'vitest'
import {
  bookingToRow,
  creditTopUpToRow,
  formatAmount,
  membershipToRow,
  mergeByCheckoutId,
  subscriptionToRow,
  type PaymentHistoryRow,
} from './paymentHistory.ts'
import type { Booking } from '../../../features/bookings/types.ts'
import type { CustomerMembershipOverview } from '../../../features/memberships/types.ts'
import type { CustomerSubscriptionOverview } from '../../../features/subscriptions/types.ts'
import type { CreditTopUp } from '../../../features/customers/types.ts'

function bookingOf(overrides: Partial<Booking> = {}): Booking {
  return {
    booking_id: 'booking-1',
    shop_id: 'shop-1',
    date: '2026-11-01',
    start_time: '10:00',
    end_time: '10:30',
    customer_id: 'customer-1',
    customer_name: '고객',
    customer_phone: '010-0000-0000',
    service_name: '커트',
    staff_name: '직원',
    status: 'paid',
    note: '',
    total_amount: 20000,
    discount_amount: 0,
    paid_amount: 20000,
    unpaid_amount: 0,
    ...overrides,
  }
}

function membershipOf(overrides: Partial<CustomerMembershipOverview> = {}): CustomerMembershipOverview {
  return {
    membership_id: 'membership-1',
    customer_id: 'customer-1',
    customer_name: '고객',
    customer_phone: '010-0000-0000',
    name: '토탈회원권',
    type: 'AMOUNT',
    price_paid: 100000,
    purchased_at: '2026-11-01T10:00:00+09:00',
    is_expired: false,
    is_refunded: false,
    ...overrides,
  }
}

function subscriptionOf(overrides: Partial<CustomerSubscriptionOverview> = {}): CustomerSubscriptionOverview {
  return {
    subscription_id: 'subscription-1',
    item_id: 'item-1',
    customer_id: 'customer-1',
    customer_name: '고객',
    customer_phone: '010-0000-0000',
    name: '포인트구독',
    service_name: '포인트',
    type: 'AMOUNT',
    cycle_unit: 'MONTH',
    allow_rollover: false,
    next_refill_at: '2026-12-01T10:00:00+09:00',
    price_paid: 30000,
    purchased_at: '2026-11-01T10:00:00+09:00',
    expires_at: '2027-02-01T10:00:00+09:00',
    is_expired: false,
    is_refunded: false,
    ...overrides,
  }
}

function creditTopUpOf(overrides: Partial<CreditTopUp> = {}): CreditTopUp {
  return {
    transaction_id: 'credit-1',
    customer_id: 'customer-1',
    customer_name: '고객',
    customer_phone: '010-0000-0000',
    amount: 50000,
    balance_after: 50000,
    created_at: '2026-11-01T10:00:00+09:00',
    ...overrides,
  }
}

describe('formatAmount', () => {
  it('0보다 크면 천단위 콤마와 "원"을 붙인다', () => {
    expect(formatAmount(1234567)).toBe('1,234,567원')
  })

  it('0원이면 "-"를 반환한다 (0원도 실제 결제 기록이라 "무료"로 표시하면 안 됨)', () => {
    expect(formatAmount(0)).toBe('-')
  })
})

describe('bookingToRow', () => {
  it('결제수단별 금액을 payments 배열에서 집계한다', () => {
    const booking = bookingOf({
      payments: [
        { payment_id: 'p1', method: 'card', amount: 15000, paid_at: '2026-11-01T10:00:00+09:00' },
        { payment_id: 'p2', method: 'cash', amount: 5000, paid_at: '2026-11-01T10:00:00+09:00' },
        { payment_id: 'p3', method: 'card', amount: 3000, paid_at: '2026-11-01T10:00:00+09:00' },
      ],
    })

    const row = bookingToRow(booking)

    expect(row.card).toBe(18000)
    expect(row.cash).toBe(5000)
    expect(row.transfer).toBe(0)
  })

  it('credit_delta가 음수(적립)면 0으로, 양수(소비)면 그대로 반영한다', () => {
    expect(bookingToRow(bookingOf({ credit_delta: -3000 })).credit).toBe(0)
    expect(bookingToRow(bookingOf({ credit_delta: 3000 })).credit).toBe(3000)
  })

  it('status에 맞는 statusLabel을 붙인다', () => {
    expect(bookingToRow(bookingOf({ status: 'unpaid' })).statusLabel).toBe('미수금')
  })
})

describe('membershipToRow / subscriptionToRow', () => {
  it('is_refunded가 true면 statusLabel이 "환불"로 바뀐다', () => {
    const row = membershipToRow(membershipOf({ is_refunded: true }))

    expect(row.statusLabel).toBe('환불')
    expect(row.statusVariant).toBe('danger')
  })

  it('is_refunded가 false면 statusLabel이 "구매"다', () => {
    const row = subscriptionToRow(subscriptionOf({ is_refunded: false }))

    expect(row.statusLabel).toBe('구매')
    expect(row.statusVariant).toBe('success')
  })

  it('결제수단이 섞여서 payment_method가 없으면 card/cash/transfer 전부 0이다', () => {
    const row = membershipToRow(membershipOf({ payment_method: undefined, price_paid: 100000 }))

    expect(row.card).toBe(0)
    expect(row.cash).toBe(0)
    expect(row.transfer).toBe(0)
  })
})

describe('mergeByCheckoutId', () => {
  it('checkoutId가 없는 행은 그대로(단독) 통과한다', () => {
    const rows = [bookingToRow(bookingOf({ checkout_id: undefined }))]

    expect(mergeByCheckoutId(rows)).toEqual(rows)
  })

  it('같은 checkoutId가 1개뿐이면 합치지 않고 그대로 통과한다', () => {
    const rows = [bookingToRow(bookingOf({ checkout_id: 'checkout-1' }))]

    const result = mergeByCheckoutId(rows)

    expect(result).toHaveLength(1)
    expect(result[0].kind).toBe('booking')
  })

  it('같은 checkoutId가 2개 이상이면 합성 checkout 행으로 합치고 금액을 전부 더한다', () => {
    const rows: PaymentHistoryRow[] = [
      bookingToRow(bookingOf({ checkout_id: 'checkout-1', payments: [{ payment_id: 'p1', method: 'card', amount: 20000, paid_at: '2026-11-01T10:00:00+09:00' }] })),
      membershipToRow(membershipOf({ checkout_id: 'checkout-1', payment_method: 'card', price_paid: 100000 })),
    ]

    const result = mergeByCheckoutId(rows)

    expect(result).toHaveLength(1)
    expect(result[0].kind).toBe('checkout')
    expect(result[0].card).toBe(120000)
    expect(result[0].checkoutGroupRows).toHaveLength(2)
  })

  it('합쳐진 itemName이 종류별 개수를 표시한다', () => {
    const rows: PaymentHistoryRow[] = [
      bookingToRow(bookingOf({ checkout_id: 'checkout-1' })),
      bookingToRow(bookingOf({ booking_id: 'booking-2', checkout_id: 'checkout-1' })),
      membershipToRow(membershipOf({ checkout_id: 'checkout-1' })),
    ]

    const result = mergeByCheckoutId(rows)

    expect(result[0].itemName).toBe('서비스 2개 + 회원권 1개')
  })
})

describe('creditTopUpToRow', () => {
  it('statusLabel은 항상 "충전"이다', () => {
    expect(creditTopUpToRow(creditTopUpOf()).statusLabel).toBe('충전')
  })
})
