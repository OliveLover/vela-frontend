import apiClient from '../../../api/client.ts'
import type {
  CreateStaffRequest,
  CreateStaffResult,
  StaffMember,
} from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

export async function getStaff(): Promise<StaffMember[]> {
  const { data } = await apiClient.get<ApiResponse<StaffMember[]>>('/staff')
  return data.data
}

export async function createStaff(req: CreateStaffRequest): Promise<CreateStaffResult> {
  const { data } = await apiClient.post<ApiResponse<CreateStaffResult>>('/staff', req)
  return data.data
}

// 역할/연락처/활성상태를 한번에 처리 (퇴사·재입사도 isActive 토글로 여기서 같이 됨, 별도 DELETE 없음)
export async function updateStaff(
  memberId: string,
  role: string,
  phone: string,
  isActive: boolean
): Promise<StaffMember> {
  const { data } = await apiClient.patch<ApiResponse<StaffMember>>(`/staff/${memberId}`, {
    role,
    phone,
    is_active: isActive,
  })
  return data.data
}
