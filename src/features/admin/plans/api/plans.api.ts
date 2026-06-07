import apiClient from '../../../../api/client.ts'
import type { Plan, PlanInput } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getPlans(): Promise<Plan[]> {
  const { data } = await apiClient.get<ApiResponse<Plan[]>>('/admin/plans')
  return data.data
}

export async function createPlan(input: PlanInput): Promise<Plan> {
  const { data } = await apiClient.post<ApiResponse<Plan>>('/admin/plans', input)
  return data.data
}

export async function updatePlan(
  id: string,
  patch: Partial<Plan>
): Promise<Plan> {
  const { data } = await apiClient.patch<ApiResponse<Plan>>(`/admin/plans/${id}`, patch)
  return data.data
}

export async function deletePlan(id: string): Promise<void> {
  await apiClient.delete(`/admin/plans/${id}`)
}
