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

---

## 다음에 테스트하면 좋을 후보

아직 테스트가 없는, 우선순위 높은 로직들 — 전부 사람이 직접 클릭해서 확인하는 중입니다.

- **`src/lib/auth.ts`의 `refreshTokens()`**: 동시에 여러 요청이 토큰 만료를 감지해도 실제
  `/auth/reissue` 호출은 1번만 나가는지(`refreshPromise` 공유 로직) — `fetch`를 mock으로 떠서
  호출 횟수(`toHaveBeenCalledTimes(1)`)를 확인하면 검증 가능.
- **`src/api/client.ts`의 인터셉터**: 401 응답을 받으면 refresh 후 1회만 재시도하는지, 재시도가
  또 401이면 무한루프 안 돌고 로그인 페이지로 보내는지.
- **`LoginPage.tsx`의 탭 전환 로직**: 직원 탭 선택 시 매장코드 필드가 나타나는지, `asStaff`를
  백엔드로 명시적으로 전달하는지(2026-10-25에 고쳤던 그 버그의 회귀 방지).
- **`paymentHistory.ts`의 `mergeByCheckoutId()`**(있다면): 같은 checkout_id를 가진 여러 결제
  행을 합산하는 로직 — 금액 계산이라 백엔드 결제 로직만큼 꼼꼼히 볼 가치가 있음.
