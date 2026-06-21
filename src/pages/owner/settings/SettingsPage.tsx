import { useEffect, useRef, useState } from 'react'
import { MdAdd, MdCheck, MdClose, MdDelete, MdEdit, MdPictureAsPdf, MdUpload } from 'react-icons/md'
import { useDeleteHoliday, useSettings, useUpdateSettings, useUpsertHoliday } from '../../../features/settings/api/useSettings.ts'
import type { ShopHourItem, ShopSettings } from '../../../features/settings/types.ts'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import { useAuthStore } from '../../../store/authStore.ts'
import styles from './SettingsPage.module.css'

// day_of_week: 0=일, 1=월, ..., 6=토
const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const
const DAYS_ORDER = [1, 2, 3, 4, 5, 6, 0] as const // 월~일 순서로 표시

const DEFAULT_HOURS: ShopHourItem[] = Array.from({ length: 7 }, (_, dow) => ({
  day_of_week: dow,
  is_open: dow !== 0 && dow !== 6,
  open_time: '09:00',
  close_time: '18:00',
}))

interface BusinessInfo {
  registration_number: string
  owner_name: string
  address: string
  document: File | null
  documentUrl?: string
}

type Tab = 'shop' | 'hours' | 'holidays'

function settingsToHoursMap(hours: ShopHourItem[]): Record<number, ShopHourItem> {
  const map: Record<number, ShopHourItem> = {}
  for (const h of hours) map[h.day_of_week] = h
  return map
}

function mergeWithDefaults(hours: ShopHourItem[]): ShopHourItem[] {
  const map = settingsToHoursMap(hours)
  return DEFAULT_HOURS.map((def) => map[def.day_of_week] ?? def)
}

export default function SettingsPage() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''

  const { data: settings, isLoading } = useSettings(userId)
  const updateMut = useUpdateSettings(userId)
  const upsertHolidayMut = useUpsertHoliday(userId)
  const deleteHolidayMut = useDeleteHoliday(userId)

  const [activeTab, setActiveTab] = useState<Tab>('shop')
  const [shopEditing, setShopEditing] = useState(false)
  const [businessEditing, setBusinessEditing] = useState(false)
  const [hoursEditing, setHoursEditing] = useState(false)

  // 매장 정보 draft state
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [slotInterval, setSlotInterval] = useState(30)
  const [hours, setHours] = useState<ShopHourItem[]>(DEFAULT_HOURS)
  const [newHoliday, setNewHoliday] = useState('')
  const [newReason, setNewReason] = useState('')
  const [addingHoliday, setAddingHoliday] = useState(false)
  const [editingReasonDate, setEditingReasonDate] = useState<string | null>(null)
  const [editingReason, setEditingReason] = useState('')

  // 사업자 정보 (로컬 전용)
  const [businessInfo, setBusinessInfo] = useState<BusinessInfo>({
    registration_number: '',
    owner_name: '',
    address: '',
    document: null,
  })
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [documentPreview, setDocumentPreview] = useState<string | null>(null)
  const [documentType, setDocumentType] = useState<'image' | 'pdf' | null>(null)

  // API 데이터 로드 시 draft 초기화
  useEffect(() => {
    if (!settings) return
    setName(settings.name)
    setPhone(settings.phone)
    setAddress(settings.address)
    setSlotInterval(settings.slot_interval)
    setHours(mergeWithDefaults(settings.hours))
  }, [settings])

  const handleShopSave = () => {
    updateMut.mutate(
      { name, phone, address, slot_interval: slotInterval, hours },
      { onSuccess: () => setShopEditing(false) }
    )
  }

  const handleShopCancel = () => {
    if (settings) {
      setName(settings.name)
      setPhone(settings.phone)
      setAddress(settings.address)
      setSlotInterval(settings.slot_interval)
    }
    setShopEditing(false)
  }

  const handleHoursSave = () => {
    updateMut.mutate(
      { name, phone, address, slot_interval: slotInterval, hours },
      { onSuccess: () => setHoursEditing(false) }
    )
  }

  const handleHoursCancel = () => {
    if (settings) {
      setHours(mergeWithDefaults(settings.hours))
      setSlotInterval(settings.slot_interval)
    }
    setHoursEditing(false)
  }

  const toggleHour = (dow: number) => {
    setHours((prev) =>
      prev.map((h) => (h.day_of_week === dow ? { ...h, is_open: !h.is_open } : h))
    )
  }

  const updateHourTime = (dow: number, field: 'open_time' | 'close_time', value: string) => {
    setHours((prev) =>
      prev.map((h) => (h.day_of_week === dow ? { ...h, [field]: value } : h))
    )
  }

  const addHoliday = () => {
    if (!newHoliday) return
    upsertHolidayMut.mutate(
      { date: newHoliday, reason: newReason.trim() },
      { onSuccess: () => { setNewHoliday(''); setNewReason(''); setAddingHoliday(false) } }
    )
  }

  const cancelAddHoliday = () => {
    setNewHoliday('')
    setNewReason('')
    setAddingHoliday(false)
  }

  const startEditReason = (date: string, reason: string) => {
    setEditingReasonDate(date)
    setEditingReason(reason)
  }

  const saveEditReason = (date: string) => {
    upsertHolidayMut.mutate(
      { date, reason: editingReason.trim() },
      { onSuccess: () => { setEditingReasonDate(null); setEditingReason('') } }
    )
  }

  const removeHoliday = (date: string) => {
    deleteHolidayMut.mutate(date)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBusinessInfo((prev) => ({ ...prev, document: file }))
    if (file.type === 'application/pdf') {
      setDocumentType('pdf')
      setDocumentPreview(null)
    } else {
      setDocumentType('image')
      const reader = new FileReader()
      reader.onload = (ev) => setDocumentPreview(ev.target?.result as string)
      reader.readAsDataURL(file)
    }
  }

  const handleRemoveDocument = () => {
    setBusinessInfo((prev) => ({ ...prev, document: null, documentUrl: undefined }))
    setDocumentPreview(null)
    setDocumentType(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const formatDate = (date: string) => {
    const d = new Date(date + 'T00:00:00')
    const label = d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })
    return `${label} (${DAY_LABELS[d.getDay()]})`
  }

  if (isLoading) {
    return (
      <div className={styles.pageLoader}>
        <Spinner />
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>매장 설정</h1>
          <p className={styles.subtitle}>매장 정보를 관리합니다</p>
        </div>
      </div>

      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'shop' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('shop')}
        >
          매장 정보
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'hours' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('hours')}
        >
          영업 시간
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'holidays' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('holidays')}
        >
          지정 휴무일
        </button>
      </div>

      {/* ─── 매장 정보 탭 ────────────────────────── */}
      {activeTab === 'shop' && (
        <>
          {/* 기본 정보 섹션 */}
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionTitle}>기본 정보</span>
              {shopEditing ? (
                <div className={styles.editActions}>
                  <button className={styles.cancelBtn} onClick={handleShopCancel}>취소</button>
                  <button
                    className={styles.saveBtn}
                    onClick={handleShopSave}
                    disabled={updateMut.isPending}
                  >
                    {updateMut.isPending ? '저장 중...' : '저장'}
                  </button>
                </div>
              ) : (
                <button className={styles.editBtn} onClick={() => setShopEditing(true)}>수정</button>
              )}
            </div>

            <div className={styles.form}>
              <div className={styles.fieldGroup}>
                <div className={styles.row2}>
                  <div className={styles.field}>
                    <label className={styles.label}>매장명</label>
                    {shopEditing ? (
                      <input className={styles.input} value={name} onChange={(e) => setName(e.target.value)} />
                    ) : (
                      <p className={styles.value}>{name || '-'}</p>
                    )}
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label}>전화번호</label>
                    {shopEditing ? (
                      <input className={styles.input} value={phone} onChange={(e) => setPhone(e.target.value)} />
                    ) : (
                      <p className={styles.value}>{phone || '-'}</p>
                    )}
                  </div>
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>주소</label>
                  {shopEditing ? (
                    <input className={styles.input} value={address} onChange={(e) => setAddress(e.target.value)} />
                  ) : (
                    <p className={styles.value}>{address || '-'}</p>
                  )}
                </div>
              </div>

            </div>
          </div>

          {/* 사업자 정보 섹션 */}
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionTitle}>사업자 정보</span>
              {businessEditing ? (
                <div className={styles.editActions}>
                  <button className={styles.cancelBtn} onClick={() => setBusinessEditing(false)}>취소</button>
                  <button className={styles.saveBtn} onClick={() => setBusinessEditing(false)}>저장</button>
                </div>
              ) : (
                <button className={styles.editBtn} onClick={() => setBusinessEditing(true)}>수정</button>
              )}
            </div>

            <div className={styles.form}>
              <div className={styles.fieldGroup}>
                <div className={styles.row2}>
                  <div className={styles.field}>
                    <label className={styles.label}>사업자등록번호</label>
                    {businessEditing ? (
                      <input
                        className={styles.input}
                        placeholder="000-00-00000"
                        value={businessInfo.registration_number}
                        onChange={(e) => setBusinessInfo({ ...businessInfo, registration_number: e.target.value })}
                      />
                    ) : (
                      <p className={styles.value}>{businessInfo.registration_number || '-'}</p>
                    )}
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label}>대표자명</label>
                    {businessEditing ? (
                      <input
                        className={styles.input}
                        placeholder="홍길동"
                        value={businessInfo.owner_name}
                        onChange={(e) => setBusinessInfo({ ...businessInfo, owner_name: e.target.value })}
                      />
                    ) : (
                      <p className={styles.value}>{businessInfo.owner_name || '-'}</p>
                    )}
                  </div>
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>사업장 주소</label>
                  {businessEditing ? (
                    <input
                      className={styles.input}
                      placeholder="사업장 주소를 입력하세요"
                      value={businessInfo.address}
                      onChange={(e) => setBusinessInfo({ ...businessInfo, address: e.target.value })}
                    />
                  ) : (
                    <p className={styles.value}>{businessInfo.address || '-'}</p>
                  )}
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <h3 className={styles.fieldGroupTitle}>사업자등록증</h3>
                <p className={styles.fieldDesc}>이미지(JPG, PNG) 또는 PDF 파일을 업로드하세요</p>

                {(documentPreview || businessInfo.documentUrl || businessInfo.document) && (
                  <div className={styles.documentPreview}>
                    {documentType === 'image' && documentPreview ? (
                      <img src={documentPreview} alt="사업자등록증" className={styles.documentImage} />
                    ) : (
                      <div className={styles.pdfPreview}>
                        <MdPictureAsPdf size={40} className={styles.pdfIcon} />
                        <span className={styles.pdfName}>
                          {businessInfo.document?.name ?? '사업자등록증.pdf'}
                        </span>
                      </div>
                    )}
                    {businessEditing && (
                      <button className={styles.documentRemove} onClick={handleRemoveDocument}>
                        <MdClose size={16} />
                      </button>
                    )}
                  </div>
                )}

                {businessEditing && !businessInfo.document && !businessInfo.documentUrl && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      className={styles.fileInput}
                      onChange={handleFileChange}
                    />
                    <button className={styles.uploadBtn} onClick={() => fileInputRef.current?.click()}>
                      <MdUpload size={18} />
                      파일 업로드
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ─── 영업 시간 탭 ────────────────────────── */}
      {activeTab === 'hours' && (
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>영업 시간</span>
            {hoursEditing ? (
              <div className={styles.editActions}>
                <button className={styles.cancelBtn} onClick={handleHoursCancel}>취소</button>
                <button
                  className={styles.saveBtn}
                  onClick={handleHoursSave}
                  disabled={updateMut.isPending}
                >
                  {updateMut.isPending ? '저장 중...' : '저장'}
                </button>
              </div>
            ) : (
              <button className={styles.editBtn} onClick={() => setHoursEditing(true)}>수정</button>
            )}
          </div>

          <div className={styles.form}>
            <div className={styles.fieldGroup}>
              <h3 className={styles.fieldGroupTitle}>예약 슬롯 간격</h3>
              <div className={styles.field}>
                <label className={styles.label}>예약 단위 시간</label>
                <div className={styles.slotChips}>
                  {[10, 30, 60].map((v) => (
                    <button
                      key={v}
                      className={`${styles.slotChip} ${slotInterval === v ? styles.slotChipActive : ''}`}
                      onClick={() => hoursEditing && setSlotInterval(v)}
                      disabled={!hoursEditing}
                    >
                      {v}분
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <h3 className={styles.fieldGroupTitle}>요일별 영업 시간</h3>
              <div className={styles.hoursTable}>
                {DAYS_ORDER.map((dow) => {
                  const hour = hours.find((h) => h.day_of_week === dow)
                  if (!hour) return null
                  return (
                    <div
                      key={dow}
                      className={`${styles.hourRow} ${!hour.is_open ? styles.hourRowClosed : ''}`}
                    >
                      <span className={styles.dayLabel}>{DAY_LABELS[dow]}</span>
                      <button
                        className={`${styles.openToggle} ${hour.is_open ? styles.openToggleOn : styles.openToggleOff}`}
                        onClick={() => hoursEditing && toggleHour(dow)}
                        disabled={!hoursEditing}
                      >
                        {hour.is_open ? '영업' : '휴무'}
                      </button>
                      {hoursEditing ? (
                        <div className={styles.timeRange}>
                          <input
                            className={styles.timeInput}
                            type="time"
                            value={hour.open_time}
                            onChange={(e) => updateHourTime(dow, 'open_time', e.target.value)}
                            disabled={!hour.is_open}
                          />
                          <span className={styles.timeSep}>~</span>
                          <input
                            className={styles.timeInput}
                            type="time"
                            value={hour.close_time}
                            onChange={(e) => updateHourTime(dow, 'close_time', e.target.value)}
                            disabled={!hour.is_open}
                          />
                        </div>
                      ) : (
                        <span className={styles.timeText}>
                          {hour.open_time} ~ {hour.close_time}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ─── 지정 휴무일 탭 ──────────────────────── */}
      {activeTab === 'holidays' && (
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>지정 휴무일</span>
          </div>

          <div className={styles.form}>
            <div className={styles.fieldGroup}>
              <p className={styles.fieldDesc}>공휴일, 임시 휴무 등 특정 날짜를 지정하세요</p>

              {(settings?.holidays ?? []).length === 0 && !addingHoliday && (
                <p className={styles.empty}>지정 휴무일이 없습니다</p>
              )}

              {(settings?.holidays ?? []).length > 0 && (
                <div className={styles.holidayList}>
                  {(settings?.holidays ?? []).map((h) => (
                    <div key={h.date} className={styles.holidayRow}>
                      <span className={styles.holidayRowDate}>{formatDate(h.date)}</span>
                      {editingReasonDate === h.date ? (
                        <input
                          className={`${styles.holidayAddReason} ${styles.holidayReasonInlineInput}`}
                          type="text"
                          value={editingReason}
                          onChange={(e) => setEditingReason(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && saveEditReason(h.date)}
                          autoFocus
                        />
                      ) : (
                        <span className={styles.holidayRowReason}>
                          {h.reason || '-'}
                        </span>
                      )}
                      <div className={styles.holidayRowActions}>
                        {editingReasonDate === h.date ? (
                          <>
                            <button
                              className={`${styles.holidayIconBtn} ${styles.holidayIconBtnConfirm}`}
                              onClick={() => saveEditReason(h.date)}
                              title="저장"
                            >
                              <MdCheck size={16} />
                            </button>
                            <button
                              className={styles.holidayIconBtn}
                              onClick={() => setEditingReasonDate(null)}
                              title="취소"
                            >
                              <MdClose size={16} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              className={styles.holidayIconBtn}
                              onClick={() => startEditReason(h.date, h.reason)}
                              title="사유 수정"
                            >
                              <MdEdit size={16} />
                            </button>
                            <button
                              className={`${styles.holidayIconBtn} ${styles.holidayIconBtnDelete}`}
                              onClick={() => removeHoliday(h.date)}
                              disabled={deleteHolidayMut.isPending}
                              title="삭제"
                            >
                              <MdDelete size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {addingHoliday ? (
                <div className={styles.holidayAddRow}>
                  <input
                    className={styles.holidayAddDate}
                    type="date"
                    value={newHoliday}
                    onChange={(e) => setNewHoliday(e.target.value)}
                  />
                  <input
                    className={styles.holidayAddReason}
                    type="text"
                    placeholder="지정 사유 (선택)"
                    value={newReason}
                    onChange={(e) => setNewReason(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addHoliday()}
                  />
                  <div className={styles.holidayRowActions}>
                    <button
                      className={`${styles.holidayIconBtn} ${styles.holidayIconBtnConfirm}`}
                      onClick={addHoliday}
                      disabled={!newHoliday || upsertHolidayMut.isPending}
                      title="확인"
                    >
                      <MdCheck size={16} />
                    </button>
                    <button
                      className={styles.holidayIconBtn}
                      onClick={cancelAddHoliday}
                      title="취소"
                    >
                      <MdClose size={16} />
                    </button>
                  </div>
                </div>
              ) : (
                <button className={styles.holidayAddTrigger} onClick={() => setAddingHoliday(true)}>
                  <MdAdd size={16} />
                  휴무일 추가
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
