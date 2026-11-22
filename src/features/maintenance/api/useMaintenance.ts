import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import { getMaintenanceStatus, updateMaintenanceStatus } from './maintenance.api.ts'
import type { MaintenanceStatus } from '../types.ts'

// 로그인 화면에서도 봐야 해서 인증 여부와 무관하게 항상 조회(공개 API)
export function useMaintenanceStatus() {
  return useQuery({
    queryKey: qk.maintenance(),
    queryFn: getMaintenanceStatus,
    staleTime: 60_000,
  })
}

export function useUpdateMaintenanceStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: MaintenanceStatus) => updateMaintenanceStatus(input),
    onSuccess: (data) => {
      queryClient.setQueryData(qk.maintenance(), data)
    },
  })
}
