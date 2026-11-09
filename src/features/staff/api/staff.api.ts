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

// 예약 담당자 선택용 — 사장님(OWNER)도 포함된 전체 목록
export async function getBookableStaff(): Promise<StaffMember[]> {
  const { data } = await apiClient.get<ApiResponse<StaffMember[]>>('/staff/bookable')
  return data.data
}

export async function createStaff(req: CreateStaffRequest): Promise<CreateStaffResult> {
  const { data } = await apiClient.post<ApiResponse<CreateStaffResult>>('/staff', req)
  return data.data
}

// 이름/역할/연락처/활성상태를 한번에 처리 (퇴사·재입사는 isActive 토글로 여기서 같이 됨)
export async function updateStaff(
  memberId: string,
  name: string,
  role: string,
  phone: string,
  isActive: boolean
): Promise<StaffMember> {
  const { data } = await apiClient.patch<ApiResponse<StaffMember>>(`/staff/${memberId}`, {
    name,
    role,
    phone,
    is_active: isActive,
  })
  return data.data
}

// 완전 삭제 — 비활성 상태인 직원만 가능 (활성 상태면 백엔드가 거부)
export async function deleteStaff(memberId: string): Promise<void> {
  await apiClient.delete(`/staff/${memberId}`)
}

// 직원은 비밀번호를 스스로 재설정할 방법이 없어서, 사장님/매니저가 대신 그 직원 이메일로
// 재설정 링크를 보내줌 — 갱신된 password_reset_expires_at을 그대로 돌려받아서, 모달을
// 닫았다 열어도 쿨다운 남은 시간을 정확히 다시 계산할 수 있게 함
export async function resetStaffPassword(memberId: string): Promise<StaffMember> {
  const { data } = await apiClient.post<ApiResponse<StaffMember>>(`/staff/${memberId}/reset-password`)
  return data.data
}
