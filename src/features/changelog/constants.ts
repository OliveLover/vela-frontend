import type { ChangelogType } from './types.ts'

export const changelogTypeLabel: Record<ChangelogType, string> = {
  NOTICE: '공지',
  UPDATE: '업데이트',
  URGENT: '긴급',
}

export const changelogTypeOrder: ChangelogType[] = ['NOTICE', 'UPDATE', 'URGENT']
