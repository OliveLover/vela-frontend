export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'USER'

export type ShopRole = 'OWNER' | 'MANAGER' | 'STAFF'
export type ShopStatus = 'active' | 'pending' | 'rejected' | 'left'

export type VelaResource = 'bookings' | 'customers' | 'revenue' | 'staff' | 'settings'
export type Permission = 'read' | 'write'

export interface ShopPermissions {
  services: {
    vela: {
      permissions: Record<VelaResource, Permission[]>
    }
  }
}

export interface ShopMembership {
  shop_id: string
  shop_name: string
  shop_slug: string
  role: ShopRole
  status: ShopStatus
  permissions: ShopPermissions
}

export type ShopsMap = Record<string, ShopMembership>
