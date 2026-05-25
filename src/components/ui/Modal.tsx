import { useEffect, useRef } from 'react'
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

  // ESC 키로 닫기
  useEffect(() => {
    if (!isOpen) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [isOpen, onClose])

  // 모달 열릴 때 스크롤 잠금
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  if (!isOpen) return null

  return createPortal(
    <div
      className={styles.overlay}
      ref={overlayRef}
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose()
      }}
    >
      <div className={`${styles.modal} ${styles[size]}`}>
        {/* 헤더 */}
        <div className={styles.header}>
          <button className={styles.closeBtn} onClick={onClose}>
            <MdArrowBack className={styles.backIcon} size={20} />
            <MdClose className={styles.closeIcon} size={20} />
          </button>
          <h2 className={styles.title}>{title}</h2>
        </div>

        {/* 바디 */}
        <div className={styles.body}>{children}</div>

        {/* 푸터 (선택) */}
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>,
    document.body
  )
}

export default Modal
