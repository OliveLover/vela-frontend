import { useState } from 'react'
import { MdAdd, MdArrowDownward, MdArrowUpward, MdClose } from 'react-icons/md'
import Modal from '../../../components/ui/modal/Modal.tsx'
import type { Tutorial, TutorialInput, TutorialStep } from '../../../features/tutorials/types.ts'
import styles from './TutorialFormModal.module.css'

interface TutorialFormModalProps {
  isOpen: boolean
  onClose: () => void
  tutorial: Tutorial | null
  onSave: (input: TutorialInput) => void
}

interface HeaderFormState {
  route_path: string
  title: string
}

const defaultHeaderForm: HeaderFormState = { route_path: '', title: '' }
const emptyDraft: TutorialStep = { selector: '', title: '', content: '' }

export default function TutorialFormModal({ isOpen, onClose, tutorial, onSave }: TutorialFormModalProps) {
  const [form, setForm] = useState<HeaderFormState>(defaultHeaderForm)
  const [steps, setSteps] = useState<TutorialStep[]>([])
  const [draft, setDraft] = useState<TutorialStep>(emptyDraft)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)

  const [prevTutorial, setPrevTutorial] = useState(tutorial)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (tutorial !== prevTutorial || isOpen !== prevIsOpen) {
    setPrevTutorial(tutorial)
    setPrevIsOpen(isOpen)
    setForm(tutorial ? { route_path: tutorial.route_path, title: tutorial.title } : defaultHeaderForm)
    setSteps(tutorial ? tutorial.steps : [])
    setDraft(emptyDraft)
    setEditingIndex(null)
  }

  const setField = (key: keyof HeaderFormState, value: string) => setForm((prev) => ({ ...prev, [key]: value }))
  const setDraftField = (key: keyof TutorialStep, value: string) => setDraft((prev) => ({ ...prev, [key]: value }))

  const draftInvalid = !draft.selector.trim() || !draft.title.trim() || !draft.content.trim()
  const isInvalid = !form.route_path.trim() || !form.title.trim() || steps.length === 0

  const handleApplyDraft = () => {
    if (draftInvalid) return
    if (editingIndex !== null) {
      setSteps((prev) => prev.map((s, i) => (i === editingIndex ? draft : s)))
    } else {
      setSteps((prev) => [...prev, draft])
    }
    setDraft(emptyDraft)
    setEditingIndex(null)
  }

  const handleEditStep = (index: number) => {
    setDraft(steps[index])
    setEditingIndex(index)
  }

  const handleCancelEdit = () => {
    setDraft(emptyDraft)
    setEditingIndex(null)
  }

  const handleRemoveStep = (index: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== index))
    if (editingIndex === index) handleCancelEdit()
  }

  const handleMoveStep = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= steps.length) return
    setSteps((prev) => {
      const next = [...prev]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  const handleSubmit = () => {
    onSave({ route_path: form.route_path, title: form.title, steps })
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={tutorial ? '가이드 투어 수정' : '가이드 투어 추가'}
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
          <label className={styles.label}>경로 <span className={styles.required}>*</span></label>
          <input
            className={styles.input}
            type="text"
            placeholder="예: /owner/bookings"
            value={form.route_path}
            disabled={!!tutorial}
            onChange={(e) => setField('route_path', e.target.value)}
          />
          <span className={styles.hint}>라우터에 등록된 경로를 정확히 입력하세요{tutorial ? ' (수정 시 변경 불가)' : ''}</span>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>투어 이름 <span className={styles.required}>*</span></label>
          <input
            className={styles.input}
            type="text"
            placeholder="예: 예약 관리 화면 가이드"
            value={form.title}
            onChange={(e) => setField('title', e.target.value)}
          />
        </div>

        <div className={styles.stepsSection}>
          <div className={styles.stepsSectionHeader}>
            <label className={styles.label}>스텝 <span className={styles.required}>*</span></label>
            <span className={styles.hint}>
              실제 화면을 별도 탭(사장님 계정)에서 열어 개발자도구로 셀렉터를 확인한 뒤 순서대로 추가하세요.
              이 앱은 CSS Modules를 써서 클래스명이 빌드마다 <code>sidebarAddBtn_12nd0_181</code>처럼 해시가 붙으므로,
              정확한 클래스 대신 <code>{'[class*="sidebarAddBtn"]'}</code> 형태(포함 매칭)로 입력하세요.
            </span>
          </div>

          {steps.length > 0 && (
            <div className={styles.stepList}>
              {steps.map((step, index) => (
                <div key={index} className={`${styles.stepRow} ${editingIndex === index ? styles.stepRowActive : ''}`}>
                  <span className={styles.stepIndex}>{index + 1}</span>
                  <button type="button" className={styles.stepInfo} onClick={() => handleEditStep(index)}>
                    <span className={styles.stepSelector}>{step.selector}</span>
                    <span className={styles.stepTitle}>{step.title}</span>
                  </button>
                  <div className={styles.stepBtns}>
                    <button
                      type="button"
                      className={styles.stepMoveBtn}
                      onClick={() => handleMoveStep(index, -1)}
                      disabled={index === 0}
                      title="위로"
                    >
                      <MdArrowUpward size={14} />
                    </button>
                    <button
                      type="button"
                      className={styles.stepMoveBtn}
                      onClick={() => handleMoveStep(index, 1)}
                      disabled={index === steps.length - 1}
                      title="아래로"
                    >
                      <MdArrowDownward size={14} />
                    </button>
                    <button type="button" className={styles.stepRemoveBtn} onClick={() => handleRemoveStep(index)} title="삭제">
                      <MdClose size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className={styles.draftBox}>
            <div className={styles.draftRow}>
              <input
                className={styles.input}
                type="text"
                placeholder='예: [class*="sidebarAddBtn"]'
                value={draft.selector}
                onChange={(e) => setDraftField('selector', e.target.value)}
              />
              <input
                className={styles.input}
                type="text"
                placeholder="스텝 제목"
                value={draft.title}
                onChange={(e) => setDraftField('title', e.target.value)}
              />
            </div>
            <textarea
              className={styles.textarea}
              rows={2}
              placeholder={'이 요소에서 할 수 있는 것을 설명하세요 (단축키 표기는 <kbd>Ctrl</kbd>+<kbd>F</kbd>처럼 입력)'}
              value={draft.content}
              onChange={(e) => setDraftField('content', e.target.value)}
            />
            <div className={styles.draftActions}>
              {editingIndex !== null && (
                <button type="button" className={styles.cancelEditBtn} onClick={handleCancelEdit}>편집 취소</button>
              )}
              <button type="button" className={styles.addStepBtn} onClick={handleApplyDraft} disabled={draftInvalid}>
                <MdAdd size={16} />
                {editingIndex !== null ? '수정 적용' : '스텝 추가'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  )
}
