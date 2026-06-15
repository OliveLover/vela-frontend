import apiClient from '../../../api/client.ts'
import type { TreatmentHistory } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

const USE_MOCK = false

const mockHistories: Record<string, TreatmentHistory[]> = {
  '1': [
    {
      history_id: 'h1',
      date: '2026-05-10',
      service_name: '커트',
      before_photos: [
        'https://picsum.photos/800/800?random=10',
        'https://picsum.photos/800/800?random=11',
        'https://picsum.photos/800/800?random=12',
        'https://picsum.photos/800/800?random=13',
        'https://picsum.photos/800/800?random=14',
      ],
      after_photos: [
        'https://picsum.photos/800/800?random=15',
        'https://picsum.photos/800/800?random=16',
        'https://picsum.photos/800/800?random=17',
        'https://picsum.photos/800/800?random=18',
        'https://picsum.photos/800/800?random=19',
        'https://picsum.photos/800/800?random=20',
        'https://picsum.photos/800/800?random=21',
      ],
      memo: '5cm 단발 커트',
    },
    {
      history_id: 'h2',
      date: '2026-05-10',
      service_name: '염색',
      before_photos: [
        'https://picsum.photos/800/800?random=22',
        'https://picsum.photos/800/800?random=23',
      ],
      after_photos: [
        'https://picsum.photos/800/800?random=24',
        'https://picsum.photos/800/800?random=25',
        'https://picsum.photos/800/800?random=26',
      ],
      memo: '애쉬 브라운',
    },
    {
      history_id: 'h3',
      date: '2026-03-22',
      service_name: '파마',
      before_photos: [],
      after_photos: [
        'https://picsum.photos/800/800?random=27',
        'https://picsum.photos/800/800?random=28',
      ],
      memo: '웨이브 파마',
    },
  ],
  '3': [
    {
      history_id: 'h4',
      date: '2026-05-18',
      service_name: '커트',
      before_photos: [
        'https://picsum.photos/800/800?random=29',
        'https://picsum.photos/800/800?random=30',
        'https://picsum.photos/800/800?random=31',
      ],
      after_photos: [
        'https://picsum.photos/800/800?random=32',
        'https://picsum.photos/800/800?random=33',
        'https://picsum.photos/800/800?random=34',
        'https://picsum.photos/800/800?random=35',
      ],
    },
  ],
}

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms))

export async function getTreatmentHistories(customerId: string): Promise<TreatmentHistory[]> {
  if (USE_MOCK) {
    await delay()
    return mockHistories[customerId] ?? []
  }
  const { data } = await apiClient.get<ApiResponse<TreatmentHistory[]>>(`/shop/customers/${customerId}/histories`)
  return data.data
}
