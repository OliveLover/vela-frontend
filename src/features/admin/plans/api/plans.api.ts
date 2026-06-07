import apiClient from '../../../../api/client.ts'
import type { PaginatedPlans, Plan, PlanInput } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getPlans(
  page = 0,
  size = 20,
  name?: string,
  isActive?: boolean,
): Promise<PaginatedPlans> {
  const { data } = await apiClient.get<ApiResponse<PaginatedPlans>>('/admin/plans', {
    params: {
      page,
      size,
      ...(name ? { name } : {}),
      ...(isActive !== undefined ? { is_active: isActive } : {}),
    },
  })
  return data.data
}

export async function createPlan(input: PlanInput): Promise<Plan> {
  const { data } = await apiClient.post<ApiResponse<Plan>>('/admin/plans', input)
  return data.data
}

export async function updatePlan(id: string, patch: Partial<Plan>): Promise<Plan> {
  const { data } = await apiClient.patch<ApiResponse<Plan>>(`/admin/plans/${id}`, patch)
  return data.data
}

export async function deletePlan(id: string): Promise<void> {
  await apiClient.delete(`/admin/plans/${id}`)
}
