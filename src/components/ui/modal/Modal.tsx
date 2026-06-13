import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdArrowBack, MdClose } from 'react-icons/md'
import styles from './Modal.module.css'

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

  useEffect(() => {
    if (!isOpen) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [isOpen, onClose])

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
      setPos(null)
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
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
        style={pos ? { position: 'fixed', left: pos.x, top: pos.y, margin: 0 } : undefined}
      >
        <div className={styles.header} onMouseDown={handleHeaderMouseDown}>
          <button className={styles.closeBtn} onClick={onClose}>
            <MdArrowBack className={styles.backIcon} size={20} />
            <MdClose className={styles.closeIcon} size={20} />
          </button>
          <h2 className={styles.title}>{title}</h2>
        </div>

        <div className={styles.body}>{children}</div>

        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>,
    document.body
  )
}

export default Modal
