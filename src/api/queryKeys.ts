export const qk = {
  me: () => ['me'] as const,

  bookings: {
    all: (shopId: string) => ['bookings', shopId] as const,
    list: (shopId: string, from: string, to: string) =>
      ['bookings', shopId, { from, to }] as const,
    detail: (id: string) => ['bookings', 'detail', id] as const,
  },

  customers: {
    all: (userId: string) => ['customers', userId] as const,
    list: (userId: string, search?: string, isBlacklisted?: boolean) =>
      ['customers', userId, { search, isBlacklisted }] as const,
    detail: (id: string) => ['customers', 'detail', id] as const,
    histories: (customerId: string) => ['customers', 'histories', customerId] as const,
    payments: (customerId: string) => ['customers', 'payments', customerId] as const,
  },

  services: { all: (userId: string) => ['services', userId] as const },
  staff: { all: (userId: string) => ['staff', userId] as const },
  settings: { all: (userId: string) => ['settings', userId] as const },
  staffVacations: { all: (userId: string) => ['staffVacations', userId] as const },
  revenues: {
    summary: (shopId: string, period?: string) =>
      ['revenues', shopId, { period }] as const,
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
