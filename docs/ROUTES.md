# 라우팅 & 권한 구조 (Routing & Access Control)

Vela(예약장) 프론트엔드의 라우트 경로, 역할(Role)별 접근 권한, 사이드바 메뉴 구성을 정리한 문서입니다.

- **라우터**: `react-router-dom` `createBrowserRouter`
- **권한 가드**: `PrivateRoute` 컴포넌트 (인증 + 역할 검사)
- **레이아웃**: 보호 라우트는 `AppLayout`으로 감싸짐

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

| 경로     | 페이지 컴포넌트      | 비고               |
| -------- | -------------------- | ------------------ |
| `/`      | `PlansPage` (public) | 요금제 소개 / 랜딩 |
| `/login` | `LoginPage`          | 로그인             |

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

| 경로                  | 페이지 컴포넌트          |    사이드바 노출    |
| --------------------- | ------------------------ | :-----------------: |
| `/owner/dashboard`    | `OwnerDashboardPage`     |     ✅ 대시보드     |
| `/owner/bookings`     | `BookingsPage` (shared)  |       ✅ 예약       |
| `/owner/customers`    | `CustomersPage` (shared) |    ✅ 고객 관리     |
| `/owner/services`     | `ServicesPage` (shared)  |   ✅ 서비스 관리    |
| `/owner/staff`        | `StaffPage` (shared)     |    ✅ 직원 관리     |
| `/owner/revenues`     | `RevenuesPage` (shared)  |       ✅ 매출       |
| `/owner/stats`        | `OwnerStatsPage`         |       ✅ 통계       |
| `/owner/settings`     | `SettingsPage`           | ✅ 관리 ▸ 매장 설정 |
| `/owner/subscription` | `SubscriptionPage`       |   ✅ 관리 ▸ 구독    |

> `관리` 메뉴는 하위 메뉴(flyout)를 가진 그룹이며, 자체 경로는 `#`(없음)입니다.
> `매장 설정`, `구독` 두 개의 자식 항목으로 펼쳐집니다.

---

## MANAGER / STAFF — `/shop/*`

`MANAGER`와 `STAFF`가 같은 경로를 공유하지만 접근 권한이 다릅니다.

| 경로              | 페이지 컴포넌트          | 허용 Role      |  MANAGER 메뉴  |  STAFF 메뉴  |
| ----------------- | ------------------------ | -------------- | :------------: | :----------: |
| `/shop/dashboard` | `ShopDashboardPage`      | MANAGER, STAFF |  ✅ 대시보드   | ✅ 대시보드  |
| `/shop/bookings`  | `BookingsPage` (shared)  | MANAGER, STAFF |    ✅ 예약     |   ✅ 예약    |
| `/shop/customers` | `CustomersPage` (shared) | MANAGER, STAFF |  ✅ 고객 관리  | ✅ 고객 관리 |
| `/shop/services`  | `ServicesPage` (shared)  | **MANAGER**    | ✅ 서비스 관리 |      ❌      |
| `/shop/staff`     | `StaffPage` (shared)     | **MANAGER**    |  ✅ 직원 관리  |      ❌      |
| `/shop/revenues`  | `RevenuesPage` (shared)  | **MANAGER**    |    ✅ 매출     |      ❌      |

> **STAFF**는 대시보드 / 예약 / 고객 관리 3개만 접근 가능합니다.
> 서비스·직원·매출 관리는 `MANAGER` 전용입니다. (사이드바 메뉴와 라우터 가드가 일치)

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

| 컴포넌트        | 사용 경로                             |
| --------------- | ------------------------------------- |
| `BookingsPage`  | `/owner/bookings`, `/shop/bookings`   |
| `CustomersPage` | `/owner/customers`, `/shop/customers` |
| `ServicesPage`  | `/owner/services`, `/shop/services`   |
| `StaffPage`     | `/owner/staff`, `/shop/staff`         |
| `RevenuesPage`  | `/owner/revenues`, `/shop/revenues`   |

---

## 전체 라우트 한눈에 보기

```
/                         (public)  PlansPage
/login                    (public)  LoginPage

/admin/dashboard          SUPER_ADMIN
/admin/plans              SUPER_ADMIN
/admin/users              SUPER_ADMIN
/admin/shops              SUPER_ADMIN
/admin/subscriptions      SUPER_ADMIN
/admin/stats              SUPER_ADMIN

/owner/dashboard          OWNER
/owner/bookings           OWNER
/owner/customers          OWNER
/owner/services           OWNER
/owner/staff              OWNER
/owner/revenues           OWNER
/owner/stats              OWNER
/owner/settings           OWNER
/owner/subscription       OWNER

/shop/dashboard           MANAGER, STAFF
/shop/bookings            MANAGER, STAFF
/shop/customers           MANAGER, STAFF
/shop/services            MANAGER
/shop/staff               MANAGER
/shop/revenues            MANAGER
```
