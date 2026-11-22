export const qk = {
  me: () => ['me'] as const,
  // 직원(/staff/me) 전용 — OWNER의 /users/me와 별개 캐시(2026-10-24 User/ShopUser 분리)
  staffMe: () => ['staff-me'] as const,
  avatarPresets: () => ['account', 'avatar-presets'] as const,
  staffAvatarPresets: () => ['staff-me', 'avatar-presets'] as const,
  dashboard: (userId: string, granularity: string, date: string) => ['dashboard', userId, granularity, date] as const,
  dashboardYearlyRevenue: (userId: string, year: number) => ['dashboard', 'yearly-revenue', userId, year] as const,
  dashboardRange: (userId: string, from: string, to: string) => ['dashboard', 'range', userId, from, to] as const,
  staffDashboard: (userId: string) => ['dashboard', 'staff', userId] as const,

  bookings: {
    all: (shopId: string) => ['bookings', shopId] as const,
    list: (shopId: string, from: string, to: string) =>
      ['bookings', shopId, { from, to }] as const,
    detail: (id: string) => ['bookings', 'detail', id] as const,
    paymentHistory: (bookingId: string) => ['bookings', 'payments', bookingId] as const,
    refunds: (bookingId: string) => ['bookings', 'refunds', bookingId] as const,
    groupPaymentHistory: (groupId: string) => ['booking-groups', 'payments', groupId] as const,
    groupRefunds: (groupId: string) => ['booking-groups', 'refunds', groupId] as const,
    groupPhotos: (groupId: string) => ['booking-groups', 'photos', groupId] as const,
    history: (shopId: string) => ['bookings', 'history', shopId] as const,
    paymentHistoryAll: (shopId: string) => ['bookings', 'payment-history', shopId] as const,
    photoGallery: (shopId: string) => ['bookings', 'photo-gallery', shopId] as const,
  },

  consultations: {
    all: (shopId: string) => ['consultations', shopId] as const,
    list: (shopId: string, from: string, to: string) =>
      ['consultations', shopId, { from, to }] as const,
  },

  customers: {
    all: (userId: string) => ['customers', userId] as const,
    detail: (id: string) => ['customers', 'detail', id] as const,
    payments: (customerId: string) => ['customers', 'payments', customerId] as const,
    bookings: (customerId: string) => ['customers', 'bookings', customerId] as const,
    memberships: (customerId: string) => ['customers', 'memberships', customerId] as const,
    membershipTransactions: (membershipId: string) =>
      ['customers', 'membershipTransactions', membershipId] as const,
    customerSubscriptions: (customerId: string) => ['customers', 'customerSubscriptions', customerId] as const,
    customerSubscriptionTransactions: (subscriptionId: string, itemId: string) =>
      ['customers', 'customerSubscriptionTransactions', subscriptionId, itemId] as const,
  },

  services: { all: (userId: string) => ['services', userId] as const },
  membershipPlans: { all: (userId: string) => ['membershipPlans', userId] as const },
  allCustomerMemberships: {
    all: (userId: string) => ['allCustomerMemberships', userId] as const,
    refunds: (membershipId: string) => ['allCustomerMemberships', 'refunds', membershipId] as const,
  },
  // 주의: qk.subscriptions/qk.plans는 SaaS 과금(매장이 구독하는 요금제, admin 영역)이라 이름이 겹침 —
  // 이건 매장이 "고객"에게 파는 정기구독 상품이라 subscriptionPlans로 구분
  subscriptionPlans: { all: (userId: string) => ['subscriptionPlans', userId] as const },
  allCustomerSubscriptions: {
    all: (userId: string) => ['allCustomerSubscriptions', userId] as const,
    refunds: (subscriptionId: string) => ['allCustomerSubscriptions', 'refunds', subscriptionId] as const,
  },
  allCreditTopUps: { all: (userId: string) => ['allCreditTopUps', userId] as const },
  staff: {
    all: (userId: string) => ['staff', userId] as const,
    bookable: (userId: string) => ['staff', 'bookable', userId] as const,
  },
  settings: { all: (userId: string) => ['settings', userId] as const },
  maintenance: () => ['maintenance'] as const,
  changelog: { all: () => ['changelog'] as const },
  tutorials: {
    byRoute: (routePath: string) => ['tutorials', routePath] as const,
    all: () => ['tutorials', 'all'] as const,
  },

  plans: {
    all: () => ['plans'] as const,
    list: (page: number, size: number, name?: string, isActive?: boolean) =>
      ['plans', { page, size, name, isActive }] as const,
  },
  shops: {
    all: () => ['shops'] as const,
    list: (page: number, size: number, name?: string, isActive?: boolean) =>
      ['shops', { page, size, name, isActive }] as const,
    staff: (shopId: string) => ['shops', shopId, 'staff'] as const,
  },
  subscriptions: {
    all: () => ['subscriptions'] as const,
    list: (page: number, size: number, shopName?: string, status?: string) =>
      ['subscriptions', { page, size, shopName, status }] as const,
    histories: (id: string) => ['subscriptions', 'histories', id] as const,
  },
  users: {
    all: () => ['users'] as const,
    list: (page: number, size: number, search?: string, role?: string, isActive?: boolean) =>
      ['users', { page, size, search, role, isActive }] as const,
  },
} as const
