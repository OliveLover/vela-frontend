import apiClient from '../../../api/client.ts'
import type { CreateInviteRequest, InviteInfo, StaffMember } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getStaff(): Promise<StaffMember[]> {
  const { data } = await apiClient.get<ApiResponse<StaffMember[]>>('/shop/staff')
  return data.data
}

export async function createInvite(req: CreateInviteRequest): Promise<InviteInfo> {
  const { data } = await apiClient.post<ApiResponse<InviteInfo>>('/shop/invitations', req)
  return data.data
}

export async function getInviteByToken(token: string): Promise<InviteInfo> {
  const { data } = await apiClient.get<ApiResponse<InviteInfo>>(`/invitations/${token}`)
  return data.data
}

export async function approveStaff(memberId: string): Promise<StaffMember> {
  const { data } = await apiClient.patch<ApiResponse<StaffMember>>(`/shop/staff/${memberId}/approve`)
  return data.data
}

export async function rejectStaff(memberId: string): Promise<StaffMember> {
  const { data } = await apiClient.patch<ApiResponse<StaffMember>>(`/shop/staff/${memberId}/reject`)
  return data.data
}

export async function updateStaffRole(memberId: string, role: string): Promise<StaffMember> {
  const { data } = await apiClient.patch<ApiResponse<StaffMember>>(`/shop/staff/${memberId}/role`, { role })
  return data.data
}

export async function updateStaffColor(memberId: string, color: string): Promise<StaffMember> {
  const { data } = await apiClient.patch<ApiResponse<StaffMember>>(`/shop/staff/${memberId}/color`, { color })
  return data.data
}

export async function removeStaff(memberId: string): Promise<void> {
  await apiClient.delete(`/shop/staff/${memberId}`)
}
