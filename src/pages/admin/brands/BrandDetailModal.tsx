import { useEffect, useState } from 'react'
import Modal from '../../../components/ui/Modal.tsx'
import styles from './BrandDetailModal.module.css'
import type { Brand } from './BrandsPage.tsx'

interface BrandDetailModalProps {
  isOpen: boolean
  onClose: () => void
  brand: Brand | null
  onSave: (data: Partial<Brand>) => void
}

type Tab = 'basic' | 'business'

export default function BrandDetailModal({
  isOpen,
  onClose,
  brand,
  onSave,
}: BrandDetailModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>('basic')
  const [form, setForm] = useState<Partial<Brand>>({})

  useEffect(() => {
    if (brand) {
      setForm({ ...brand })
    }
    setActiveTab('basic')
  }, [brand, isOpen])

  const handleSubmit = () => {
    onSave(form)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={brand?.name ?? '브랜드 상세'}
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
      </div>

      {/* 기본 정보 탭 */}
      {activeTab === 'basic' && (
        <div className={styles.form}>
          <div className={styles.field}>
            <label className={styles.label}>브랜드명</label>
            <input
              className={styles.input}
              type="text"
              value={form.name ?? ''}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>플랜</label>
            <input
              className={styles.input}
              type="text"
              value={form.plan_name ?? '-'}
              disabled
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>매장 수</label>
            <input
              className={styles.input}
              type="text"
              value={`${form.shop_count ?? 0}개`}
              disabled
            />
          </div>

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
