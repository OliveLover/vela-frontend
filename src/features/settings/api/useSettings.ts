import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import { toast } from '../../../store/toastStore.ts'
import type { UpdateShopSettingsRequest } from '../types.ts'
import { getSettings, updateSettings } from './settings.api.ts'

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
