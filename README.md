# Vela — 미용실/뷰티샵 예약·결제 SaaS 프론트엔드

![기간](https://img.shields.io/badge/개발기간-2026.05~진행중-blue)
![인원](https://img.shields.io/badge/개발인원-1인-green)
![상태](https://img.shields.io/badge/상태-테스트%20운영중-orange)

[Vela 백엔드](https://github.com/OliveLover/vela-spring)와 함께 운영 중인 예약·결제·고객관리
SaaS의 프론트엔드입니다. 운영 중인 서비스: [velabook.co.kr](https://www.velabook.co.kr)

## 스크린샷

| 대시보드 | 예약 캘린더 |
|---|---|
| ![대시보드](docs/screenshots/dashboard.png) | ![예약 캘린더](docs/screenshots/bookings.png) |

| 관리자 패널 |
|---|
| ![관리자 패널](docs/screenshots/admin.png) |

## Tech Stack

- **React 19 + TypeScript**, Vite
- **TanStack Query** — 서버 상태 관리/캐싱, **Zustand** — 클라이언트 상태
- **AG Grid** — 관리자/매장 데이터 그리드, **FullCalendar** — 예약 캘린더
- **recharts** — 대시보드 통계 차트, **TipTap** — 공지사항 리치 텍스트 에디터
- **driver.js** — 화면별 가이드 투어
- **AWS**: S3(정적 파일 호스팅), CloudFront(CDN + 커스텀 도메인)

## 화면 구성

역할(OWNER/MANAGER/STAFF)에 따라 보이는 메뉴가 다르고, SUPER_ADMIN은 매장 가입자와 완전히
분리된 전용 관리자 로그인(`/admin/login`)과 전용 화면들을 씁니다.

- 예약 캘린더(단건/그룹 예약, 겹침 방지) · 수납/환불 · 고객 관리 · 시술 전후 사진
- 회원권 · 정기구독 관리
- 상담 일정 관리
- 대시보드 (일/월/연 단위 매출·예약 현황)
- 관리자 패널: 플랜/구독 관리, 매장/사용자 관리, 점검모드, 공지사항, 가이드 투어 편집

## 로컬 실행

```bash
npm install
npm run dev       # http://localhost:5173, 백엔드가 http://localhost:8080 에 떠있어야 함
npm run build     # tsc -b && vite build
npm run lint
```
