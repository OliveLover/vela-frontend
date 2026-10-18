import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import { toast } from '../../../store/toastStore.ts'
import type { UpdateShopBusinessInfoRequest, UpdateShopSettingsRequest } from '../types.ts'
import {
  deleteBusinessDocument,
  getSettings,
  updateBusinessInfo,
  updateSettings,
  uploadBusinessDocument,
} from './settings.api.ts'

export function useSettings(userId: string) {
  return useQuery({
    queryKey: qk.settings.all(userId),
    queryFn: getSettings,
    enabled: !!userId,
  })
}

export function useUpdateSettings(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: UpdateShopSettingsRequest) => updateSettings(req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.settings.all(userId) })
      toast.success('설정이 저장됐어요')
    },
    onError: () => toast.error('설정 저장에 실패했어요'),
  })
}

export function useUpdateBusinessInfo(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: UpdateShopBusinessInfoRequest) => updateBusinessInfo(req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.settings.all(userId) })
      toast.success('사업자 정보가 저장됐어요')
    },
    onError: () => toast.error('사업자 정보 저장에 실패했어요'),
  })
}

export function useUploadBusinessDocument(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => uploadBusinessDocument(file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.settings.all(userId) })
      toast.success('사업자등록증이 업로드됐어요')
    },
    onError: () => toast.error('사업자등록증 업로드에 실패했어요'),
  })
}

export function useDeleteBusinessDocument(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => deleteBusinessDocument(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.settings.all(userId) })
      toast.success('사업자등록증이 삭제됐어요')
    },
    onError: () => toast.error('사업자등록증 삭제에 실패했어요'),
  })
}
