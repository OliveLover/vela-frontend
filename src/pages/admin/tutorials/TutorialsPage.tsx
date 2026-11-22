import { useState } from 'react'
import { MdAdd, MdDelete } from 'react-icons/md'
import AdminPageHeader from '../../../components/admin/AdminPageHeader.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import { useDeleteTutorial, useTutorials, useUpsertTutorial } from '../../../features/tutorials/api/useTutorials.ts'
import type { Tutorial, TutorialInput } from '../../../features/tutorials/types.ts'
import { toast } from '../../../store/toastStore.ts'
import pageStyles from '../../../styles/adminPage.module.css'
import styles from './TutorialsPage.module.css'
import TutorialFormModal from './TutorialFormModal.tsx'

export default function TutorialsPage() {
  const { data: tutorials = [], isLoading } = useTutorials()
  const upsertMut = useUpsertTutorial()
  const deleteMut = useDeleteTutorial()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Tutorial | null>(null)

  const handleAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const handleSave = (input: TutorialInput) => {
    upsertMut.mutate(input, {
      onSuccess: () => toast.success('저장됐어요'),
      onError: () => toast.error('저장에 실패했어요'),
    })
    setFormOpen(false)
  }

  const handleDelete = (tutorial: Tutorial) => {
    if (!window.confirm(`'${tutorial.title}' 튜토리얼을 삭제하시겠습니까?`)) return
    deleteMut.mutate(tutorial.id, {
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
      <AdminPageHeader title="화면별 튜토리얼" subtitle={`총 ${tutorials.length}개 경로에 튜토리얼이 등록되어 있습니다`}>
        <button className={pageStyles.addBtn} onClick={handleAdd} title="튜토리얼 추가">
          <MdAdd size={20} />
        </button>
      </AdminPageHeader>

      <div className={styles.list}>
        {tutorials.map((tutorial) => (
          <div key={tutorial.id} className={styles.card} onClick={() => { setEditing(tutorial); setFormOpen(true) }}>
            <div className={styles.cardHeader}>
              <span className={styles.route}>{tutorial.route_path}</span>
              <button
                className={styles.deleteBtn}
                onClick={(e) => { e.stopPropagation(); handleDelete(tutorial) }}
              >
                <MdDelete size={16} />
              </button>
            </div>
            <div className={styles.title}>{tutorial.title}</div>
            <p className={styles.content}>{tutorial.content}</p>
          </div>
        ))}
        {tutorials.length === 0 && <p className={styles.empty}>등록된 튜토리얼이 없어요</p>}
      </div>

      <TutorialFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        tutorial={editing}
        onSave={handleSave}
      />
    </div>
  )
}
