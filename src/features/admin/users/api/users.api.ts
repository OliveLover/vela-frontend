import apiClient from '../../../../api/client.ts'
import type { AdminUserRole, PaginatedUsers } from '../types.ts'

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

export async function updateUserRole(id: string, role: AdminUserRole): Promise<void> {
  await apiClient.patch(`/admin/users/${id}/role`, { role })
}

export async function updateUserStatus(id: string, isActive: boolean): Promise<void> {
  await apiClient.patch(`/admin/users/${id}/status`, { is_active: isActive })
}
