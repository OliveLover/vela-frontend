import apiClient from '../../../api/client.ts'
import type { PendingInvite, StaffMember } from '../types.ts'

const USE_MOCK = true

let mockStaff: StaffMember[] = [
  {
    user_id: '1',
    shop_id: 'shop-1',
    name: '김매니저',
    email: 'manager@example.com',
    role: 'MANAGER',
    is_active: true,
    joined_at: '2025-01-01',
  },
  {
    user_id: '2',
    shop_id: 'shop-1',
    name: '이스태프',
    email: 'staff1@example.com',
    role: 'STAFF',
    is_active: true,
    joined_at: '2025-02-01',
  },
  {
    user_id: '3',
    shop_id: 'shop-1',
    name: '박스태프',
    email: 'staff2@example.com',
    role: 'STAFF',
    is_active: false,
    left_at: '2026-04-01',
    joined_at: '2025-03-01',
  },
]

let mockPending: PendingInvite[] = [
  {
    invite_id: 'i1',
    shop_id: 'shop-1',
    name: '최지원',
    email: 'choi@example.com',
    requested_at: '2026-05-24',
  },
  {
    invite_id: 'i2',
    shop_id: 'shop-1',
    name: '정민수',
    email: 'jung@example.com',
    requested_at: '2026-05-25',
  },
]

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms))

// 스태프 목록
export async function getStaff(shopId: string): Promise<StaffMember[]> {
  if (USE_MOCK) {
    await delay()
    return mockStaff.filter((s) => s.shop_id === shopId)
  }
  const { data } = await apiClient.get<StaffMember[]>('/staff', {
    params: { shop_id: shopId },
  })
  return data
}

// 승인 대기 목록
export async function getPendingInvites(
  shopId: string
): Promise<PendingInvite[]> {
  if (USE_MOCK) {
    await delay()
    return mockPending.filter((p) => p.shop_id === shopId)
  }
  const { data } = await apiClient.get<PendingInvite[]>('/staff/invites', {
    params: { shop_id: shopId },
  })
  return data
}

// 역할/활성 수정
export async function updateStaff(
  userId: string,
  patch: Partial<StaffMember>
): Promise<StaffMember> {
  if (USE_MOCK) {
    await delay()
    mockStaff = mockStaff.map((s) =>
      s.user_id === userId ? { ...s, ...patch } : s
    )
    return mockStaff.find((s) => s.user_id === userId)!
  }
  const { data } = await apiClient.patch<StaffMember>(`/staff/${userId}`, patch)
  return data
}

// 퇴사 처리
export async function resignStaff(userId: string): Promise<void> {
  if (USE_MOCK) {
    await delay()
    mockStaff = mockStaff.map((s) =>
      s.user_id === userId
        ? {
            ...s,
            is_active: false,
            left_at: new Date().toISOString().split('T')[0],
          }
        : s
    )
    return
  }
  await apiClient.post(`/staff/${userId}/resign`)
}

// 초대 승인 → 스태프로 편입
export async function approveInvite(inviteId: string): Promise<void> {
  if (USE_MOCK) {
    await delay()
    const invite = mockPending.find((p) => p.invite_id === inviteId)
    if (invite) {
      mockStaff = [
        ...mockStaff,
        {
          user_id: String(Date.now()),
          shop_id: invite.shop_id,
          name: invite.name,
          email: invite.email,
          role: 'STAFF',
          is_active: true,
          joined_at: new Date().toISOString().split('T')[0],
        },
      ]
      mockPending = mockPending.filter((p) => p.invite_id !== inviteId)
    }
    return
  }
  await apiClient.post(`/staff/invites/${inviteId}/approve`)
}

// 초대 거절
export async function rejectInvite(inviteId: string): Promise<void> {
  if (USE_MOCK) {
    await delay()
    mockPending = mockPending.filter((p) => p.invite_id !== inviteId)
    return
  }
  await apiClient.post(`/staff/invites/${inviteId}/reject`)
}
