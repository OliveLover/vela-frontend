export const qk = {
  me: () => ['me'] as const,

  bookings: {
    all: (shopId: string) => ['bookings', shopId] as const,
    list: (shopId: string, date?: string) =>
      ['bookings', shopId, { date }] as const,
    detail: (id: string) => ['bookings', 'detail', id] as const,
  },

  customers: {
    all: (shopId: string) => ['customers', shopId] as const,
    detail: (id: string) => ['customers', 'detail', id] as const,
  },

  services: { all: (shopId: string) => ['services', shopId] as const },
  staff: { all: (shopId: string) => ['staff', shopId] as const },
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
