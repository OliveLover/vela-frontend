import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdArrowBack, MdClose } from 'react-icons/md'
import styles from './Modal.module.css'

// 모달이 겹쳐 열렸을 때 Esc가 가장 위(마지막에 열린) 모달만 닫도록 관리하는 스택
let modalStack: symbol[] = []

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg'
  footer?: React.ReactNode
}

function Modal({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  footer,
}: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)
  const mouseDownTargetRef = useRef<EventTarget | null>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const stackIdRef = useRef(Symbol('modal'))

  useEffect(() => {
    if (!isOpen) return
    const id = stackIdRef.current
    modalStack.push(id)
    return () => {
      modalStack = modalStack.filter((stackId) => stackId !== id)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && modalStack[modalStack.length - 1] === stackIdRef.current) {
        onClose()
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [isOpen, onClose])

  useEffect(() => {
    if (isOpen) {
      // 스크롤바가 사라지는 만큼 오른쪽 여백/고정요소를 보정해서 배경이 옆으로 밀리는 걸 방지
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
      document.body.style.overflow = 'hidden'
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`
        document.documentElement.style.setProperty('--scrollbar-width', `${scrollbarWidth}px`)
      }
      setPos(null)
      // 모달을 연 버튼에 포커스 링이 남아있는 것처럼 보이는 걸 방지하기 위해 포커스를 모달로 옮김
      const previouslyFocused = document.activeElement as HTMLElement | null
      modalRef.current?.focus()
      return () => {
        document.body.style.overflow = ''
        document.body.style.paddingRight = ''
        document.documentElement.style.removeProperty('--scrollbar-width')
        previouslyFocused?.focus?.()
      }
    }
    document.body.style.overflow = ''
    document.body.style.paddingRight = ''
    document.documentElement.style.removeProperty('--scrollbar-width')
  }, [isOpen])

  const handleHeaderMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('button')) return
    if (window.innerWidth <= 1279) return

    const modal = modalRef.current
    if (!modal) return

    const rect = modal.getBoundingClientRect()
    const startX = e.clientX
    const startY = e.clientY
    const origX = rect.left
    const origY = rect.top

    document.body.style.cursor = 'grabbing'
    document.body.style.userSelect = 'none'

    const onMouseMove = (me: MouseEvent) => {
      const m = modalRef.current
      if (!m) return
      const newX = Math.max(0, Math.min(origX + me.clientX - startX, window.innerWidth - m.offsetWidth))
      const newY = Math.max(0, Math.min(origY + me.clientY - startY, window.innerHeight - m.offsetHeight))
      setPos({ x: newX, y: newY })
    }

    const onMouseUp = () => {
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
    e.preventDefault()
  }

  if (!isOpen) return null

  return createPortal(
    <div
      className={styles.overlay}
      ref={overlayRef}
      onMouseDown={(e) => { mouseDownTargetRef.current = e.target }}
      onClick={(e) => {
        if (e.target === overlayRef.current && mouseDownTargetRef.current === overlayRef.current) onClose()
      }}
    >
      <div
        className={`${styles.modal} ${styles[size]}`}
        ref={modalRef}
        tabIndex={-1}
        style={pos ? { position: 'fixed', left: pos.x, top: pos.y, margin: 0, outline: 'none' } : { outline: 'none' }}
      >
        <div className={styles.header} onMouseDown={handleHeaderMouseDown}>
          <h2 className={styles.title}>{title}</h2>
          <button className={styles.closeBtn} onClick={onClose}>
            <MdArrowBack className={styles.backIcon} size={20} />
            <MdClose className={styles.closeIcon} size={20} />
          </button>
        </div>

        <div className={styles.body}>{children}</div>

        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>,
    document.body
  )
}

export default Modal
