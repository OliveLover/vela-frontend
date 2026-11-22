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
