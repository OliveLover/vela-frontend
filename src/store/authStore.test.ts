import { describe, expect, it } from 'vitest'
import { getActiveShop, hasPermission, hasShopRole, type User } from './authStore.ts'
import type { ShopMembership, ShopPermissions } from '../types/auth.ts'

function permissionsOf(overrides: Partial<Record<keyof ShopPermissions['services']['vela']['permissions'], string[]>> = {}): ShopPermissions {
  return {
    services: {
      vela: {
        permissions: {
          bookings: [],
          customers: [],
          revenue: [],
          staff: [],
          settings: [],
          ...overrides,
        } as ShopPermissions['services']['vela']['permissions'],
      },
    },
  }
}

function shopOf(overrides: Partial<ShopMembership> = {}): ShopMembership {
  return {
    shop_id: 'shop-1',
    shop_name: '테스트샵',
    shop_slug: 'test-shop',
    role: 'STAFF',
    status: 'active',
    permissions: permissionsOf(),
    ...overrides,
  }
}

function userOf(shops: Record<string, ShopMembership>): User {
  return {
    userId: 'user-1',
    email: 'user@vela.test',
    name: '사용자',
    role: 'USER',
    shops,
  }
}

describe('getActiveShop', () => {
  it('status가 active인 매장을 반환한다', () => {
    const shop = shopOf({ status: 'active' })
    const user = userOf({ 'shop-1': shop })

    expect(getActiveShop(user)).toBe(shop)
  })

  it('active 매장이 없으면 undefined를 반환한다', () => {
    const user = userOf({ 'shop-1': shopOf({ status: 'pending' }) })

    expect(getActiveShop(user)).toBeUndefined()
  })

  it('shops가 비어있으면 undefined를 반환한다', () => {
    const user = userOf({})

    expect(getActiveShop(user)).toBeUndefined()
  })
})

describe('hasPermission', () => {
  it('권한 배열에 포함돼 있으면 true', () => {
    const user = userOf({ 'shop-1': shopOf({ permissions: permissionsOf({ bookings: ['read', 'write'] }) }) })

    expect(hasPermission(user, 'shop-1', 'bookings', 'write')).toBe(true)
  })

  it('권한 배열에 없으면 false', () => {
    const user = userOf({ 'shop-1': shopOf({ permissions: permissionsOf({ bookings: ['read'] }) }) })

    expect(hasPermission(user, 'shop-1', 'bookings', 'write')).toBe(false)
  })

  it('아예 소속 안 된 shopId면 false (권한 체크 우회 방지)', () => {
    const user = userOf({ 'shop-1': shopOf({ permissions: permissionsOf({ bookings: ['read', 'write'] }) }) })

    expect(hasPermission(user, 'other-shop', 'bookings', 'read')).toBe(false)
  })
})

describe('hasShopRole', () => {
  it('그 매장에서의 role과 일치하면 true', () => {
    const user = userOf({ 'shop-1': shopOf({ role: 'MANAGER' }) })

    expect(hasShopRole(user, 'shop-1', 'MANAGER')).toBe(true)
  })

  it('role이 다르면 false', () => {
    const user = userOf({ 'shop-1': shopOf({ role: 'STAFF' }) })

    expect(hasShopRole(user, 'shop-1', 'MANAGER')).toBe(false)
  })

  it('소속 안 된 매장이면 false', () => {
    const user = userOf({ 'shop-1': shopOf({ role: 'OWNER' }) })

    expect(hasShopRole(user, 'other-shop', 'OWNER')).toBe(false)
  })
})
