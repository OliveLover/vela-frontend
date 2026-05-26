import { useEffect, useState } from 'react'
import Calendar from '../../../components/ui/calendar/Calendar.tsx'
import Modal from '../../../components/ui/modal/Modal.tsx'
import styles from './CustomerFormModal.module.css'
import type { Customer } from './CustomersPage.tsx'
import type { TreatmentHistory } from './TreatmentHistoryModal.tsx'
import TreatmentHistoryModal from './TreatmentHistoryModal.tsx'

const dummyHistories: Record<string, TreatmentHistory[]> = {
  '1': [
    {
      history_id: 'h1',
      date: '2026-05-10',
      service_name: '커트',
      before_photos: [
        'https://picsum.photos/800/800?random=10',
        'https://picsum.photos/800/800?random=11',
        'https://picsum.photos/800/800?random=12',
        'https://picsum.photos/800/800?random=13',
        'https://picsum.photos/800/800?random=14',
      ],
      after_photos: [
        'https://picsum.photos/800/800?random=15',
        'https://picsum.photos/800/800?random=16',
        'https://picsum.photos/800/800?random=17',
        'https://picsum.photos/800/800?random=18',
        'https://picsum.photos/800/800?random=19',
        'https://picsum.photos/800/800?random=20',
        'https://picsum.photos/800/800?random=21',
      ],
      memo: '5cm 단발 커트',
    },
    {
      history_id: 'h2',
      date: '2026-05-10',
      service_name: '염색',
      before_photos: [
        'https://picsum.photos/800/800?random=22',
        'https://picsum.photos/800/800?random=23',
      ],
      after_photos: [
        'https://picsum.photos/800/800?random=24',
        'https://picsum.photos/800/800?random=25',
        'https://picsum.photos/800/800?random=26',
      ],
      memo: '애쉬 브라운',
    },
    {
      history_id: 'h3',
      date: '2026-03-22',
      service_name: '파마',
      before_photos: [],
      after_photos: [
        'https://picsum.photos/800/800?random=27',
        'https://picsum.photos/800/800?random=28',
      ],
      memo: '웨이브 파마',
    },
  ],
  '3': [
    {
      history_id: 'h4',
      date: '2026-05-18',
      service_name: '커트',
      before_photos: [
        'https://picsum.photos/800/800?random=29',
        'https://picsum.photos/800/800?random=30',
        'https://picsum.photos/800/800?random=31',
      ],
      after_photos: [
        'https://picsum.photos/800/800?random=32',
        'https://picsum.photos/800/800?random=33',
        'https://picsum.photos/800/800?random=34',
        'https://picsum.photos/800/800?random=35',
      ],
    },
  ],
}

interface CustomerFormModalProps {
  isOpen: boolean
  onClose: () => void
  customer: Customer | null
  onSave: (
    data: Omit<
      Customer,
      | 'customer_id'
      | 'created_at'
      | 'visit_count'
      | 'no_show_count'
      | 'cancel_count'
    >
  ) => void
}

type Tab = 'basic' | 'history'

const defaultForm = {
  name: '',
  phone: '',
  memo: '',
  last_visited_at: undefined as string | undefined,
  is_blacklisted: false,
  blacklist_reason: '',
}

export default function CustomerFormModal({
  isOpen,
  onClose,
  customer,
  onSave,
}: CustomerFormModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>('basic')
  const [form, setForm] = useState(defaultForm)
  const [historyModalOpen, setHistoryModalOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState<string>('')

  const histories = customer ? (dummyHistories[customer.customer_id] ?? []) : []

  const historiesByDate = histories.reduce<Record<string, TreatmentHistory[]>>(
    (acc, h) => {
      if (!acc[h.date]) acc[h.date] = []
      acc[h.date].push(h)
      return acc
    },
    {}
  )

  const calendarEvents = Object.entries(historiesByDate).map(
    ([date, items]) => ({
      date,
      count: items.length,
    })
  )

  useEffect(() => {
    if (customer) {
      setForm({
        name: customer.name,
        phone: customer.phone,
        memo: customer.memo ?? '',
        last_visited_at: customer.last_visited_at,
        is_blacklisted: customer.is_blacklisted,
        blacklist_reason: customer.blacklist_reason ?? '',
      })
    } else {
      setForm(defaultForm)
    }
    setActiveTab('basic')
  }, [customer, isOpen])

  const handleDateClick = (date: string) => {
    if (historiesByDate[date]) {
      setSelectedDate(date)
      setHistoryModalOpen(true)
    }
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={customer ? '고객 상세' : '고객 추가'}
        size="md"
        footer={
          activeTab === 'basic' ? (
            <>
              <button className={styles.cancelBtn} onClick={onClose}>
                취소
              </button>
              <button className={styles.saveBtn} onClick={() => onSave(form)}>
                저장
              </button>
            </>
          ) : (
            <button className={styles.cancelBtn} onClick={onClose}>
              닫기
            </button>
          )
        }
      >
        {customer && (
          <div className={styles.tabs}>
            <button
              className={`${styles.tab} ${activeTab === 'basic' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('basic')}
            >
              기본 정보
            </button>
            <button
              className={`${styles.tab} ${activeTab === 'history' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('history')}
            >
              시술 히스토리
            </button>
          </div>
        )}

        {/* 기본 정보 */}
        {activeTab === 'basic' && (
          <div className={styles.form}>
            <div className={styles.row2}>
              <div className={styles.field}>
                <label className={styles.label}>이름</label>
                <input
                  className={styles.input}
                  type="text"
                  placeholder="홍길동"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>전화번호</label>
                <input
                  className={styles.input}
                  type="tel"
                  placeholder="010-0000-0000"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.label}>메모</label>
              <textarea
                className={styles.textarea}
                placeholder="고객 메모 (알러지, 선호 스타일 등)"
                value={form.memo}
                onChange={(e) => setForm({ ...form, memo: e.target.value })}
                rows={3}
              />
            </div>

            {customer && (
              <div className={styles.statsRow}>
                <div className={styles.statItem}>
                  <span className={styles.statValue}>
                    {customer.visit_count}
                  </span>
                  <span className={styles.statLabel}>방문</span>
                </div>
                <div className={styles.statDivider} />
                <div className={styles.statItem}>
                  <span
                    className={`${styles.statValue} ${customer.no_show_count > 0 ? styles.statDanger : ''}`}
                  >
                    {customer.no_show_count}
                  </span>
                  <span className={styles.statLabel}>노쇼</span>
                </div>
                <div className={styles.statDivider} />
                <div className={styles.statItem}>
                  <span className={styles.statValue}>
                    {customer.cancel_count}
                  </span>
                  <span className={styles.statLabel}>취소</span>
                </div>
              </div>
            )}

            <div className={styles.toggleRow}>
              <span className={styles.label}>블랙리스트</span>
              <button
                className={`${styles.toggle} ${form.is_blacklisted ? styles.toggleDanger : ''}`}
                onClick={() =>
                  setForm({ ...form, is_blacklisted: !form.is_blacklisted })
                }
              />
            </div>

            {form.is_blacklisted && (
              <div className={styles.field}>
                <label className={styles.label}>블랙리스트 사유</label>
                <input
                  className={styles.input}
                  type="text"
                  placeholder="사유를 입력하세요"
                  value={form.blacklist_reason}
                  onChange={(e) =>
                    setForm({ ...form, blacklist_reason: e.target.value })
                  }
                />
              </div>
            )}
          </div>
        )}

        {/* 시술 히스토리 */}
        {activeTab === 'history' && (
          <div className={styles.historyWrap}>
            {histories.length === 0 ? (
              <p className={styles.empty}>시술 내역이 없습니다</p>
            ) : (
              <>
                <p className={styles.calendarHint}>
                  시술 기록이 있는 날짜를 탭하세요
                </p>
                <Calendar
                  events={calendarEvents}
                  onDateClick={handleDateClick}
                />
              </>
            )}
          </div>
        )}
      </Modal>

      {/* 시술 슬라이드 모달 */}
      <TreatmentHistoryModal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        date={selectedDate}
        histories={historiesByDate[selectedDate] ?? []}
      />
    </>
  )
}
