import DOMPurify from 'dompurify'
import { useState } from 'react'
import { MdArrowBack } from 'react-icons/md'
import Modal from '../../../components/ui/modal/Modal.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import { changelogTypeLabel } from '../../../features/changelog/constants.ts'
import type { ChangelogEntry, ChangelogType } from '../../../features/changelog/types.ts'
import { useIsMobile } from '../../../hooks/useIsMobile.ts'
import { formatDateLong } from '../../../utils/format.ts'
import styles from './ChangelogViewerModal.module.css'

interface ChangelogViewerModalProps {
  isOpen: boolean
  onClose: () => void
  onDismissToday: () => void
  entries: ChangelogEntry[]
}

const typeBadgeVariant: Record<ChangelogType, 'info' | 'success' | 'danger'> = {
  NOTICE: 'info',
  UPDATE: 'success',
  URGENT: 'danger',
}

// 헤더 아이콘 클릭(수동) + 로그인/새로고침 직후(자동, Header.tsx) 양쪽에서 쓰는 공지사항
// 뷰어 — 왼쪽은 제목/날짜만 보이는 목록, 오른쪽은 선택한 공지의 전체 내용(리치 텍스트).
// 기본 선택은 항상 맨 위(entries는 released_at 내림차순으로 이미 정렬돼 들어옴)
export default function ChangelogViewerModal({ isOpen, onClose, onDismissToday, entries }: ChangelogViewerModalProps) {
  // 모바일(바텀시트 폭)에서는 2단 패널 대신 카드 목록 → 탭하면 상세, 뒤로가기로 목록 복귀
  // 하는 2단계 네비게이션으로 따로 보여줌(2026-11-22)
  const isMobile = useIsMobile(767)
  const [selectedId, setSelectedId] = useState(entries[0]?.id)
  const [mobileSelectedId, setMobileSelectedId] = useState<string | null>(null)

  // 모달이 새로 열릴 때마다(또는 목록이 바뀔 때) 선택을 초기 상태로 — 렌더링 중 비교 패턴
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen)
    if (isOpen) {
      setSelectedId(entries[0]?.id)
      setMobileSelectedId(null)
    }
  }

  const selected = entries.find((e) => e.id === selectedId) ?? entries[0] ?? null
  const mobileSelected = entries.find((e) => e.id === mobileSelectedId) ?? null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="공지사항"
      size="lg"
      maxWidth={1000}
      footer={
        <>
          <label className={styles.dismissCheckboxLabel}>
            <input
              type="checkbox"
              className={styles.dismissCheckbox}
              onChange={(e) => { if (e.target.checked) onDismissToday() }}
            />
            오늘 하루 보지 않기
          </label>
          <button className={styles.closeBtn} onClick={onClose}>닫기</button>
        </>
      }
    >
      {entries.length === 0 ? (
        <div className={styles.empty}>아직 공지사항이 없어요</div>
      ) : isMobile ? (
        mobileSelected ? (
          <div className={styles.mobileDetail}>
            <button
              type="button"
              className={styles.mobileBackBtn}
              onClick={() => setMobileSelectedId(null)}
            >
              <MdArrowBack size={18} />
              목록으로
            </button>
            <div className={styles.detailHeader}>
              <StatusBadge label={changelogTypeLabel[mobileSelected.type]} variant={typeBadgeVariant[mobileSelected.type]} />
              {mobileSelected.version && <span className={styles.version}>v{mobileSelected.version}</span>}
              <span className={styles.date}>{formatDateLong(mobileSelected.released_at)}</span>
            </div>
            <h2 className={styles.title}>{mobileSelected.title}</h2>
            <div
              className={styles.content}
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(mobileSelected.description) }}
            />
          </div>
        ) : (
          <div className={styles.mobileCardList}>
            {entries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className={`${styles.mobileCard} ${styles[`listItem${entry.type}`]}`}
                onClick={() => setMobileSelectedId(entry.id)}
              >
                <div className={styles.detailHeader}>
                  <StatusBadge label={changelogTypeLabel[entry.type]} variant={typeBadgeVariant[entry.type]} />
                  {entry.version && <span className={styles.version}>v{entry.version}</span>}
                  <span className={styles.date}>{formatDateLong(entry.released_at)}</span>
                </div>
                <span className={styles.mobileCardTitle}>{entry.title}</span>
              </button>
            ))}
          </div>
        )
      ) : (
        <div className={styles.layout}>
          <div className={styles.list}>
            {entries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className={`${styles.listItem} ${styles[`listItem${entry.type}`]} ${entry.id === selected?.id ? styles.listItemActive : ''}`}
                onClick={() => setSelectedId(entry.id)}
              >
                <span className={styles.listItemTitle}>{entry.title}</span>
                <span className={styles.listItemDate}>{formatDateLong(entry.released_at)}</span>
              </button>
            ))}
          </div>

          {selected && (
            <div className={styles.detail}>
              <div className={styles.detailHeader}>
                <StatusBadge label={changelogTypeLabel[selected.type]} variant={typeBadgeVariant[selected.type]} />
                {selected.version && <span className={styles.version}>v{selected.version}</span>}
                <span className={styles.date}>{formatDateLong(selected.released_at)}</span>
              </div>
              <h2 className={styles.title}>{selected.title}</h2>
              <div
                className={styles.content}
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(selected.description) }}
              />
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
