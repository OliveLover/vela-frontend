import apiClient from '../../../api/client.ts'
import type { MaintenanceStatus } from '../types.ts'

export async function getMaintenanceStatus(): Promise<MaintenanceStatus> {
  const res = await apiClient.get<{ data: MaintenanceStatus }>('/settings/maintenance')
  return res.data.data
}

export async function updateMaintenanceStatus(input: MaintenanceStatus): Promise<MaintenanceStatus> {
  const res = await apiClient.put<{ data: MaintenanceStatus }>('/admin/settings/maintenance', input)
  return res.data.data
}
