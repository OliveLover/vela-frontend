export interface User {
  user_id: string
  name: string
  email: string
  phone: string
  role: 'OWNER' | 'MANAGER' | 'STAFF'
  login_type: 'EMAIL' | 'GOOGLE' | 'GITHUB'
  shop_name?: string
  is_active: boolean
  created_at: string
}

export type UserInput = Omit<User, 'user_id' | 'created_at'>

export const roleLabel: Record<User['role'], string> = {
  OWNER: '관리자',
  MANAGER: '매니저',
  STAFF: '스태프',
}

export const loginTypeLabel: Record<User['login_type'], string> = {
  EMAIL: '이메일',
  GOOGLE: 'Google',
  GITHUB: 'GitHub',
}
