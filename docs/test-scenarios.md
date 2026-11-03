# 테스트 (Testing)

Vela 프론트엔드의 자동화 테스트 현황과 시나리오를 정리한 문서입니다. 2026-11-01 이전까지는
자동화 테스트가 전혀 없었고(수동 클릭 확인 + 일회성 Playwright 확인 + API 직접 호출 정도),
이 문서부터 [Vitest](https://vitest.dev/)로 짠 테스트를 파일 단위로 추적합니다.

- **러너**: Vitest (Vite 공식 추천 테스트 러너, Jest와 API 호환)
- **컴포넌트 테스트**: React Testing Library (`@testing-library/react`)
- **설정**: `vite.config.ts`의 `test` 블록 (`environment: 'jsdom'`)
- **실행**: `npm run test`(1회 실행) / `npm run test:watch`(파일 변경 시 자동 재실행)

> 백엔드(`vela-spring`)의 `docs/test-scenarios.md`처럼 ID 체계(예: `AUTH-01-S01`)까지는 아직
> 안 씁니다 — 지금은 테스트 자체가 몇 개 안 돼서 과한 체계이고, 파일 수가 늘어나서 필요해지면
> 그때 도입합니다.

---

## 실행 방법

```bash
npm run test        # CI/커밋 전 1회 실행
npm run test:watch  # 개발 중 파일 저장할 때마다 자동 재실행
```

---

## 테스트 파일 목록

### `src/lib/auth.test.ts` — `isTokenExpired()`

JWT의 `exp` 클레임을 보고 만료 여부를 판단하는 순수 함수. 실제 토큰 대신 `payload`만 조립한
가짜 JWT(`fakeToken()` 헬퍼)로 테스트 — 서명 검증은 백엔드 담당이라 프론트는 `exp`만 보면 됨.

- [x] exp가 미래면 false
- [x] exp가 과거면 true
- [x] exp가 skewSeconds(기본 30초) 이내로 남아있어도 만료로 취급한다 *(만료 직전 미리 갱신하는
  안전장치 — `src/api/client.ts`의 요청 인터셉터가 이 값을 보고 선제적으로 `refreshTokens()`를
  호출함)*
- [x] exp 클레임이 없으면 true
- [x] 형식이 깨진 토큰이면 true *(파싱 실패 시 catch로 안전하게 true 반환)*
- [x] skewSeconds를 직접 넘기면 그 값 기준으로 판단한다

### `src/features/bookings/timeUtils.test.ts`

- [x] `parseTimeMinutes("오전 9:00")` → 540
- [x] `parseTimeMinutes("오후 2:30")` → 870
- [x] `parseTimeMinutes("오전 12:00")` → 0 *(자정 — 흔히 틀리는 경계값)*
- [x] `parseTimeMinutes("오후 12:00")` → 720 *(정오 — 역시 흔히 틀리는 경계값)*
- [x] `parseTimeMinutes("14:30")` (오전/오후 없는 "HH:mm" 형식) → 870
- [x] `toHHMM("오후 2:30")` → `"14:30"`
- [x] `toHHMM("09:00")` (이미 HH:mm이면 그대로 반환) → `"09:00"`
- [x] `addMinutesToTime("23:50", 30)` → `"00:20"` *(자정 넘어가는 경우)*
- [x] `addMinutesToTime("00:10", -30)` → `"23:40"` *(음수로 자정 이전으로 넘어가는 경우 — `(x %
  1440 + 1440) % 1440` 더블 모듈로 트릭이 제대로 음수를 양수로 돌리는지)*
- [x] `addMinutesToTime("09:00", 1440)` → `"09:00"` *(정확히 24시간을 더하면 원래대로 돌아옴)*

### `src/store/authStore.test.ts`

- [x] `getActiveShop(user)` — `status: 'active'`인 매장이 있으면 그 매장을 반환
- [x] `getActiveShop(user)` — active 매장이 없으면 undefined
- [x] `hasPermission(user, shopId, resource, perm)` — 권한 배열에 있으면 true, 없으면 false
- [x] `hasPermission(user, shopId, ...)` — 아예 소속 안 된 shopId면 false *(권한 체크 우회 방지
  — 가장 중요한 케이스)*
- [x] `hasShopRole(user, shopId, role)` — 그 매장에서의 role과 정확히 일치할 때만 true

### `src/lib/auth.test.ts` — `refreshTokens()`

`fetch`를 `vi.stubGlobal`로 가짜로 바꿔서 테스트 — 실제 네트워크 호출 없이 `refreshPromise` 공유
로직(동시 호출 시 중복 요청 방지)까지 검증.

- [x] 정상 응답이면 `access_token`/`refresh_token`을 `localStorage`에 저장하고 새
  `access_token`을 반환
- [x] 응답이 실패(`!res.ok`)면 `clearTokens()`를 호출하고 에러를 던진다
- [x] 저장된 refresh_token이 없으면 `fetch` 자체를 안 하고 바로 에러를 던진다
- [x] **동시에 여러 번 호출해도 실제 `fetch`는 1번만 나간다** *(`refreshPromise` 공유 로직 —
  실제 코드의 `if (refreshPromise) return refreshPromise` 줄을 잠깐 무력화해서 이 테스트만
  정확히 실패하는 것까지 확인(red) 후 원복(green) — `refreshPromise`를 공유 안 하면 로테이션된
  refresh_token이 중복 사용돼 `REFRESH_TOKEN_REUSED`로 세션이 통째로 날아가는 버그가 생김)*
- [x] 이전 호출이 끝난 뒤 새로 호출하면 `fetch`가 다시 나간다 *(공유 Promise가 매번 리셋됨)*

### `src/api/client.test.ts`

axios 인터셉터(`apiClient.interceptors.request/response.handlers[0]`)를 실제 네트워크 없이 직접
호출해서 로직만 단위 테스트 — `../lib/auth.ts`는 전부 Mock으로 바꿔치기.

- [x] `/auth/login` 같은 공개 경로(`PUBLIC_AUTH_PATHS`)는 토큰 체크 없이 그대로 통과한다
- [x] 토큰이 있고 안 만료됐으면 그 토큰을 그대로 Authorization에 붙인다
- [x] 토큰이 만료됐으면 보내기 전에 `refreshTokens()`를 먼저 호출한다
- [x] 만료된 토큰인데 refresh마저 실패하면 Authorization 없이 그냥 요청을 보낸다
- [x] 401이면 refresh 후 원래 요청을 1회 재시도한다 *(실제 코드의 401 분기 조건을 잠깐
  `false &&`로 무력화해서 이 2개 테스트만 정확히 실패하는 것까지 확인(red) 후 원복(green))*
- [x] 이미 한 번 재시도한 요청(`_retry=true`)이면 또 재시도하지 않는다
- [x] `/auth/reissue` 같은 공개 경로는 401이어도 재시도 로직을 안 탄다
- [x] 재시도용 refresh마저 실패하면 토큰을 지우고 로그인 페이지로 보낸다
- [x] 401이 아닌 에러는 재시도 없이 그대로 reject한다

### `src/pages/shared/payments/paymentHistory.test.ts`

- [x] `formatAmount(1234567)` → `"1,234,567원"` 같은 천단위 콤마 포맷, `formatAmount(0)` → `"-"`
- [x] `bookingToRow(booking)` — `payments` 배열에서 결제수단별 금액(`card`/`cash`/`transfer`)을
  정확히 집계하는지
- [x] `bookingToRow(booking)` — `credit_delta`가 음수(적립)면 0, 양수(소비)면 그대로 반영
- [x] `membershipToRow`/`subscriptionToRow` — `is_refunded`일 때 상태 라벨이 "환불"로 바뀌는지
- [x] `mergeByCheckoutId(rows)` — `checkoutId`가 없는 행은 그대로(단독) 통과
- [x] `mergeByCheckoutId(rows)` — 같은 `checkoutId`가 **1개뿐**이면 합치지 않고 그대로 통과
  *(`group.length < 2` 가드 — 실수로 혼자인 것까지 묶어버리는 걸 방지)*
- [x] `mergeByCheckoutId(rows)` — 같은 `checkoutId`가 **2개 이상**이면 합성 `checkout` 행 하나로
  합치고, `card`/`cash`/`transfer` 등이 전부 더해지는지 *(실제 합산 로직을 잠깐 깨뜨려서 이
  테스트만 정확히 실패하는 것까지 확인 — red-green 검증 완료)*
- [x] `mergeByCheckoutId(rows)` — 합쳐진 `itemName`이 "서비스 2개 + 회원권 1개" 같은 형식으로
  종류별 개수를 정확히 세는지

### `src/pages/auth/LoginPage.test.tsx`

`react-router-dom`의 `useNavigate`와 `useAuth` 훅을 전부 mock으로 바꿔치기(React Testing
Library로 실제 렌더링 + `user-event`로 클릭/타이핑).

- [x] 기본 진입 시 "사장님" 탭이 선택돼 있고 매장코드 입력칸이 안 보인다
- [x] "직원" 탭 클릭 시 매장코드 입력칸이 나타난다
- [x] 사장님 탭에서 로그인하면 `signIn`이 `isStaff=false, shopSlug=undefined`로 호출된다
- [x] 직원 탭에서 로그인하면 `signIn`이 **`isStaff=true`, `shopSlug`까지 정확히** 전달된다
  *(2026-10-25에 고쳤던 "직원 탭인데 매장코드 안 적으면 사장님 로그인으로 새던" 버그의 회귀
  방지 — 실제 코드에서 `isStaff` 대신 `false`를 하드코딩해서 이 테스트만 정확히 실패하는 것까지
  확인(red) 후 원복(green)해서 검증)*
- [x] 직원 탭인데 매장코드가 비어있으면 `signIn` 호출 자체를 안 하고 에러 메시지를 보여준다

### `src/pages/owner/myPage/ChangePasswordModal.test.tsx`

`useAuth`/`useChangePassword`/`useChangeStaffPassword`/`toast`를 전부 mock으로 바꿔치기.
2026-11-02 추가 — 비밀번호 변경 시 백엔드가 이 계정의 모든 refresh token을 무효화하도록 바꾸면서,
프론트도 "변경 성공 즉시 토스트로 조용히 닫힘"에서 "모달 안에서 확인을 눌러야 로그아웃"으로
같이 바뀐 흐름을 커버.

- [x] 새 비밀번호가 8자 미만이면 `mutate`를 호출하지 않고 에러를 보여준다
- [x] 새 비밀번호와 확인이 다르면 `mutate`를 호출하지 않고 에러를 보여준다
- [x] `scope=owner`면 `useChangePassword`의 `mutate`가 올바른 인자로 호출된다 (`useChangeStaffPassword`는 호출 안 됨)
- [x] `scope=staff`면 `useChangeStaffPassword`의 `mutate`가 호출된다
- [x] **변경 성공 시 바로 로그아웃되지 않고, 모달이 "확인" 화면으로 바뀐 뒤 확인을 눌러야
  `signOut()`이 호출된다** *(실제 코드의 성공 핸들러를 `handleClose()`로 바꿔서 이 테스트만
  정확히 실패하는 것까지 확인(red) 후 원복(green)해서 검증)*

---

## 다음에 테스트할 것

1~3순위(순수 함수 → 비동기 로직 → 컴포넌트) 전부 완료됐습니다. 지금은 새로 추가되는 로직
위주로, 작성 당시 바로 같이 테스트를 추가하는 식으로 운영합니다.
