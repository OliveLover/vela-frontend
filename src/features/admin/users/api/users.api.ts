import apiClient from '../../../../api/client.ts'
import type { PaginatedUsers } from '../types.ts'
import type { Role } from '../../../../types/auth.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getUsers(
  page = 0,
  size = 20,
  search?: string,
  role?: string,
  isActive?: boolean,
): Promise<PaginatedUsers> {
  const { data } = await apiClient.get<ApiResponse<PaginatedUsers>>('/admin/users', {
    params: {
      page,
      size,
      ...(search ? { search } : {}),
      ...(role ? { role } : {}),
      ...(isActive !== undefined ? { is_active: isActive } : {}),
    },
  })
  return data.data
}

export async function updateUserRole(id: string, role: Role): Promise<void> {
  await apiClient.patch(`/admin/users/${id}/role`, { role })
}

export async function updateUserStatus(id: string, isActive: boolean): Promise<void> {
  await apiClient.patch(`/admin/users/${id}/status`, { is_active: isActive })
}
