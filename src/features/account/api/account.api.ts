import apiClient from '../../../api/client.ts'
import type { AvatarPreset, ChangePasswordInput, StaffMe, UpdateStaffMeInput, UpdateUserMeInput, UserMe } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getMe(): Promise<UserMe> {
  const { data } = await apiClient.get<ApiResponse<UserMe>>('/users/me')
  return data.data
}

export async function updateMe(req: UpdateUserMeInput): Promise<UserMe> {
  const { data } = await apiClient.patch<ApiResponse<UserMe>>('/users/me', req)
  return data.data
}

export async function changePassword(req: ChangePasswordInput): Promise<void> {
  await apiClient.patch('/users/me/password', req)
}

export async function getAvatarPresets(): Promise<AvatarPreset[]> {
  const { data } = await apiClient.get<ApiResponse<AvatarPreset[]>>('/users/me/avatar-presets')
  return data.data
}

export async function selectAvatarPreset(key: string): Promise<UserMe> {
  const { data } = await apiClient.patch<ApiResponse<UserMe>>('/users/me/avatar', { key })
  return data.data
}

export async function getStaffMe(): Promise<StaffMe> {
  const { data } = await apiClient.get<ApiResponse<StaffMe>>('/staff/me')
  return data.data
}

export async function updateStaffMe(req: UpdateStaffMeInput): Promise<StaffMe> {
  const { data } = await apiClient.patch<ApiResponse<StaffMe>>('/staff/me', req)
  return data.data
}

export async function changeStaffPassword(req: ChangePasswordInput): Promise<void> {
  await apiClient.patch('/staff/me/password', req)
}

export async function uploadAvatar(file: File): Promise<UserMe> {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await apiClient.post<ApiResponse<UserMe>>(
    '/users/me/avatar',
    formData,
    { headers: { 'Content-Type': undefined } }
  )
  return data.data
}

export async function getStaffAvatarPresets(): Promise<AvatarPreset[]> {
  const { data } = await apiClient.get<ApiResponse<AvatarPreset[]>>('/staff/me/avatar-presets')
  return data.data
}

export async function selectStaffAvatarPreset(key: string): Promise<StaffMe> {
  const { data } = await apiClient.patch<ApiResponse<StaffMe>>('/staff/me/avatar', { key })
  return data.data
}

export async function uploadStaffAvatar(file: File): Promise<StaffMe> {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await apiClient.post<ApiResponse<StaffMe>>(
    '/staff/me/avatar',
    formData,
    { headers: { 'Content-Type': undefined } }
  )
  return data.data
}
