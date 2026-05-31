import apiClient from '../../../../api/client.ts'
import type { User, UserInput } from '../types.ts'

const USE_MOCK = true

let mockUsers: User[] = [
  {
    user_id: '1',
    name: '김철수',
    email: 'kim@example.com',
    phone: '010-1234-5678',
    role: 'OWNER',
    login_type: 'EMAIL',
    shop_name: '헤어샵 강남',
    is_active: true,
    created_at: '2025-01-01',
  },
  {
    user_id: '2',
    name: '이영희',
    email: 'lee@example.com',
    phone: '010-2345-6789',
    role: 'MANAGER',
    login_type: 'GOOGLE',
    shop_name: '뷰티살롱',
    is_active: true,
    created_at: '2025-02-01',
  },
  {
    user_id: '3',
    name: '박민준',
    email: 'park@example.com',
    phone: '010-3456-7890',
    role: 'STAFF',
    login_type: 'GITHUB',
    shop_name: '네일아트',
    is_active: false,
    created_at: '2025-03-01',
  },
]

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms))

export async function getUsers(): Promise<User[]> {
  if (USE_MOCK) {
    await delay()
    return mockUsers
  }
  const { data } = await apiClient.get<User[]>('/users')
  return data
}

export async function createUser(input: UserInput): Promise<User> {
  if (USE_MOCK) {
    await delay()
    const created: User = {
      ...input,
      user_id: String(Date.now()),
      created_at: new Date().toISOString(),
    }
    mockUsers = [...mockUsers, created]
    return created
  }
  const { data } = await apiClient.post<User>('/users', input)
  return data
}

export async function updateUser(
  id: string,
  patch: Partial<User>
): Promise<User> {
  if (USE_MOCK) {
    await delay()
    mockUsers = mockUsers.map((u) =>
      u.user_id === id ? { ...u, ...patch } : u
    )
    return mockUsers.find((u) => u.user_id === id)!
  }
  const { data } = await apiClient.patch<User>(`/users/${id}`, patch)
  return data
}

export async function deleteUser(id: string): Promise<void> {
  if (USE_MOCK) {
    await delay()
    mockUsers = mockUsers.filter((u) => u.user_id !== id)
    return
  }
  await apiClient.delete(`/users/${id}`)
}
