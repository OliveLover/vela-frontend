import apiClient from '../../../api/client.ts'
import type { ChangelogEntry, ChangelogEntryInput } from '../types.ts'

export async function getChangelog(): Promise<ChangelogEntry[]> {
  const res = await apiClient.get<{ data: ChangelogEntry[] }>('/changelog')
  return res.data.data
}

export async function markChangelogSeen(): Promise<void> {
  await apiClient.post('/changelog/seen')
}

export async function createChangelogEntry(input: ChangelogEntryInput): Promise<ChangelogEntry> {
  const res = await apiClient.post<{ data: ChangelogEntry }>('/admin/changelog', input)
  return res.data.data
}

export async function updateChangelogEntry(id: string, input: ChangelogEntryInput): Promise<ChangelogEntry> {
  const res = await apiClient.put<{ data: ChangelogEntry }>(`/admin/changelog/${id}`, input)
  return res.data.data
}

export async function deleteChangelogEntry(id: string): Promise<void> {
  await apiClient.delete(`/admin/changelog/${id}`)
}

// 본문 리치 텍스트 에디터에 바로 끼워 넣을 수 있는 절대 URL을 돌려줌 — 공개 리다이렉트
// 엔드포인트(/changelog/images/{filename})라 apiClient의 baseURL 밖에서 직접 조합함
export async function uploadChangelogImage(file: File): Promise<string> {
  const formData = new FormData()
  formData.append('file', file)
  const res = await apiClient.post<{ data: { filename: string } }>(
    '/admin/changelog/images',
    formData,
    { headers: { 'Content-Type': undefined } }
  )
  return `${import.meta.env.VITE_API_BASE_URL}/changelog/images/${res.data.data.filename}`
}
