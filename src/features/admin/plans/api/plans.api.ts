import apiClient from '../../../../api/client.ts'
import type { Plan, PlanInput } from '../types.ts'

const USE_MOCK = true

let mockPlans: Plan[] = [
  {
    plan_id: '1',
    name: 'Free',
    sort_order: 1,
    price: 0,
    annual_price: 0,
    max_staff: 2,
    photo_limit: null,
    is_active: true,
    created_at: '2025-01-01',
    updated_at: '2025-01-01',
  },
  {
    plan_id: '2',
    name: 'Basic',
    sort_order: 2,
    price: 29000,
    annual_price: 290000,
    max_staff: 10,
    photo_limit: null,
    is_active: true,
    created_at: '2025-01-01',
    updated_at: '2025-01-01',
  },
  {
    plan_id: '3',
    name: 'Pro',
    sort_order: 3,
    price: 59000,
    annual_price: 590000,
    max_staff: 50,
    photo_limit: 3,
    is_active: true,
    created_at: '2025-01-01',
    updated_at: '2025-01-01',
  },
  {
    plan_id: '4',
    name: 'Enterprise',
    sort_order: 4,
    price: 99000,
    annual_price: 990000,
    max_staff: null,
    photo_limit: 7,
    is_active: false,
    created_at: '2025-01-01',
    updated_at: '2025-01-01',
  },
]

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms))

export async function getPlans(): Promise<Plan[]> {
  if (USE_MOCK) {
    await delay()
    return mockPlans
  }
  const { data } = await apiClient.get<Plan[]>('/plans')
  return data
}

export async function createPlan(input: PlanInput): Promise<Plan> {
  if (USE_MOCK) {
    await delay()
    const now = new Date().toISOString()
    const created: Plan = {
      ...input,
      plan_id: String(Date.now()),
      created_at: now,
      updated_at: now,
    }
    mockPlans = [...mockPlans, created]
    return created
  }
  const { data } = await apiClient.post<Plan>('/plans', input)
  return data
}

export async function updatePlan(
  id: string,
  patch: Partial<Plan>
): Promise<Plan> {
  if (USE_MOCK) {
    await delay()
    mockPlans = mockPlans.map((p) =>
      p.plan_id === id
        ? { ...p, ...patch, updated_at: new Date().toISOString() }
        : p
    )
    return mockPlans.find((p) => p.plan_id === id)!
  }
  const { data } = await apiClient.patch<Plan>(`/plans/${id}`, patch)
  return data
}

export async function deletePlan(id: string): Promise<void> {
  if (USE_MOCK) {
    await delay()
    mockPlans = mockPlans.filter((p) => p.plan_id !== id)
    return
  }
  await apiClient.delete(`/plans/${id}`)
}
