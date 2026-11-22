import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import type { ChangelogEntry, ChangelogEntryInput } from '../../../features/changelog/types.ts'
import styles from './ChangelogFormModal.module.css'

interface ChangelogFormModalProps {
  isOpen: boolean
  onClose: () => void
  entry: ChangelogEntry | null
  onSave: (input: ChangelogEntryInput) => void
}

interface FormState {
  version: string
  title: string
  description: string
  released_at: string
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10)
}

const defaultForm: FormState = { version: '', title: '', description: '', released_at: todayStr() }

function toFormState(entry: ChangelogEntry): FormState {
  return { version: entry.version, title: entry.title, description: entry.description, released_at: entry.released_at }
}

export default function ChangelogFormModal({ isOpen, onClose, entry, onSave }: ChangelogFormModalProps) {
  const [form, setForm] = useState<FormState>(defaultForm)

  const [prevEntry, setPrevEntry] = useState(entry)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (entry !== prevEntry || isOpen !== prevIsOpen) {
    setPrevEntry(entry)
    setPrevIsOpen(isOpen)
    setForm(entry ? toFormState(entry) : defaultForm)
  }

  const set = (key: keyof FormState, value: string) => setForm((prev) => ({ ...prev, [key]: value }))

  const handleSubmit = () => {
    if (!form.version.trim() || !form.title.trim() || !form.description.trim()) return
    onSave(form)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={entry ? '변경 로그 수정' : '변경 로그 추가'}
      size="md"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={onClose}>취소</button>
          <button className={styles.saveBtn} onClick={handleSubmit}>저장</button>
        </>
      }
    >
      <div className={styles.form}>
        <div className={styles.row2}>
          <div className={styles.field}>
            <label className={styles.label}>버전</label>
            <input
              className={styles.input}
              type="text"
              placeholder="예: 1.4.0"
              value={form.version}
              onChange={(e) => set('version', e.target.value)}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>릴리즈일</label>
            <input
              className={styles.input}
              type="date"
              value={form.released_at}
              onChange={(e) => set('released_at', e.target.value)}
            />
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>제목</label>
          <input
            className={styles.input}
            type="text"
            placeholder="제목을 입력하세요"
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>설명</label>
          <textarea
            className={styles.textarea}
            rows={5}
            placeholder="변경 내용을 입력하세요"
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
          />
        </div>
      </div>
    </Modal>
  )
}
