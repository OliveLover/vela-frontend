import { useEffect, useRef, useState } from 'react'
import { MdClose, MdPictureAsPdf, MdUpload } from 'react-icons/md'
import { useSettings, useUpdateSettings } from '../../../features/settings/api/useSettings.ts'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import { useAuthStore } from '../../../store/authStore.ts'
import styles from './SettingsPage.module.css'

interface BusinessInfo {
  registration_number: string
  owner_name: string
  address: string
  document: File | null
  documentUrl?: string
}

export default function SettingsPage() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''

  const { data: settings, isLoading } = useSettings(userId)
  const updateMut = useUpdateSettings(userId)

  const [shopEditing, setShopEditing] = useState(false)
  const [businessEditing, setBusinessEditing] = useState(false)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [slotInterval, setSlotInterval] = useState(30)

  const [businessInfo, setBusinessInfo] = useState<BusinessInfo>({
    registration_number: '',
    owner_name: '',
    address: '',
    document: null,
  })
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [documentPreview, setDocumentPreview] = useState<string | null>(null)
  const [documentType, setDocumentType] = useState<'image' | 'pdf' | null>(null)

  useEffect(() => {
    if (!settings) return
    setName(settings.name)
    setPhone(settings.phone)
    setAddress(settings.address)
    setSlotInterval(settings.slot_interval)
  }, [settings])

  const handleShopSave = () => {
    updateMut.mutate(
      { name, phone, address, slot_interval: slotInterval },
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

          <div className={styles.fieldGroup}>
            <h3 className={styles.fieldGroupTitle}>예약 슬롯 간격</h3>
            <div className={styles.field}>
              <label className={styles.label}>예약 단위 시간</label>
              <div className={styles.slotChips}>
                {[10, 30, 60].map((v) => (
                  <button
                    key={v}
                    className={`${styles.slotChip} ${slotInterval === v ? styles.slotChipActive : ''}`}
                    onClick={() => shopEditing && setSlotInterval(v)}
                    disabled={!shopEditing}
                  >
                    {v}분
                  </button>
                ))}
              </div>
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
    </div>
  )
}
