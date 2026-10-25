import apiClient from '../api/client.ts'
import { logout, setRefreshToken, setTokens } from '../lib/auth.ts'
import { useAuthStore } from '../store/authStore.ts'
import type { ShopMembership, ShopRole } from '../types/auth.ts'

interface LoginResponseData {
  shop_user_id: string
  // 사장님 세션에서만 채워짐(/users/me 같은 User 전용 기능에서만 씀) — 직원 세션은 항상 null
  user_id: string | null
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

  // asStaff를 명시적으로 받아서 그대로 백엔드에 전달 — shopSlug 유무로 의도를 추론하지 않음
  // (2026-10-25: 직원 탭인데 매장코드를 안 적은 요청이 사장님 로그인으로 새버리던 모호함 수정)
  const signIn = async (email: string, password: string, asStaff: boolean, shopSlug?: string): Promise<LoginResponseData> => {
    const res = await apiClient.post<{ data: LoginResponseData }>('/auth/login', {
      email,
      password,
      as_staff: asStaff,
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
      // 캐시 키 네임스페이스로만 쓰이는 값이라 user_id(사장님만 있음)가 아니라 항상 존재하는
      // shop_user_id를 그대로 씀(2026-10-24 User/ShopUser 분리)
      userId: data.shop_user_id,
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
