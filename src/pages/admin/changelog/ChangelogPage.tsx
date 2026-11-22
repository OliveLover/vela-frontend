import { useState } from 'react'
import { MdAdd, MdDelete } from 'react-icons/md'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import {
  useChangelog,
  useCreateChangelogEntry,
  useDeleteChangelogEntry,
  useUpdateChangelogEntry,
} from '../../../features/changelog/api/useChangelog.ts'
import type { ChangelogEntry, ChangelogEntryInput } from '../../../features/changelog/types.ts'
import { toast } from '../../../store/toastStore.ts'
import pageStyles from '../../../styles/adminPage.module.css'
import ChangelogFormModal from './ChangelogFormModal.tsx'
import styles from './ChangelogPage.module.css'

export default function ChangelogPage() {
  const { data: entries = [], isLoading } = useChangelog()
  const createMut = useCreateChangelogEntry()
  const updateMut = useUpdateChangelogEntry()
  const deleteMut = useDeleteChangelogEntry()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ChangelogEntry | null>(null)

  const handleAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const handleSave = (input: ChangelogEntryInput) => {
    const callbacks = {
      onSuccess: () => toast.success('저장됐어요'),
      onError: () => toast.error('저장에 실패했어요'),
    }
    if (editing) {
      updateMut.mutate({ id: editing.id, patch: input }, callbacks)
    } else {
      createMut.mutate(input, callbacks)
    }
    setFormOpen(false)
  }

  const handleDelete = (entry: ChangelogEntry) => {
    if (!window.confirm(`'${entry.title}' 항목을 삭제하시겠습니까?`)) return
    deleteMut.mutate(entry.id, {
      onSuccess: () => toast.success('삭제됐어요'),
      onError: () => toast.error('삭제에 실패했어요'),
    })
  }

  if (isLoading) return (
    <div className={pageStyles.pageLoader}>
      <Spinner />
    </div>
  )

  return (
    <div className={pageStyles.page}>
      <AdminPageHeader title="변경 로그" subtitle={`총 ${entries.length}개의 항목이 등록되어 있습니다`}>
        <button className={pageStyles.addBtn} onClick={handleAdd} title="항목 추가">
          <MdAdd size={20} />
        </button>
      </AdminPageHeader>

      <div className={styles.list}>
        {entries.map((entry) => (
          <div key={entry.id} className={styles.card} onClick={() => { setEditing(entry); setFormOpen(true) }}>
            <div className={styles.cardHeader}>
              <span className={styles.version}>v{entry.version}</span>
              <span className={styles.date}>{entry.released_at}</span>
              <button
                className={styles.deleteBtn}
                onClick={(e) => { e.stopPropagation(); handleDelete(entry) }}
              >
                <MdDelete size={16} />
              </button>
            </div>
            <div className={styles.title}>{entry.title}</div>
            <p className={styles.description}>{entry.description}</p>
          </div>
        ))}
        {entries.length === 0 && <p className={styles.empty}>등록된 변경 로그가 없어요</p>}
      </div>

      <ChangelogFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        entry={editing}
        onSave={handleSave}
      />
    </div>
  )
}
