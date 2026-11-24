import { useState } from 'react'
import Modal from '../../../components/ui/modal/Modal.tsx'
import StatusBadge from '../../../components/ui/badge/StatusBadge.tsx'
import Spinner from '../../../components/ui/loader/Spinner.tsx'
import SearchSelectField from '../../../components/ui/searchSelect/SearchSelectField.tsx'
import { useShopStaff } from '../../../features/admin/shops/api/useShops.ts'
import { usePlans } from '../../../features/admin/plans/api/usePlans.ts'
import type { Shop } from '../../../features/admin/shops/types.ts'
import { formatPhoneNumber } from '../../../utils/format.ts'
import { roleLabel } from '../../../utils/roleLabel.ts'
import styles from './ShopDetailModal.module.css'

interface ShopDetailModalProps {
  isOpen: boolean
  onClose: () => void
  shop: Shop | null
  onSave: (data: Partial<Shop>) => void
}

type Tab = 'basic' | 'business' | 'staff'

const roleVariant: Record<string, 'info' | 'teal' | 'neutral'> = {
  OWNER: 'info',
  MANAGER: 'teal',
  STAFF: 'neutral',
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('ko-KR')
}

export default function ShopDetailModal({
  isOpen,
  onClose,
  shop,
  onSave,
}: ShopDetailModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>('basic')
  const [form, setForm] = useState<Partial<Shop>>({})
  const { data: staff = [], isLoading: staffLoading } = useShopStaff(isOpen ? shop?.shop_id : undefined)
  const { data: plansData } = usePlans(0, 100, undefined, true)
  const plans = plansData?.items ?? []

  const [prevShop, setPrevShop] = useState(shop)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen)
  if (shop !== prevShop || isOpen !== prevIsOpen) {
    setPrevShop(shop)
    setPrevIsOpen(isOpen)
    if (shop) setForm({ ...shop })
    setActiveTab('basic')
  }

  const handleSubmit = () => {
    onSave(form)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={shop?.name ?? '샵 상세'}
      size="md"
      footer={
        <>
          <button className={styles.cancelBtn} onClick={onClose}>
            닫기
          </button>
          <button className={styles.saveBtn} onClick={handleSubmit}>
            저장
          </button>
        </>
      }
    >
      {/* 탭 */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'basic' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('basic')}
        >
          기본 정보
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'business' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('business')}
        >
          사업자 정보
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'staff' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('staff')}
        >
          직원 계정
        </button>
      </div>

      {/* 직원 계정 탭 */}
      {activeTab === 'staff' && (
        staffLoading ? (
          <div className={styles.staffLoader}>
            <Spinner />
          </div>
        ) : staff.length === 0 ? (
          <p className={styles.hint}>등록된 직원 계정이 없습니다</p>
        ) : (
          <div className={styles.staffList}>
            {staff.map((s) => (
              <div key={s.shop_user_id} className={styles.staffRow}>
                <div className={styles.staffRowTop}>
                  <span className={styles.staffName}>{s.name}</span>
                  <StatusBadge label={roleLabel[s.role] ?? s.role} variant={roleVariant[s.role] ?? 'neutral'} />
                  <StatusBadge label={s.is_active ? '활성' : '비활성'} variant={s.is_active ? 'success' : 'neutral'} />
                </div>
                <div className={styles.staffRowMeta}>
                  <span>{s.email ?? '-'}</span>
                  <span>{s.phone ? formatPhoneNumber(s.phone) : '-'}</span>
                  <span>가입일 {formatDate(s.joined_at)}</span>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* 기본 정보 탭 */}
      {activeTab === 'basic' && (
        <div className={styles.form}>
          <div className={styles.field}>
            <label className={styles.label}>매장명</label>
            <input
              className={styles.input}
              type="text"
              value={form.name ?? ''}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <SearchSelectField
            label="플랜"
            value={form.plan_id ?? ''}
            searchable={false}
            options={[{ id: '', name: '플랜 없음' }, ...plans.map((plan) => ({ id: plan.id, name: plan.name }))]}
            onSelect={(id) => setForm({ ...form, plan_id: id === '' ? null : id })}
          />

          <div className={styles.toggleRow}>
            <span className={styles.label}>활성화</span>
            <button
              className={`${styles.toggle} ${form.is_active ? styles.toggleOn : ''}`}
              onClick={() => setForm({ ...form, is_active: !form.is_active })}
            />
          </div>
        </div>
      )}

      {/* 사업자 정보 탭 */}
      {activeTab === 'business' && (
        <div className={styles.form}>
          <div className={styles.row2}>
            <div className={styles.field}>
              <label className={styles.label}>사업자등록번호</label>
              <input
                className={styles.input}
                type="text"
                placeholder="000-00-00000"
                value={form.business_number ?? ''}
                onChange={(e) =>
                  setForm({ ...form, business_number: e.target.value })
                }
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>상호명</label>
              <input
                className={styles.input}
                type="text"
                value={form.business_name ?? ''}
                onChange={(e) =>
                  setForm({ ...form, business_name: e.target.value })
                }
              />
            </div>
          </div>

          <div className={styles.row2}>
            <div className={styles.field}>
              <label className={styles.label}>대표자명</label>
              <input
                className={styles.input}
                type="text"
                value={form.representative_name ?? ''}
                onChange={(e) =>
                  setForm({ ...form, representative_name: e.target.value })
                }
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>업태</label>
              <input
                className={styles.input}
                type="text"
                value={form.business_type ?? ''}
                onChange={(e) =>
                  setForm({ ...form, business_type: e.target.value })
                }
              />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>종목</label>
            <input
              className={styles.input}
              type="text"
              value={form.business_item ?? ''}
              onChange={(e) =>
                setForm({ ...form, business_item: e.target.value })
              }
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>사업장 주소</label>
            <input
              className={styles.input}
              type="text"
              value={form.business_address ?? ''}
              onChange={(e) =>
                setForm({ ...form, business_address: e.target.value })
              }
            />
          </div>

          {/* 사업자등록증 */}
          <div className={styles.field}>
            <label className={styles.label}>사업자등록증</label>
            {form.business_cert_url ? (
              <a
                href={form.business_cert_url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.certLink}
              >
                등록증 보기
              </a>
            ) : (
              <span className={styles.hint}>
                등록된 사업자등록증이 없습니다
              </span>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
