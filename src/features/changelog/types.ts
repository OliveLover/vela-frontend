export interface ChangelogEntry {
  id: string
  version: string
  title: string
  description: string
  released_at: string
}

export interface ChangelogEntryInput {
  version: string
  title: string
  description: string
  released_at: string
}
