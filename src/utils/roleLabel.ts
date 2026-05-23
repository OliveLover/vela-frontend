import type { Role } from '../types/auth.ts'

export const roleLabel: Record<Role, string> = {
  SUPER_ADMIN: '운영자',
  BRAND_OWNER: '관리자',
  MANAGER: '매니저',
  STAFF: '스태프',
}
