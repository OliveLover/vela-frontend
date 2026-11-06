import { useRef, useState } from 'react'
import { MdClose, MdContentCopy, MdPictureAsPdf, MdUpload } from 'react-icons/md'
import {
  useDeleteBusinessDocument,
  useSettings,
  useUpdateBusinessInfo,
  useUpdateSettings,
  useUploadBusinessDocument,
} from '../../../features/settings/api/useSettings.ts'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import { toast } from '../../../store/toastStore.ts'
import { useAuthStore } from '../../../store/authStore.ts'
import styles from './SettingsPage.module.css'

const ALLOWED_DOCUMENT_TYPES = ['image/jpeg', 'image/png', 'application/pdf']

export default function SettingsPage() {
  const { user } = useAuthStore()
  const userId = user?.userId ?? ''

  const { data: settings, isLoading } = useSettings(userId)
  const updateMut = useUpdateSettings(userId)
  const updateBusinessMut = useUpdateBusinessInfo(userId)
  const uploadDocumentMut = useUploadBusinessDocument(userId)
  const deleteDocumentMut = useDeleteBusinessDocument(userId)

  const [shopEditing, setShopEditing] = useState(false)
  const [businessEditing, setBusinessEditing] = useState(false)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')

  const [registrationNumber, setRegistrationNumber] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [businessAddress, setBusinessAddress] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [prevSettings, setPrevSettings] = useState(settings)
  if (settings !== prevSettings) {
    setPrevSettings(settings)
    if (settings) {
      setName(settings.name)
      setPhone(settings.phone)
      setAddress(settings.address)
      setRegistrationNumber(settings.business_registration_number ?? '')
      setOwnerName(settings.business_owner_name ?? '')
      setBusinessAddress(settings.business_address ?? '')
    }
  }

  const handleShopSave = () => {
    updateMut.mutate(
      { name, phone, address },
      { onSuccess: () => setShopEditing(false) }
    )
  }

  const handleShopCancel = () => {
    if (settings) {
      setName(settings.name)
      setPhone(settings.phone)
      setAddress(settings.address)
    }
    setShopEditing(false)
  }

  const handleBusinessSave = () => {
    updateBusinessMut.mutate(
      {
        business_registration_number: registrationNumber || undefined,
        business_owner_name: ownerName || undefined,
        business_address: businessAddress || undefined,
      },
      { onSuccess: () => setBusinessEditing(false) }
    )
  }

  const handleBusinessCancel = () => {
    if (settings) {
      setRegistrationNumber(settings.business_registration_number ?? '')
      setOwnerName(settings.business_owner_name ?? '')
      setBusinessAddress(settings.business_address ?? '')
    }
    setBusinessEditing(false)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!ALLOWED_DOCUMENT_TYPES.includes(file.type)) {
      toast.error('jpg, png, pdf 형식의 파일만 올릴 수 있어요')
      return
    }
    uploadDocumentMut.mutate(file)
  }

  const handleRemoveDocument = () => {
    deleteDocumentMut.mutate()
  }

  const handleCopySlug = () => {
    if (!settings?.slug) return
    navigator.clipboard.writeText(settings.slug)
    toast.success('매장 코드를 복사했어요')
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
                <label className={styles.label}>연락처</label>
                {shopEditing ? (
                  <input className={styles.input} value={phone} onChange={(e) => setPhone(e.target.value)} />
                ) : (
                  <p className={styles.value}>{phone || '-'}</p>
                )}
              </div>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>매장 코드</label>
              <div className={styles.slugRow}>
                <p className={styles.value}>{settings?.slug ?? '-'}</p>
                {settings?.slug && (
                  <button type="button" className={styles.copyBtn} onClick={handleCopySlug}>
                    <MdContentCopy size={14} />
                    복사
                  </button>
                )}
              </div>
              <p className={styles.fieldDesc}>직원이 로그인할 때 "직원" 탭에서 입력하는 코드예요. 직원에게 전달해주세요.</p>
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
              <button className={styles.cancelBtn} onClick={handleBusinessCancel}>취소</button>
              <button
                className={styles.saveBtn}
                onClick={handleBusinessSave}
                disabled={updateBusinessMut.isPending}
              >
                {updateBusinessMut.isPending ? '저장 중...' : '저장'}
              </button>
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
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                  />
                ) : (
                  <p className={styles.value}>{settings?.business_registration_number || '-'}</p>
                )}
              </div>
              <div className={styles.field}>
                <label className={styles.label}>대표자명</label>
                {businessEditing ? (
                  <input
                    className={styles.input}
                    placeholder="대표자명을 입력하세요."
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                  />
                ) : (
                  <p className={styles.value}>{settings?.business_owner_name || '-'}</p>
                )}
              </div>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>사업장 주소</label>
              {businessEditing ? (
                <input
                  className={styles.input}
                  placeholder="사업장 주소를 입력하세요"
                  value={businessAddress}
                  onChange={(e) => setBusinessAddress(e.target.value)}
                />
              ) : (
                <p className={styles.value}>{settings?.business_address || '-'}</p>
              )}
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <h3 className={styles.fieldGroupTitle}>사업자등록증</h3>
            <p className={styles.fieldDesc}>이미지(JPG, PNG) 또는 PDF 파일을 업로드하세요</p>

            {settings?.business_document_url && (
              <div className={styles.documentPreview}>
                {settings.business_document_type === 'image' ? (
                  <img src={settings.business_document_url} alt="사업자등록증" className={styles.documentImage} />
                ) : (
                  <div className={styles.pdfPreview}>
                    <MdPictureAsPdf size={40} className={styles.pdfIcon} />
                    <a href={settings.business_document_url} target="_blank" rel="noreferrer" className={styles.pdfName}>
                      사업자등록증.pdf
                    </a>
                  </div>
                )}
                {businessEditing && (
                  <button
                    className={styles.documentRemove}
                    onClick={handleRemoveDocument}
                    disabled={deleteDocumentMut.isPending}
                  >
                    <MdClose size={16} />
                  </button>
                )}
              </div>
            )}

            {businessEditing && !settings?.business_document_url && (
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
                  disabled={uploadDocumentMut.isPending}
                >
                  <MdUpload size={18} />
                  {uploadDocumentMut.isPending ? '업로드 중...' : '파일 업로드'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
