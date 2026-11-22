import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import RichTextEditor from '../../../components/ui/richtext/RichTextEditor.tsx'
import { uploadChangelogImage } from '../../../features/changelog/api/changelog.api.ts'
import { changelogTypeLabel, changelogTypeOrder } from '../../../features/changelog/constants.ts'
import type { ChangelogEntry, ChangelogEntryInput, ChangelogType } from '../../../features/changelog/types.ts'
import { stripHtml } from '../../../utils/stripHtml.ts'
import styles from './ChangelogFormModal.module.css'

interface ChangelogFormModalProps {
  isOpen: boolean
  onClose: () => void
  entry: ChangelogEntry | null
  onSave: (input: ChangelogEntryInput) => void
}

interface FormState {
  type: ChangelogType
  version: string
  title: string
  description: string
  released_at: string
  is_active: boolean
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10)
}

const defaultForm: FormState = { type: 'NOTICE', version: '', title: '', description: '', released_at: todayStr(), is_active: true }

function toFormState(entry: ChangelogEntry): FormState {
  return {
    type: entry.type,
    version: entry.version ?? '',
    title: entry.title,
    description: entry.description,
    released_at: entry.released_at,
    is_active: entry.is_active,
  }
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

  const set = (key: keyof Omit<FormState, 'type' | 'is_active'>, value: string) => setForm((prev) => ({ ...prev, [key]: value }))
  const setType = (type: ChangelogType) => setForm((prev) => ({ ...prev, type }))

  const isUpdate = form.type === 'UPDATE'
  const isInvalid =
    !form.title.trim() ||
    !stripHtml(form.description).trim() ||
    !form.released_at ||
    (isUpdate && !form.version.trim())

  const handleSubmit = () => {
    onSave({ ...form, version: isUpdate ? form.version.trim() : null })
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={entry ? '공지사항 수정' : '공지사항 추가'}
      size="lg"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={onClose}>취소</button>
          <button className={styles.saveBtn} onClick={handleSubmit} disabled={isInvalid}>저장</button>
        </>
      }
    >
      <div className={styles.form}>
        <div className={styles.field}>
          <label className={styles.label}>유형</label>
          <div className={styles.typeRow}>
            {changelogTypeOrder.map((t) => (
              <button
                key={t}
                type="button"
                className={`${styles.typeChip} ${styles[`type${t}`]} ${form.type === t ? styles.typeChipActive : ''}`}
                onClick={() => setType(t)}
              >
                {changelogTypeLabel[t]}
              </button>
            ))}
          </div>
        </div>

        {isUpdate ? (
          <div className={styles.row2}>
            <div className={styles.field}>
              <label className={styles.label}>버전 <span className={styles.required}>*</span></label>
              <input
                className={styles.input}
                type="text"
                placeholder="버전을 입력하세요."
                value={form.version}
                onChange={(e) => set('version', e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>게시일 <span className={styles.required}>*</span></label>
              <input
                className={styles.input}
                type="date"
                value={form.released_at}
                onChange={(e) => set('released_at', e.target.value)}
              />
            </div>
          </div>
        ) : (
          <div className={styles.field}>
            <label className={styles.label}>게시일 <span className={styles.required}>*</span></label>
            <input
              className={styles.input}
              type="date"
              value={form.released_at}
              onChange={(e) => set('released_at', e.target.value)}
            />
          </div>
        )}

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
          <label className={styles.label}>설명 <span className={styles.required}>*</span></label>
          <RichTextEditor
            value={form.description}
            onChange={(html) => setForm((prev) => ({ ...prev, description: html }))}
            placeholder="변경 내용을 입력하세요"
            onUploadImage={uploadChangelogImage}
          />
        </div>

        <div className={styles.toggleRow}>
          <span className={styles.label}>활성화</span>
          <button
            type="button"
            className={`${styles.toggle} ${form.is_active ? styles.toggleOn : ''}`}
            onClick={() => setForm((prev) => ({ ...prev, is_active: !prev.is_active }))}
          />
        </div>
      </div>
    </Modal>
  )
}
