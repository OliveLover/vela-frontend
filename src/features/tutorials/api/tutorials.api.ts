import apiClient from '../../../api/client.ts'
import type { Tutorial, TutorialInput } from '../types.ts'

export async function getTutorialByRoute(routePath: string): Promise<Tutorial | null> {
  const res = await apiClient.get<{ data: Tutorial } | null>('/tutorials', { params: { routePath } })
  if (res.status === 204 || !res.data) return null
  return res.data.data
}

export async function listTutorials(): Promise<Tutorial[]> {
  const res = await apiClient.get<{ data: Tutorial[] }>('/admin/tutorials')
  return res.data.data
}

export async function upsertTutorial(input: TutorialInput): Promise<Tutorial> {
  const res = await apiClient.put<{ data: Tutorial }>('/admin/tutorials', input)
  return res.data.data
}

export async function deleteTutorial(id: string): Promise<void> {
  await apiClient.delete(`/admin/tutorials/${id}`)
}
