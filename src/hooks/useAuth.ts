import apiClient from '../api/client.ts'
import { logout, setRefreshToken, setTokens } from '../lib/auth.ts'
import { useAuthStore } from '../store/authStore.ts'
import type { ShopMembership, ShopRole } from '../types/auth.ts'

interface LoginResponseData {
  user_id: string
  name: string
  email: string
  role: ShopRole
  shop_id: string
  shop_name: string
  access_token: string
  refresh_token: string
  picture_url?: string
}

export const useAuth = () => {
  const { setAuth, clearAuth } = useAuthStore()

  const signIn = async (email: string, password: string, shopSlug?: string): Promise<LoginResponseData> => {
    const res = await apiClient.post<{ data: LoginResponseData }>('/auth/login', {
      email,
      password,
      shop_slug: shopSlug,
    })
    const data = res.data.data

    setTokens(data.access_token)
    setRefreshToken(data.refresh_token)

    // 로그인 응답엔 shop_slug가 없음 — 필요해지면 /shops/me에서 보강
    const shopMembership: ShopMembership = {
      shop_id: data.shop_id,
      shop_name: data.shop_name,
      shop_slug: '',
      role: data.role,
      status: 'active',
      permissions: {
        services: {
          vela: {
            permissions: {
              bookings: ['read', 'write'],
              customers: ['read', 'write'],
              revenue: ['read', 'write'],
              staff: ['read', 'write'],
              settings: ['read', 'write'],
            },
          },
        },
      },
    }

    setAuth({
      userId: data.user_id,
      email: data.email,
      name: data.name,
      role: 'USER',
      picture: data.picture_url,
      shops: { [data.shop_id]: shopMembership },
    })

    return data
  }

  const signOut = async () => {
    clearAuth() // authStore 초기화
    await logout() // 토큰 삭제 + /login 이동
  }

  return { signIn, signOut }
}
