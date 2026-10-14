import styles from './ConsentFormsPage.module.css'

// 동의서 양식(템플릿) 관리 — 메뉴/라우트만 먼저 연결한 자리(2026-10-11).
// 실제 업로드·보관 기능은 이미지 저장소(S3 등) 구성을 정한 뒤에 붙일 예정.
export default function ConsentFormsPage() {
  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>동의서 폼 관리</h1>
          <p className={styles.subtitle}>시술 동의서 양식을 등록하고 관리합니다</p>
        </div>
      </div>

      <div className={styles.placeholder}>
        아직 준비 중인 화면이에요. 동의서 이미지를 올려두고, 고객이 서명하면 그 위에 서명을
        겹쳐서 저장하는 기능이 곧 추가될 예정이에요.
      </div>
    </div>
  )
}
