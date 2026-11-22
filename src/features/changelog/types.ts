export type ChangelogType = 'NOTICE' | 'UPDATE' | 'URGENT'

export interface ChangelogEntry {
  id: string
  type: ChangelogType
  version: string | null
  title: string
  description: string
  released_at: string
  is_active: boolean
}

export interface ChangelogEntryInput {
  type: ChangelogType
  // UPDATE 타입일 때만 의미 있음 — 그 외 타입은 null로 보냄
  version: string | null
  title: string
  description: string
  released_at: string
  is_active: boolean
}
