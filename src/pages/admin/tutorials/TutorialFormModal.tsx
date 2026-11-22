import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import type { Tutorial, TutorialInput } from '../../../features/tutorials/types.ts'
import styles from './TutorialFormModal.module.css'

interface TutorialFormModalProps {
  isOpen: boolean
  onClose: () => void
  tutorial: Tutorial | null
  onSave: (input: TutorialInput) => void
}

const defaultForm: TutorialInput = { route_path: '', title: '', content: '' }

function toFormState(tutorial: Tutorial): TutorialInput {
  return { route_path: tutorial.route_path, title: tutorial.title, content: tutorial.content }
}

export default function TutorialFormModal({ isOpen, onClose, tutorial, onSave }: TutorialFormModalProps) {
  const [form, setForm] = useState<TutorialInput>(defaultForm)

  const [prevTutorial, setPrevTutorial] = useState(tutorial)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (tutorial !== prevTutorial || isOpen !== prevIsOpen) {
    setPrevTutorial(tutorial)
    setPrevIsOpen(isOpen)
    setForm(tutorial ? toFormState(tutorial) : defaultForm)
  }

  const set = (key: keyof TutorialInput, value: string) => setForm((prev) => ({ ...prev, [key]: value }))

  const isInvalid = !form.route_path.trim() || !form.title.trim() || !form.content.trim()

  const handleSubmit = () => {
    onSave(form)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={tutorial ? '튜토리얼 수정' : '튜토리얼 추가'}
      size="md"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={onClose}>취소</button>
          <button className={styles.saveBtn} onClick={handleSubmit} disabled={isInvalid}>저장</button>
        </>
      }
    >
      <div className={styles.form}>
        <div className={styles.field}>
          <label className={styles.label}>경로 <span className={styles.required}>*</span></label>
          <input
            className={styles.input}
            type="text"
            placeholder="예: /owner/bookings"
            value={form.route_path}
            disabled={!!tutorial}
            onChange={(e) => set('route_path', e.target.value)}
          />
          <span className={styles.hint}>라우터에 등록된 경로를 정확히 입력하세요{tutorial ? ' (수정 시 변경 불가)' : ''}</span>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>제목 <span className={styles.required}>*</span></label>
          <input
            className={styles.input}
            type="text"
            placeholder="제목을 입력하세요"
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>내용 <span className={styles.required}>*</span></label>
          <textarea
            className={styles.textarea}
            rows={6}
            placeholder="이 화면을 사용하는 방법을 입력하세요"
            value={form.content}
            onChange={(e) => set('content', e.target.value)}
          />
        </div>
      </div>
    </Modal>
  )
}
