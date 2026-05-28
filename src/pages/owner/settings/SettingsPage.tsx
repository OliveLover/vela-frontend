import { useRef, useState } from 'react'
import { MdAdd, MdClose, MdPictureAsPdf, MdUpload } from 'react-icons/md'
import styles from './SettingsPage.module.css'

const DAYS = ['월', '화', '수', '목', '금', '토', '일'] as const
type Day = (typeof DAYS)[number]

interface BusinessHour {
  open: boolean
  start: string
  end: string
}

interface ShopInfo {
  name: string
  phone: string
  address: string
  businessHours: Record<Day, BusinessHour>
  regularHolidays: Day[]
  specialHolidays: string[]
}

interface BusinessInfo {
  registration_number: string
  owner_name: string
  address: string
  document: File | null
  documentUrl?: string
}

const defaultBusinessHours: Record<Day, BusinessHour> = {
  월: { open: true, start: '09:00', end: '20:00' },
  화: { open: true, start: '09:00', end: '20:00' },
  수: { open: true, start: '09:00', end: '20:00' },
  목: { open: true, start: '09:00', end: '20:00' },
  금: { open: true, start: '09:00', end: '20:00' },
  토: { open: true, start: '10:00', end: '18:00' },
  일: { open: false, start: '10:00', end: '18:00' },
}

const dummyShopInfo: ShopInfo = {
  name: '뷰티살롱 베라',
  phone: '02-1234-5678',
  address: '서울특별시 강남구 테헤란로 123',
  businessHours: defaultBusinessHours,
  regularHolidays: ['일'],
  specialHolidays: ['2026-06-06', '2026-08-15'],
}

const dummyBusinessInfo: BusinessInfo = {
  registration_number: '123-45-67890',
  owner_name: '홍길동',
  address: '서울특별시 강남구 테헤란로 123',
  document: null,
  documentUrl: undefined,
}

type Tab = 'shop' | 'business'

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('shop')
  const [shopInfo, setShopInfo] = useState<ShopInfo>(dummyShopInfo)
  const [businessInfo, setBusinessInfo] =
    useState<BusinessInfo>(dummyBusinessInfo)
  const [shopEditing, setShopEditing] = useState(false)
  const [businessEditing, setBusinessEditing] = useState(false)
  const [newHoliday, setNewHoliday] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [documentPreview, setDocumentPreview] = useState<string | null>(null)
  const [documentType, setDocumentType] = useState<'image' | 'pdf' | null>(null)

  const handleShopSave = () => {
    // TODO: API 연동
    setShopEditing(false)
  }

  const handleBusinessSave = () => {
    // TODO: API 연동
    setBusinessEditing(false)
  }

  const toggleBusinessHour = (day: Day) => {
    setShopInfo((prev) => ({
      ...prev,
      businessHours: {
        ...prev.businessHours,
        [day]: {
          ...prev.businessHours[day],
          open: !prev.businessHours[day].open,
        },
      },
    }))
  }

  const updateBusinessHour = (
    day: Day,
    field: 'start' | 'end',
    value: string
  ) => {
    setShopInfo((prev) => ({
      ...prev,
      businessHours: {
        ...prev.businessHours,
        [day]: { ...prev.businessHours[day], [field]: value },
      },
    }))
  }

  const toggleRegularHoliday = (day: Day) => {
    setShopInfo((prev) => ({
      ...prev,
      regularHolidays: prev.regularHolidays.includes(day)
        ? prev.regularHolidays.filter((d) => d !== day)
        : [...prev.regularHolidays, day],
    }))
  }

  const addSpecialHoliday = () => {
    if (!newHoliday || shopInfo.specialHolidays.includes(newHoliday)) return
    setShopInfo((prev) => ({
      ...prev,
      specialHolidays: [...prev.specialHolidays, newHoliday].sort(),
    }))
    setNewHoliday('')
  }

  const removeSpecialHoliday = (date: string) => {
    setShopInfo((prev) => ({
      ...prev,
      specialHolidays: prev.specialHolidays.filter((d) => d !== date),
    }))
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
    setBusinessInfo((prev) => ({
      ...prev,
      document: null,
      documentUrl: undefined,
    }))
    setDocumentPreview(null)
    setDocumentType(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>매장 설정</h1>
          <p className={styles.subtitle}>매장 정보를 관리합니다</p>
        </div>
      </div>

      {/* 탭 */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'shop' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('shop')}
        >
          매장 정보
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'business' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('business')}
        >
          사업자 정보
        </button>
      </div>

      {/* ─── 매장 정보 ───────────────────────────── */}
      {activeTab === 'shop' && (
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>매장 정보</span>
            {shopEditing ? (
              <div className={styles.editActions}>
                <button
                  className={styles.cancelBtn}
                  onClick={() => setShopEditing(false)}
                >
                  취소
                </button>
                <button className={styles.saveBtn} onClick={handleShopSave}>
                  저장
                </button>
              </div>
            ) : (
              <button
                className={styles.editBtn}
                onClick={() => setShopEditing(true)}
              >
                수정
              </button>
            )}
          </div>

          <div className={styles.form}>
            {/* 기본 정보 */}
            <div className={styles.fieldGroup}>
              <h3 className={styles.fieldGroupTitle}>기본 정보</h3>
              <div className={styles.row2}>
                <div className={styles.field}>
                  <label className={styles.label}>매장명</label>
                  {shopEditing ? (
                    <input
                      className={styles.input}
                      value={shopInfo.name}
                      onChange={(e) =>
                        setShopInfo({ ...shopInfo, name: e.target.value })
                      }
                    />
                  ) : (
                    <p className={styles.value}>{shopInfo.name}</p>
                  )}
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>전화번호</label>
                  {shopEditing ? (
                    <input
                      className={styles.input}
                      value={shopInfo.phone}
                      onChange={(e) =>
                        setShopInfo({ ...shopInfo, phone: e.target.value })
                      }
                    />
                  ) : (
                    <p className={styles.value}>{shopInfo.phone}</p>
                  )}
                </div>
              </div>
              <div className={styles.field}>
                <label className={styles.label}>주소</label>
                {shopEditing ? (
                  <input
                    className={styles.input}
                    value={shopInfo.address}
                    onChange={(e) =>
                      setShopInfo({ ...shopInfo, address: e.target.value })
                    }
                  />
                ) : (
                  <p className={styles.value}>{shopInfo.address}</p>
                )}
              </div>
            </div>

            {/* 영업 시간 */}
            <div className={styles.fieldGroup}>
              <h3 className={styles.fieldGroupTitle}>영업 시간</h3>
              <div className={styles.hoursTable}>
                {DAYS.map((day) => {
                  const hour = shopInfo.businessHours[day]
                  return (
                    <div
                      key={day}
                      className={`${styles.hourRow} ${!hour.open ? styles.hourRowClosed : ''}`}
                    >
                      <span className={styles.dayLabel}>{day}</span>
                      <button
                        className={`${styles.openToggle} ${hour.open ? styles.openToggleOn : ''}`}
                        onClick={() => shopEditing && toggleBusinessHour(day)}
                        disabled={!shopEditing}
                      >
                        {hour.open ? '영업' : '휴무'}
                      </button>
                      {hour.open ? (
                        <div className={styles.timeRange}>
                          <input
                            className={styles.timeInput}
                            type="time"
                            value={hour.start}
                            disabled={!shopEditing}
                            onChange={(e) =>
                              updateBusinessHour(day, 'start', e.target.value)
                            }
                          />
                          <span className={styles.timeSep}>~</span>
                          <input
                            className={styles.timeInput}
                            type="time"
                            value={hour.end}
                            disabled={!shopEditing}
                            onChange={(e) =>
                              updateBusinessHour(day, 'end', e.target.value)
                            }
                          />
                        </div>
                      ) : (
                        <span className={styles.closedLabel}>휴무일</span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* 정기 휴무일 */}
            <div className={styles.fieldGroup}>
              <h3 className={styles.fieldGroupTitle}>정기 휴무일</h3>
              <p className={styles.fieldDesc}>
                매주 정해진 휴무 요일을 선택하세요
              </p>
              <div className={styles.dayChips}>
                {DAYS.map((day) => (
                  <button
                    key={day}
                    className={`${styles.dayChip} ${shopInfo.regularHolidays.includes(day) ? styles.dayChipActive : ''}`}
                    onClick={() => shopEditing && toggleRegularHoliday(day)}
                    disabled={!shopEditing}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>

            {/* 지정 휴무일 */}
            <div className={styles.fieldGroup}>
              <h3 className={styles.fieldGroupTitle}>지정 휴무일</h3>
              <p className={styles.fieldDesc}>
                공휴일, 임시 휴무 등 특정 날짜를 지정하세요
              </p>
              {shopEditing && (
                <div className={styles.holidayAdd}>
                  <input
                    className={styles.input}
                    type="date"
                    value={newHoliday}
                    onChange={(e) => setNewHoliday(e.target.value)}
                  />
                  <button
                    className={styles.addHolidayBtn}
                    onClick={addSpecialHoliday}
                  >
                    <MdAdd size={18} />
                    추가
                  </button>
                </div>
              )}
              <div className={styles.holidayList}>
                {shopInfo.specialHolidays.length === 0 ? (
                  <p className={styles.empty}>지정 휴무일이 없습니다</p>
                ) : (
                  shopInfo.specialHolidays.map((date) => (
                    <div key={date} className={styles.holidayItem}>
                      <span className={styles.holidayDate}>
                        {formatDate(date)}
                      </span>
                      {shopEditing && (
                        <button
                          className={styles.holidayRemove}
                          onClick={() => removeSpecialHoliday(date)}
                        >
                          <MdClose size={14} />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── 사업자 정보 ─────────────────────────── */}
      {activeTab === 'business' && (
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>사업자 정보</span>
            {businessEditing ? (
              <div className={styles.editActions}>
                <button
                  className={styles.cancelBtn}
                  onClick={() => setBusinessEditing(false)}
                >
                  취소
                </button>
                <button className={styles.saveBtn} onClick={handleBusinessSave}>
                  저장
                </button>
              </div>
            ) : (
              <button
                className={styles.editBtn}
                onClick={() => setBusinessEditing(true)}
              >
                수정
              </button>
            )}
          </div>

          <div className={styles.form}>
            <div className={styles.fieldGroup}>
              <h3 className={styles.fieldGroupTitle}>사업자 정보</h3>
              <div className={styles.row2}>
                <div className={styles.field}>
                  <label className={styles.label}>사업자등록번호</label>
                  {businessEditing ? (
                    <input
                      className={styles.input}
                      placeholder="000-00-00000"
                      value={businessInfo.registration_number}
                      onChange={(e) =>
                        setBusinessInfo({
                          ...businessInfo,
                          registration_number: e.target.value,
                        })
                      }
                    />
                  ) : (
                    <p className={styles.value}>
                      {businessInfo.registration_number || '-'}
                    </p>
                  )}
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>대표자명</label>
                  {businessEditing ? (
                    <input
                      className={styles.input}
                      placeholder="홍길동"
                      value={businessInfo.owner_name}
                      onChange={(e) =>
                        setBusinessInfo({
                          ...businessInfo,
                          owner_name: e.target.value,
                        })
                      }
                    />
                  ) : (
                    <p className={styles.value}>
                      {businessInfo.owner_name || '-'}
                    </p>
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
                    onChange={(e) =>
                      setBusinessInfo({
                        ...businessInfo,
                        address: e.target.value,
                      })
                    }
                  />
                ) : (
                  <p className={styles.value}>{businessInfo.address || '-'}</p>
                )}
              </div>
            </div>

            {/* 사업자등록증 */}
            <div className={styles.fieldGroup}>
              <h3 className={styles.fieldGroupTitle}>사업자등록증</h3>
              <p className={styles.fieldDesc}>
                이미지(JPG, PNG) 또는 PDF 파일을 업로드하세요
              </p>

              {/* 미리보기 */}
              {(documentPreview ||
                businessInfo.documentUrl ||
                businessInfo.document) && (
                <div className={styles.documentPreview}>
                  {documentType === 'image' && documentPreview ? (
                    <img
                      src={documentPreview}
                      alt="사업자등록증"
                      className={styles.documentImage}
                    />
                  ) : (
                    <div className={styles.pdfPreview}>
                      <MdPictureAsPdf size={40} className={styles.pdfIcon} />
                      <span className={styles.pdfName}>
                        {businessInfo.document?.name ?? '사업자등록증.pdf'}
                      </span>
                    </div>
                  )}
                  {businessEditing && (
                    <button
                      className={styles.documentRemove}
                      onClick={handleRemoveDocument}
                    >
                      <MdClose size={16} />
                    </button>
                  )}
                </div>
              )}

              {/* 업로드 버튼 */}
              {businessEditing &&
                !businessInfo.document &&
                !businessInfo.documentUrl && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      className={styles.fileInput}
                      onChange={handleFileChange}
                    />
                    <button
                      className={styles.uploadBtn}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <MdUpload size={18} />
                      파일 업로드
                    </button>
                  </>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
