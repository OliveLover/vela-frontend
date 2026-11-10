# 라우팅 & 권한 구조 (Routing & Access Control)

Vela(예약장) 프론트엔드의 라우트 경로, 역할(Role)별 접근 권한, 사이드바 메뉴 구성을 정리한 문서입니다.

- **라우터**: `react-router-dom` `createBrowserRouter`
- **권한 가드**: `PrivateRoute` 컴포넌트 (인증 + 역할 검사)
- **레이아웃**: 보호 라우트는 `AppLayout`으로 감싸짐

> **2026-11-10 전면 재작성**: 이 문서가 `매출(Revenues)` 메뉴가 아직 있던, `/` 가 빈 요금제
> 소개 페이지였던 훨씬 이전 단계를 기준으로 작성된 채 한참 갱신이 안 돼 있었음(실제 라우터
> `src/router/index.tsx`와 비교해서 발견). 그 사이 추가된 랜딩 페이지, 회원가입/이메일
> 인증/비밀번호 찾기, 상담/회원권/구독/수납/시술사진/예약이력/마이페이지까지 전부 반영해서
> 다시 썼습니다. 매출(Revenues) 메뉴는 백엔드 쪽에서 완전히 삭제됨(`docs/api-spec.md` §13
> 변경이력 2026-10-10~11 참고) — 프론트 라우트에도 더 이상 없습니다.

---

## 역할(Role) 정의

| Role          | 설명                | 경로 네임스페이스 |
| ------------- | ------------------- | ----------------- |
| `SUPER_ADMIN` | 플랫폼 최고 관리자  | `/admin/*`        |
| `OWNER`       | 매장(브랜드) 소유자 | `/owner/*`        |
| `MANAGER`     | 매장 매니저         | `/shop/*`         |
| `STAFF`       | 매장 직원           | `/shop/*`         |

> `MANAGER`와 `STAFF`는 같은 `/shop/*` 네임스페이스를 공유하지만, 접근 가능한 페이지 범위가 다릅니다. (아래 표 참고)

---

## 공개(Public) 라우트

인증 없이 접근 가능합니다.

| 경로              | 페이지 컴포넌트     | 비고                                       |
| ----------------- | -------------------- | ------------------------------------------ |
| `/`               | `LandingPage`         | 서비스 소개 랜딩 페이지                    |
| `/login`          | `LoginPage`           | 로그인 (사장님/직원 탭)                    |
| `/signup`         | `SignupPage`          | 사장님 회원가입                            |
| `/verify-email`   | `VerifyEmailPage`     | 가입 메일의 인증 링크 도착지(`?token=`)    |
| `/forgot-password`| `ForgotPasswordPage`  | 사장님 비밀번호 찾기(이메일 입력)          |
| `/reset-password` | `ResetPasswordPage`   | 재설정 링크 도착지(`?token=`), 사장님/직원 공용 |

---

## SUPER_ADMIN — `/admin/*`

| 경로                   | 페이지 컴포넌트          | 사이드바 노출  |
| ---------------------- | ------------------------ | :------------: |
| `/admin/dashboard`     | `AdminDashboardPage`     |  ✅ 대시보드   |
| `/admin/plans`         | `AdminPlansPage`         |  ✅ 플랜 관리  |
| `/admin/users`         | `AdminUsersPage`         | ✅ 사용자 관리 |
| `/admin/shops`         | `AdminShopsPage`         |  ✅ 매장 관리  |
| `/admin/subscriptions` | `AdminSubscriptionsPage` |  ✅ 구독 관리  |
| `/admin/stats`         | `AdminStatsPage`         |    ✅ 통계     |

---

## OWNER — `/owner/*`

| 경로                          | 페이지 컴포넌트                  |        사이드바 노출        |
| ----------------------------- | --------------------------------- | :--------------------------: |
| `/owner/dashboard`            | `OwnerDashboardPage`              |         ✅ 대시보드          |
| `/owner/bookings`             | `BookingsPage` (shared)           |      ✅ 예약 ▸ 예약 관리      |
| `/owner/bookings/history`     | `BookingHistoryPage` (shared)     |      ✅ 예약 ▸ 예약 이력      |
| `/owner/customers`            | `CustomersPage` (shared)          |          ✅ 고객 관리         |
| `/owner/photo-gallery`        | `PhotoGalleryPage` (shared)       |         ✅ 시술 사진          |
| `/owner/services`             | `ServicesPage` (shared)           |         ✅ 서비스 관리        |
| `/owner/memberships`          | `MembershipPlansPage` (shared)    |     ✅ 회원권 ▸ 상품 관리      |
| `/owner/memberships/overview` | `MembershipOverviewPage` (shared) |     ✅ 회원권 ▸ 전체 현황      |
| `/owner/subscription-plans`   | `SubscriptionPlansPage` (shared)  |    ✅ 정기구독 ▸ 상품 관리     |
| `/owner/subscriptions/overview`| `SubscriptionOverviewPage` (shared)|   ✅ 정기구독 ▸ 전체 현황      |
| `/owner/payments/checkout`    | `CheckoutPage` (shared)           |       ✅ 수납 ▸ 수납 처리      |
| `/owner/payments/history`     | `PaymentHistoryPage` (shared)     |       ✅ 수납 ▸ 수납 이력      |
| `/owner/staff`                | `StaffPage` (shared)              |          ✅ 직원 관리         |
| `/owner/settings`             | `SettingsPage`                    |     ✅ 관리 ▸ 매장 설정        |
| `/owner/subscription`         | `SubscriptionPage`                |   ✅ 관리 ▸ 구독(Vela 자체 요금제) |
| `/owner/my-page`              | `MyPagePage` (shared)             |   ✅ (헤더 "내 계정" 드롭다운)  |

> `예약`/`회원권`/`정기구독`/`수납`/`관리`는 하위 메뉴(flyout)를 가진 그룹이며, 자체 경로는
> `#`(없음)입니다.

---

## MANAGER / STAFF — `/shop/*`

`MANAGER`와 `STAFF`가 같은 경로를 공유하지만 접근 권한이 다릅니다.

| 경로                          | 페이지 컴포넌트                  | 허용 Role      |  MANAGER 메뉴  |  STAFF 메뉴  |
| ----------------------------- | ---------------------------------- | -------------- | :------------: | :----------: |
| `/shop/dashboard`             | `ShopDashboardPage`                | MANAGER, STAFF |  ✅ 대시보드   | ✅ 대시보드  |
| `/shop/bookings`              | `BookingsPage` (shared)            | MANAGER, STAFF |  ✅ 예약 관리  | ✅ 예약 관리 |
| `/shop/bookings/history`      | `BookingHistoryPage` (shared)      | **MANAGER**    |  ✅ 예약 이력  |      ❌      |
| `/shop/customers`             | `CustomersPage` (shared)           | MANAGER, STAFF |  ✅ 고객 관리  | ✅ 고객 관리 |
| `/shop/photo-gallery`         | `PhotoGalleryPage` (shared)        | MANAGER, STAFF |  ✅ 시술 사진  | ✅ 시술 사진 |
| `/shop/services`              | `ServicesPage` (shared)            | **MANAGER**    | ✅ 서비스 관리 |      ❌      |
| `/shop/memberships`           | `MembershipPlansPage` (shared)     | **MANAGER**    |  ✅ 상품 관리  |      ❌      |
| `/shop/memberships/overview`  | `MembershipOverviewPage` (shared)  | MANAGER, STAFF |  ✅ 전체 현황  | ✅ 전체 현황 |
| `/shop/subscription-plans`    | `SubscriptionPlansPage` (shared)   | **MANAGER**    |  ✅ 상품 관리  |      ❌      |
| `/shop/subscriptions/overview`| `SubscriptionOverviewPage` (shared)| MANAGER, STAFF |  ✅ 전체 현황  | ✅ 전체 현황 |
| `/shop/payments/checkout`     | `CheckoutPage` (shared)            | MANAGER, STAFF |  ✅ 수납 처리  | ✅ 수납 처리 |
| `/shop/payments/history`      | `PaymentHistoryPage` (shared)      | MANAGER, STAFF |  ✅ 수납 이력  | ✅ 수납 이력 |
| `/shop/staff`                 | `StaffPage` (shared)               | **MANAGER**    |  ✅ 직원 관리  |      ❌      |
| `/shop/my-page`               | `MyPagePage` (shared)              | MANAGER, STAFF | ✅ (헤더 드롭다운) | ✅ (헤더 드롭다운) |

> `STAFF`는 대시보드 / 예약 관리 / 고객 관리 / 시술 사진 / 회원권·정기구독 전체 현황 / 수납
> (처리+이력) / 마이페이지까지 접근 가능합니다. 예약 이력·서비스·상품 관리(회원권/정기구독)·
> 직원 관리는 `MANAGER` 전용입니다(사이드바 메뉴와 라우터 가드가 일치).

---

## 권한 가드 동작 (`PrivateRoute`)

```
요청 라우트 진입
  │
  ├─ 비인증(isAuthenticated === false) → /login 으로 리다이렉트
  │
  ├─ roles 지정 + user.role 미포함 → 해당 역할의 기본 경로로 리다이렉트
  │
  └─ 통과 → children 렌더링
```

### 역할별 기본 리다이렉트 경로

권한이 없는 페이지에 접근하면 자신의 역할 기본 경로로 보내집니다.

| Role          | 기본 경로          |
| ------------- | ------------------ |
| `SUPER_ADMIN` | `/admin/dashboard` |
| `OWNER`       | `/owner/dashboard` |
| `MANAGER`     | `/shop/dashboard`  |
| `STAFF`       | `/shop/dashboard`  |

---

## 공유(shared) 페이지

여러 역할이 동일한 페이지 컴포넌트를 다른 경로에서 재사용합니다.

| 컴포넌트                   | 사용 경로                                                    |
| --------------------------- | ------------------------------------------------------------ |
| `BookingsPage`              | `/owner/bookings`, `/shop/bookings`                           |
| `BookingHistoryPage`        | `/owner/bookings/history`, `/shop/bookings/history`           |
| `CustomersPage`             | `/owner/customers`, `/shop/customers`                         |
| `PhotoGalleryPage`          | `/owner/photo-gallery`, `/shop/photo-gallery`                 |
| `ServicesPage`               | `/owner/services`, `/shop/services`                           |
| `MembershipPlansPage`       | `/owner/memberships`, `/shop/memberships`                     |
| `MembershipOverviewPage`    | `/owner/memberships/overview`, `/shop/memberships/overview`   |
| `SubscriptionPlansPage`     | `/owner/subscription-plans`, `/shop/subscription-plans`       |
| `SubscriptionOverviewPage`  | `/owner/subscriptions/overview`, `/shop/subscriptions/overview`|
| `CheckoutPage`               | `/owner/payments/checkout`, `/shop/payments/checkout`         |
| `PaymentHistoryPage`        | `/owner/payments/history`, `/shop/payments/history`           |
| `StaffPage`                  | `/owner/staff`, `/shop/staff`                                 |
| `MyPagePage`                 | `/owner/my-page`, `/shop/my-page`                             |

---

## 헤더(Header) — 라우트 아닌 전역 UI

사이드바 메뉴가 아니라 모든 보호 페이지 상단 `Header.tsx`(desktop)에 항상 떠 있는 것들 — 참고로
같이 기록(라우트 표에는 안 잡히지만 자주 헷갈려서).

| UI                | 설명                                                                 |
| ------------------ | --------------------------------------------------------------------- |
| 종모양 알림         | 같은 매장 활동 실시간 피드(SSE) — 클릭하면 최근 30개 목록, 항목 클릭 시 해당 화면으로 이동(`docs/api-spec.md` 11장 참고). **데스크톱 전용**, `MobileHeader.tsx`엔 아직 없음(2026-11-10 기준) |
| 핀(📌)             | 현재 페이지를 헤더 좌측에 탭으로 고정(최대 5개), `T` + 숫자키로 빠른 이동 |
| 계정 드롭다운       | 이름/역할 클릭 → 마이페이지 이동, 로그아웃                              |

---

## 전체 라우트 한눈에 보기

```
/                         (public)  LandingPage
/login                    (public)  LoginPage
/signup                   (public)  SignupPage
/verify-email             (public)  VerifyEmailPage
/forgot-password          (public)  ForgotPasswordPage
/reset-password           (public)  ResetPasswordPage

/admin/dashboard          SUPER_ADMIN
/admin/plans              SUPER_ADMIN
/admin/users              SUPER_ADMIN
/admin/shops              SUPER_ADMIN
/admin/subscriptions      SUPER_ADMIN
/admin/stats              SUPER_ADMIN

/owner/dashboard                 OWNER
/owner/bookings                  OWNER
/owner/bookings/history          OWNER
/owner/customers                 OWNER
/owner/photo-gallery             OWNER
/owner/services                  OWNER
/owner/memberships                OWNER
/owner/memberships/overview      OWNER
/owner/subscription-plans        OWNER
/owner/subscriptions/overview    OWNER
/owner/payments/checkout         OWNER
/owner/payments/history          OWNER
/owner/staff                     OWNER
/owner/settings                  OWNER
/owner/subscription               OWNER
/owner/my-page                    OWNER

/shop/dashboard                  MANAGER, STAFF
/shop/bookings                   MANAGER, STAFF
/shop/bookings/history           MANAGER
/shop/customers                  MANAGER, STAFF
/shop/photo-gallery              MANAGER, STAFF
/shop/services                    MANAGER
/shop/memberships                 MANAGER
/shop/memberships/overview       MANAGER, STAFF
/shop/subscription-plans         MANAGER
/shop/subscriptions/overview     MANAGER, STAFF
/shop/payments/checkout          MANAGER, STAFF
/shop/payments/history           MANAGER, STAFF
/shop/staff                       MANAGER
/shop/my-page                     MANAGER, STAFF
```
