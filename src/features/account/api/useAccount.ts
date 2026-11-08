import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import type { ApiError } from '../../../api/client.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import { toast } from '../../../store/toastStore.ts'
import type { ChangePasswordInput, StaffMe, UpdateStaffMeInput, UpdateUserMeInput, UserMe } from '../types.ts'
import {
  changePassword,
  changeStaffPassword,
  getAvatarPresets,
  getMe,
  getStaffAvatarPresets,
  getStaffMe,
  selectAvatarPreset,
  selectStaffAvatarPreset,
  updateMe,
  updateStaffMe,
  uploadAvatar,
  uploadStaffAvatar,
} from './account.api.ts'

function apiMsg(err: unknown, fallback: string): string {
  const e = err as ApiError | undefined
  return e?.message ? `${fallback}: ${e.message}` : fallback
}

export function useMe(enabled: boolean) {
  return useQuery({
    queryKey: qk.me(),
    queryFn: getMe,
    enabled,
  })
}

export function useUpdateMe() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: UpdateUserMeInput) => updateMe(req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.me() })
      toast.success('내 정보가 저장됐어요')
    },
    onError: (err) => toast.error(apiMsg(err, '저장에 실패했어요')),
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (req: ChangePasswordInput) => changePassword(req),
    // 성공 메시지는 토스트 대신 ChangePasswordModal이 자체적으로 "확인" 버튼이 있는 안내로
    // 보여줌(로그아웃까지 이어지는 흐름이라 토스트로 갑자기 튕기면 당황스러움) — 여기선 실패만 처리
    onError: (err) => toast.error(apiMsg(err, '비밀번호 변경에 실패했어요')),
  })
}

// 직원(MANAGER/STAFF) 자기 정보 — User가 아니라 ShopUser 자신의 계정이라 /staff/me로 따로
// 조회/수정(2026-10-24 User/ShopUser 분리). OWNER는 그대로 useMe/useUpdateMe/useChangePassword 사용
export function useStaffMe(enabled: boolean) {
  return useQuery({
    queryKey: qk.staffMe(),
    queryFn: getStaffMe,
    enabled,
  })
}

export function useUpdateStaffMe() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: UpdateStaffMeInput) => updateStaffMe(req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.staffMe() })
      toast.success('내 정보가 저장됐어요')
    },
    onError: (err) => toast.error(apiMsg(err, '저장에 실패했어요')),
  })
}

export function useChangeStaffPassword() {
  return useMutation({
    mutationFn: (req: ChangePasswordInput) => changeStaffPassword(req),
    // 성공 메시지는 토스트 대신 ChangePasswordModal이 자체적으로 "확인" 버튼이 있는 안내로
    // 보여줌(로그아웃까지 이어지는 흐름이라 토스트로 갑자기 튕기면 당황스러움) — 여기선 실패만 처리
    onError: (err) => toast.error(apiMsg(err, '비밀번호 변경에 실패했어요')),
  })
}

export function useAvatarPresets(enabled: boolean) {
  return useQuery({
    queryKey: qk.avatarPresets(),
    queryFn: getAvatarPresets,
    enabled,
  })
}

// 헤더/사이드바가 authStore에 저장된 user.picture를 직접 읽어서 그리기 때문에, 프로필 사진을
// 바꾸면 쿼리 캐시뿐 아니라 authStore도 같이 갱신해야 새로고침 없이 바로 반영됨
function useSyncPictureToAuthStore() {
  const { user, setAuth } = useAuthStore()
  return (me: UserMe) => {
    if (user) setAuth({ ...user, picture: me.picture_url })
  }
}

export function useSelectAvatarPreset() {
  const qc = useQueryClient()
  const syncAuthStore = useSyncPictureToAuthStore()
  return useMutation({
    mutationFn: (key: string) => selectAvatarPreset(key),
    onSuccess: (me) => {
      qc.invalidateQueries({ queryKey: qk.me() })
      syncAuthStore(me)
      toast.success('프로필 사진이 변경됐어요')
    },
    onError: (err) => toast.error(apiMsg(err, '프로필 사진 변경에 실패했어요')),
  })
}

export function useUploadAvatar() {
  const qc = useQueryClient()
  const syncAuthStore = useSyncPictureToAuthStore()
  return useMutation({
    mutationFn: (file: File) => uploadAvatar(file),
    onSuccess: (me) => {
      qc.invalidateQueries({ queryKey: qk.me() })
      syncAuthStore(me)
      toast.success('프로필 사진이 변경됐어요')
    },
    onError: (err) => toast.error(apiMsg(err, '프로필 사진 업로드에 실패했어요')),
  })
}

// 직원(MANAGER/STAFF) 자기 프로필 사진 — OWNER의 useAvatarPresets/useSelectAvatarPreset/
// useUploadAvatar와 동일한 패턴, 대상만 StaffMe
export function useStaffAvatarPresets(enabled: boolean) {
  return useQuery({
    queryKey: qk.staffAvatarPresets(),
    queryFn: getStaffAvatarPresets,
    enabled,
  })
}

function useSyncStaffPictureToAuthStore() {
  const { user, setAuth } = useAuthStore()
  return (me: StaffMe) => {
    if (user) setAuth({ ...user, picture: me.picture_url })
  }
}

export function useSelectStaffAvatarPreset() {
  const qc = useQueryClient()
  const syncAuthStore = useSyncStaffPictureToAuthStore()
  return useMutation({
    mutationFn: (key: string) => selectStaffAvatarPreset(key),
    onSuccess: (me) => {
      qc.invalidateQueries({ queryKey: qk.staffMe() })
      syncAuthStore(me)
      toast.success('프로필 사진이 변경됐어요')
    },
    onError: (err) => toast.error(apiMsg(err, '프로필 사진 변경에 실패했어요')),
  })
}

export function useUploadStaffAvatar() {
  const qc = useQueryClient()
  const syncAuthStore = useSyncStaffPictureToAuthStore()
  return useMutation({
    mutationFn: (file: File) => uploadStaffAvatar(file),
    onSuccess: (me) => {
      qc.invalidateQueries({ queryKey: qk.staffMe() })
      syncAuthStore(me)
      toast.success('프로필 사진이 변경됐어요')
    },
    onError: (err) => toast.error(apiMsg(err, '프로필 사진 업로드에 실패했어요')),
  })
}
