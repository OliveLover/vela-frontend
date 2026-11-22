import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MdArrowBack, MdClose } from 'react-icons/md'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import styles from './Modal.module.css'

// 모달이 겹쳐 열렸을 때 Esc가 가장 위(마지막에 열린) 모달만 닫도록 관리하는 스택
let modalStack: symbol[] = []

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg'
  // size 프리셋(최대 760px)보다 더 넓게 써야 하는 소수의 경우(2단 패널 레이아웃 등)를 위한
  // 탈출구 — 지정하면 그 값이 size의 max-width를 덮어씀(모바일 바텀시트에서는 무시됨)
  maxWidth?: number | string
  footer?: React.ReactNode
}

function Modal({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  maxWidth,
  footer,
}: ModalProps) {
  // 바텀시트로 바뀌는 구간(1279px 이하)에서는 maxWidth를 무시해야 전체 폭 시트가 유지됨
  const isSheetBreakpoint = useIsMobile(1279)
  const effectiveMaxWidth = isSheetBreakpoint ? undefined : maxWidth
  const modalRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const [dragY, setDragY] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const stackIdRef = useRef(Symbol('modal'))
  const isClosingRef = useRef(false)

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

  // 모달이 열릴 때 드래그로 옮겨둔 위치를 초기화 — effect 대신 렌더링 중 비교로 처리
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen)
    if (isOpen) {
      setPos(null)
      setDragY(0)
    }
  }

  useEffect(() => {
    if (isOpen) isClosingRef.current = false
  }, [isOpen])

  useEffect(() => {
    if (isOpen) {
      // 스크롤바가 사라지는 만큼 오른쪽 여백/고정요소를 보정해서 배경이 옆으로 밀리는 걸 방지
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
      document.body.style.overflow = 'hidden'
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`
        document.documentElement.style.setProperty('--scrollbar-width', `${scrollbarWidth}px`)
      }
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

  // 태블릿/모바일 바텀시트: 상단 핸들을 잡고 아래로 당기면 시트 높이의 25% 이상일 때 닫힘(유튜브 댓글창과 동일한 제스처)
  const handleSheetDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (window.innerWidth > 1279) return
    if (isClosingRef.current) return

    const modal = modalRef.current
    if (!modal) return
    const sheetHeight = modal.offsetHeight
    const startY = e.clientY
    setIsDragging(true)

    const onPointerMove = (me: PointerEvent) => {
      setDragY(Math.max(0, me.clientY - startY))
    }

    const onPointerUp = (me: PointerEvent) => {
      document.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('pointerup', onPointerUp)
      setIsDragging(false)
      const delta = Math.max(0, me.clientY - startY)
      if (delta > sheetHeight * 0.25) {
        // 중간에 뚝 끊겨 사라지지 않도록, 화면 밖까지 다 미끄러져 내려간 뒤에 onClose 호출
        isClosingRef.current = true
        setDragY(sheetHeight + 40)
        window.setTimeout(() => {
          isClosingRef.current = false
          onClose()
        }, 260)
      } else {
        setDragY(0)
      }
    }

    document.addEventListener('pointermove', onPointerMove)
    document.addEventListener('pointerup', onPointerUp)
    e.preventDefault()
  }

  if (!isOpen) return null

  return createPortal(
    <div className={styles.overlay}>
      <div
        className={`${styles.modal} ${styles[size]}`}
        ref={modalRef}
        tabIndex={-1}
        style={
          pos
            ? {
                position: 'fixed',
                left: pos.x,
                top: pos.y,
                margin: 0,
                outline: 'none',
                maxWidth: effectiveMaxWidth,
                transform: dragY ? `translateY(${dragY}px)` : undefined,
                transition: isDragging ? 'none' : undefined,
              }
            : {
                outline: 'none',
                maxWidth: effectiveMaxWidth,
                transform: dragY ? `translateY(${dragY}px)` : undefined,
                transition: isDragging ? 'none' : undefined,
              }
        }
      >
        <div className={styles.grabber} onPointerDown={handleSheetDragStart}>
          <span className={styles.grabberBar} />
        </div>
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
