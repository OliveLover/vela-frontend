import { useQuery } from '@tanstack/react-query'
import { qk } from '../../../api/queryKeys.ts'
import { getTreatmentHistories } from './customerHistory.api.ts'

export function useCustomerHistories(customerId: string | undefined) {
  return useQuery({
    queryKey: qk.customers.histories(customerId ?? ''),
    queryFn: () => getTreatmentHistories(customerId!),
    enabled: !!customerId,
  })
}
