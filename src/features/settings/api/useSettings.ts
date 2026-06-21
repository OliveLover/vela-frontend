import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import { toast } from '../../../store/toastStore.ts'
import type { UpdateShopSettingsRequest } from '../types.ts'
import { deleteHoliday, getSettings, updateSettings, upsertHoliday } from './settings.api.ts'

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

export function useUpsertHoliday(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: { date: string; reason: string }) => upsertHoliday(req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.settings.all(userId) })
      toast.success('휴무일이 저장됐어요')
    },
    onError: () => toast.error('휴무일 저장에 실패했어요'),
  })
}

export function useDeleteHoliday(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (date: string) => deleteHoliday(date),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.settings.all(userId) })
      toast.success('휴무일이 삭제됐어요')
    },
    onError: () => toast.error('휴무일 삭제에 실패했어요'),
  })
}
