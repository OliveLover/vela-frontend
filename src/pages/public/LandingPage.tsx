import { useNavigate } from 'react-router-dom'
import { MdCalendarToday, MdCardMembership, MdPayment, MdPeopleAlt } from 'react-icons/md'
import bookingPreview from '../../assets/landing/booking_preview.png'
import logo from '../../assets/favicon/favicon.svg'
import styles from './LandingPage.module.css'

const FEATURES = [
  {
    icon: <MdCalendarToday size={24} />,
    title: '예약 관리',
    desc: '캘린더에서 예약과 상담을 한눈에 확인하고, 담당자별로 겹치지 않게 관리해요.',
  },
  {
    icon: <MdPeopleAlt size={24} />,
    title: '고객 관리',
    desc: '고객 정보와 시술 히스토리, 전후 사진까지 한 곳에서 찾아볼 수 있어요.',
  },
  {
    icon: <MdCardMembership size={24} />,
    title: '회원권 · 정기구독',
    desc: '회원권과 정기구독 상품을 만들고, 사용 내역까지 자동으로 집계돼요.',
  },
  {
    icon: <MdPayment size={24} />,
    title: '간편 결제',
    desc: '카드·현금·계좌이체를 한 화면에서 받고, 수납 이력은 자동으로 정리돼요.',
  },
]

function LandingPage() {
  const navigate = useNavigate()
  const goToLogin = () => navigate('/login')

  return (
    <div className={styles.page}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <img src={logo} alt="" className={styles.logoIcon} aria-hidden="true" />
          <span className={styles.wordmark}>VELA</span>
        </div>
        <button className={styles.topbarBtn} onClick={goToLogin}>로그인</button>
      </header>

      <section className={styles.hero}>
        <h1 className={styles.heroTitle}>예약부터 결제까지,<br />뷰티샵 운영의 모든 것</h1>
        <p className={styles.heroDesc}>
          캘린더로 예약을 관리하고, 고객 정보와 결제 내역까지 한 곳에서 처리하세요.
        </p>
        <button className={styles.ctaBtn} onClick={goToLogin}>Vela 시작하기</button>

        <div className={styles.previewWrap}>
          <img src={bookingPreview} alt="Vela 예약 관리 화면" className={styles.previewImg} />
        </div>
      </section>

      <section className={styles.features}>
        <h2 className={styles.featuresTitle}>이런 기능을 쓸 수 있어요</h2>
        <div className={styles.featureGrid}>
          {FEATURES.map((f) => (
            <div key={f.title} className={styles.featureCard}>
              <div className={styles.featureIcon}>{f.icon}</div>
              <h3 className={styles.featureCardTitle}>{f.title}</h3>
              <p className={styles.featureCardDesc}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.finalCta}>
        <h2 className={styles.finalCtaTitle}>지금 무료로 시작해보세요</h2>
        <button className={styles.ctaBtn} onClick={goToLogin}>Vela 시작하기</button>
      </section>

      <footer className={styles.footer}>
        <span>© 2026 Vela</span>
      </footer>
    </div>
  )
}

export default LandingPage
