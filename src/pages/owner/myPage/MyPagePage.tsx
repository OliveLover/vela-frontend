import { useRef, useState } from 'react'
import {
  useAvatarPresets,
  useMe,
  useSelectAvatarPreset,
  useSelectStaffAvatarPreset,
  useStaffAvatarPresets,
  useStaffMe,
  useUpdateMe,
  useUpdateStaffMe,
  useUploadAvatar,
  useUploadStaffAvatar,
} from '../../../features/account/api/useAccount.ts'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import { getActiveShop, useAuthStore } from '../../../store/authStore.ts'
import { toast } from '../../../store/toastStore.ts'
import { formatPhoneNumber } from '../../../utils/format.ts'
import ChangePasswordModal from './ChangePasswordModal.tsx'
import styles from './MyPagePage.module.css'

const MAX_AVATAR_SIZE = 10 * 1024 * 1024

// 헤더 "내 계정" 드롭다운에서 들어오는 마이페이지 — 매장 설정과 별개로 로그인한 본인의
// 이름/연락처/비밀번호/프로필 사진만 다룸. "매장 설정" 화면과 같은 "조회/수정 토글" 패턴을
// 그대로 재사용. 비밀번호 변경은 실수로 잘못 입력해도 페이지에 그대로 남지 않도록 별도 모달에서
// 진행. OWNER는 User(/users/me) / MANAGER·STAFF는 ShopUser 자신의 계정(/staff/me)을 쓴다 —
// 2026-10-24 User/ShopUser 완전 분리로 둘이 서로 다른 테이블이 됨. 프로필 사진은 양쪽 다
// 본인만 바꿀 수 있고(직원 관리 화면에서는 조회만 가능), API만 역할별로 다름
export default function MyPagePage() {
  const { user } = useAuthStore()
  const isOwner = user ? getActiveShop(user)?.role === 'OWNER' : false

  const { data: ownerMe, isLoading: ownerLoading } = useMe(isOwner)
  const updateOwnerMut = useUpdateMe()
  const { data: staffMe, isLoading: staffLoading } = useStaffMe(!isOwner)
  const updateStaffMut = useUpdateStaffMe()

  const me = isOwner ? ownerMe : staffMe
  const isLoading = isOwner ? ownerLoading : staffLoading
  const updateMut = isOwner ? updateOwnerMut : updateStaffMut

  const { data: ownerAvatarPresets = [] } = useAvatarPresets(isOwner)
  const { data: staffAvatarPresets = [] } = useStaffAvatarPresets(!isOwner)
  const avatarPresets = isOwner ? ownerAvatarPresets : staffAvatarPresets

  const selectOwnerPresetMut = useSelectAvatarPreset()
  const selectStaffPresetMut = useSelectStaffAvatarPreset()
  const selectPresetMut = isOwner ? selectOwnerPresetMut : selectStaffPresetMut

  const uploadOwnerAvatarMut = useUploadAvatar()
  const uploadStaffAvatarMut = useUploadStaffAvatar()
  const uploadAvatarMut = isOwner ? uploadOwnerAvatarMut : uploadStaffAvatarMut

  const avatarFileInputRef = useRef<HTMLInputElement>(null)

  const [infoEditing, setInfoEditing] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [passwordModalOpen, setPasswordModalOpen] = useState(false)

  const [prevMe, setPrevMe] = useState(me)
  if (me !== prevMe) {
    setPrevMe(me)
    if (me) {
      setName(me.name)
      setPhone(me.phone ? formatPhoneNumber(me.phone) : '')
    }
  }

  const handleInfoCancel = () => {
    if (me) {
      setName(me.name)
      setPhone(me.phone ? formatPhoneNumber(me.phone) : '')
    }
    setInfoEditing(false)
  }

  const handleInfoSave = () => {
    updateMut.mutate(
      { name, phone: phone ? phone.replace(/\D/g, '') : undefined },
      { onSuccess: () => setInfoEditing(false) }
    )
  }

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('jpg, png, webp 형식의 이미지만 올릴 수 있어요')
      return
    }
    if (file.size > MAX_AVATAR_SIZE) {
      toast.error('파일 용량이 너무 커요. 10MB 이하로 올려주세요.')
      return
    }
    uploadAvatarMut.mutate(file)
  }

  if (isLoading || !me) {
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
          <h1 className={styles.title}>마이페이지</h1>
          <p className={styles.subtitle}>내 계정 정보를 관리합니다</p>
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>프로필 사진</span>
        </div>
        <div className={styles.avatarSection}>
          <div className={styles.currentAvatar}>
            {me.picture_url ? (
              <img src={me.picture_url} alt="" className={styles.currentAvatarImg} />
            ) : (
              <span className={styles.currentAvatarInitial}>{me.name.charAt(0)}</span>
            )}
          </div>
          <div className={styles.avatarRight}>
            <div className={styles.avatarPresetGrid}>
              {avatarPresets.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  className={styles.avatarPresetBtn}
                  disabled={selectPresetMut.isPending || uploadAvatarMut.isPending}
                  onClick={() => selectPresetMut.mutate(preset.key)}
                >
                  <img src={preset.url} alt="" className={styles.avatarPresetImg} />
                </button>
              ))}
              <button
                type="button"
                className={styles.avatarUploadBtn}
                disabled={selectPresetMut.isPending || uploadAvatarMut.isPending}
                onClick={() => avatarFileInputRef.current?.click()}
              >
                직접 업로드
              </button>
            </div>
            <input
              ref={avatarFileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className={styles.hiddenFileInput}
              onChange={handleAvatarFileChange}
            />
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>기본 정보</span>
          {infoEditing ? (
            <div className={styles.editActions}>
              <button className={styles.cancelBtn} onClick={handleInfoCancel}>취소</button>
              <button className={styles.saveBtn} onClick={handleInfoSave} disabled={updateMut.isPending}>
                {updateMut.isPending ? '저장 중...' : '저장'}
              </button>
            </div>
          ) : (
            <button className={styles.editBtn} onClick={() => setInfoEditing(true)}>수정</button>
          )}
        </div>
        <div className={styles.form}>
          <div className={styles.row2}>
            <div className={styles.field}>
              <label className={styles.label}>이메일</label>
              <p className={styles.value}>{me.email}</p>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>이름</label>
              {infoEditing ? (
                <input className={styles.input} value={name} onChange={(e) => setName(e.target.value)} />
              ) : (
                <p className={styles.value}>{me.name}</p>
              )}
            </div>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>연락처</label>
            {infoEditing ? (
              <input
                className={styles.input}
                type="tel"
                placeholder="010-1234-5678"
                value={phone}
                onChange={(e) => setPhone(formatPhoneNumber(e.target.value))}
              />
            ) : (
              <p className={styles.value}>{me.phone ? formatPhoneNumber(me.phone) : '-'}</p>
            )}
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>비밀번호</span>
          <button className={styles.editBtn} onClick={() => setPasswordModalOpen(true)}>비밀번호 변경</button>
        </div>
        <div className={styles.form}>
          <p className={styles.value}>보안을 위해 비밀번호는 주기적으로 변경하는 걸 권장해요.</p>
        </div>
      </div>

      <ChangePasswordModal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        scope={isOwner ? 'owner' : 'staff'}
      />
    </div>
  )
}
