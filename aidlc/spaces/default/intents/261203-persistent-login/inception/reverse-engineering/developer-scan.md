## Developer Code Scan Results

기준: `persistent-login` 작업, 2026-12-03T08:43:15Z / 표시 Asia/Seoul. 부모의 새 exact-file snapshot 이후 아래23개 파일의 인증 관련 구간을 다시 읽고 이 handoff와 후보9개를 갱신했다. 부모가 캡처한 HEAD는 `63acbc1ebd82a58862fefd55f28f7005def0409d`이며 미커밋 소스를 포함한다. 실행·운영 증명으로 확대하지 않는다.

### 재조사 근거

초기 publish는 디렉터리 snapshot이 하위 파일 analyzed 경로를 커버하지 않는다는 도구 거부로 게시되지 않았다. 새 snapshot은 아래23개 exact-file 경로와 동일하며 source fingerprint는 `git:7747074fe416785435456258e1d8b43d81e34646`, store generation은 `sha256:f2cc819eddca31ee0c1fafb5fbd43ab792f8ac51c74f53e42a03073ba4924899`다. 재독에서 challenge/session 수명·웹 restore 부재·native protected cookie·logout/회수 분기·인증 모델·테스트와 도구 설정의 기존 결론이 동일함을 확인했다. 기존 skimmed 문서·다른 테스트와 운영 내용은 앞선 참고이며 이번 새 snapshot의 deep 조사로 승격하지 않았다.

### Scan Coverage

- **Analyzed deeply**: 다음 파일의 인증·세션·권한·테스트 설정 관련 구간을 읽고 호출 관계를 확인했다. 전체 디렉터리를 깊게 조사했다는 의미가 아니다.
  - `src/server/auth.ts`
  - `src/server/http.ts`
  - `src/server/provider.ts`
  - `src/server/config.ts`
  - `src/server/admin-onboarding.ts`
  - `src/server/storage.ts`
  - `src/web/client.ts`
  - `src/web/device.ts`
  - `src/web/App.tsx`
  - `android/app/src/main/java/app/notifyme/client/NativeApi.kt`
  - `android/app/src/main/java/app/notifyme/client/ProtectedState.kt`
  - `android/app/src/main/java/app/notifyme/client/NotifyDevicePlugin.kt`
  - `android/app/src/main/java/app/notifyme/client/DeviceSchedule.kt`의 identity·scope·signOut·clearCredentials·refresh 구간
  - `android/app/src/main/AndroidManifest.xml`
  - `android/app/src/test/java/app/notifyme/client/NativeApiTest.kt`
  - `prisma/schema.prisma`의 User·AuthIdentity·Membership·LoginChallenge·LoginProof·Session·setup 모델
  - `tests/u1/auth-session.test.ts`
  - `tests/u1/fixtures.ts`
  - `tests/u1/web.test.ts`
  - `package.json`
  - `package-lock.json`의 직접 의존성 고정 버전 항목
  - `vitest.config.ts`
  - `playwright.config.ts`
- **Skimmed only**: `tests/u1/`의 HTTP·provider·온보딩·UI 테스트 제목과 주요 인증 assertion, `tests/e2e/u1/`의 로그인·새로고침 사례, `src/web/`와 `android/app/src/` 파일 구성, `docs/00-master-design.md`, `docs/decision-register.md`, `docs/07-security-and-privacy.md`, `docs/08-test-strategy.md`, `AGENT.md`. 기준 문서는 관련 결정·인증·검증 구간을 대조했다.
- **Left out**: `node_modules/`, `dist/`, `coverage/`, `.local/`, `ds030-work/`, Android 생성 assets·bitmap·빌드·캐시, 프레임워크 설치 영역, 운영 환경·DB·자격 증명, 기존 업무 도메인의 이번 범위 밖 소스. 지침·템플릿·기존 CodeKB는 작업 규약과 병합 입력으로만 읽었고 제품 분석 범위에 넣지 않았다.

### Packages Found

- `notify-me` — npm TypeScript ESM 패키지, React 공유 UI·NestJS 서버.
- Android 클라이언트 — Capacitor bridge·Kotlin 네이티브 인증/보호 저장. Gradle 빌드 구성은 이번 조사에서 재검증하지 않았다.

### Build System

- **Type**: npm의 Prisma 생성 → TypeScript 컴파일 → Vite 정적 build. Node 요구 버전 `>=24.0.0`.
- **Config Files**: `package.json`, `package-lock.json`, `vitest.config.ts`, `playwright.config.ts`.
- **Build Dependencies**: Web의 Firebase Web SDK, 서버의 Firebase Admin/Google Auth Library/Prisma adapter; Android 네이티브는 별도 플랫폼 라이브러리. 실제 설치·컴파일은 실행하지 않았다.

### APIs Discovered

- `/api/v1`의 로그인 경로: `GET /client-config`, `POST /sessions/challenges`, `POST /sessions`, `GET /me`, `DELETE /sessions/current`.
- setup 경로: `GET /setup/candidate`, `POST /setup/confirm`, `DELETE /setup/candidate`.
- 초대 수락과 보호된 가구 경로는 같은 Firebase identity·서버 세션 검증과 이어진다. 상세 표는 후보 `api-documentation.md`가 소유한다.
- 네이티브 bridge는 `status`, `signIn`, `clearSession`, `request`, `bind` 등을 제공하며 WebView에는 cookie나 bearer 원문을 반환하지 않는다.

### Frameworks & Libraries

| 이름 | 선언 / lock 확인 | 역할 |
|---|---|---|
| React | `^19.0.0` / `19.3.1` | 공유 UI |
| React Router | `7.18.5` | 내부 탐색 |
| Firebase Web | `^12.0.0` / `12.19.0` | 웹 identity 상태 |
| Firebase Admin | `^13.0.0` / `13.10.0` | ID token 검증·회수 확인 |
| Google Auth Library | `^10.0.0` / `10.9.1` | Google proof 검증 |
| NestJS | `11.2.10` | HTTP API |
| Prisma | `7.10.1` | SQLite 접근 |
| Capacitor | `8.6.2` | native bridge |
| Vitest / Playwright | `4.1.12` / `^1.60.0` | 관련 자동 검증 |

### Test Coverage

- **Test Directories**: `tests/u1/`, `tests/e2e/u1/`, `android/app/src/test/`.
- **Test Frameworks**: Vitest, jsdom, Playwright/Chromium, JUnit.
- **Coverage Config**: `vitest.config.ts`는 server/web을 포함하고 generated를 제외하며 라인 기준 80%, hook 90초·test 60초다. 이 조사에서는 실행·현재 coverage 측정을 하지 않았다.
- 세션 테스트는 nonce·subject 불일치, proof 재사용, 현재 세션만 종료, provider 장애/거부, challenge 만료를 검증한다. 30일 서버 세션 경계와 웹 SDK 재실행 복원 검증은 아직 이 테스트에서 확인되지 않는다.
- `NativeApiTest.kt`의 2개 테스트는 payload decode와 bridge 경로·동사 허용 목록이다. Android 인증 재실행·Keystore·Firebase·네트워크 통합 증명이 아니다.

### Code Quality Indicators

- **Linting**: `package.json`에는 별도 lint script가 없다. 전체 설정 탐색을 하지 않았으므로 저장소 전체 lint 미존재로 단정하지 않는다.
- **CI/CD**: 파이프라인 소스는 이번 snapshot 밖이어서 재검증하지 않았다. 기존 배포 구조는 DS-030 후속 단계에서 재사용 전 확인한다.
- **Documentation**: 정책 D-109는 30일이지만 현재 서버 구현은 12시간이다. `docs/08-test-strategy.md`의 “실행할 앱 코드나 runner 없음” 문구는 현 코드와 맞지 않는 과거 기준선이다. 기준과 구현 차이를 요구사항 단계에서 정리해야 한다.
- 공유 App은 인증·온보딩·설정·업무 화면까지 같은 파일에 있으므로 로그인 복원 변경은 기존 상태·대기 중 요청 취소·초대 분기와 함께 검토해야 한다. 이번 조사에서 리팩터링을 제안 범위로 확정하지 않는다.

### Technical Debt Signals

1. `src/web/client.ts:160`은 `inMemoryPersistence`, `App.tsx:71`은 웹 client config 조회 후 즉시 반환한다. 웹 재방문 불편을 설명하는 코드 근거다. 실제 브라우저별 재현 결과는 아니다.
2. `src/server/auth.ts:25`의 세션 수명은 12시간이다. `createSession`과 `loginProof` 보존 계산이 같은 수명을 사용하며, setup confirm도 `createSession`을 사용한다.
3. `NativeApi.kt:28`의 `hasSession`은 Firebase currentUser와 보호 저장 cookie 존재만 확인한다. 서버 만료·회수·다른 identity의 일치까지 증명하지 않는다. 실제 API가 Firebase bearer+cookie를 다시 검증한다.
4. Android `NativeApi.request`의 Firebase Task 실패는 일반 예외로 전달되고 bridge는 `DEVICE_UNAVAILABLE`로 감싼다. 401·provider 장애·네트워크 실패를 복원 UX에서 구분하는 설계가 필요하다.
5. App의 `logout`은 웹 서버 요청 실패 시 현재 세션을 유지하고, Android 요청은 plugin의 finally에서 `schedule.signOut()`을 수행한다. 장기 복원 추가 시 명시적 로그아웃과 통신 장애를 함께 검토해야 한다.
6. setup 자격은 10분, 별도 cookie·identity/authTime·설정 주기 보호를 사용한다. 일반 로그인 30일 정책을 후보 예약 수명으로 확대하면 안 된다.

## Handoff Summary

- **Intent-relevant finding**: 브라우저는 Firebase 메모리 인증과 웹 자동 복원 부재, 서버는 자체 12시간 세션, Android는 Firebase currentUser+보호 cookie를 통한 복원 시도가 이미 있다. 따라서 “앱도 매번 로그인”을 실제 관찰로 강화하지 않는다.
- **Risks / follow-up**: 30일 상한·기존 세션 호환·새 SDK 상태와 서버 cookie/authTime 일치·명시적 logout 실패·401 대 transient 오류·초대/최초 설정을 함께 설계한다. 서버의 현재 인증·membership 검사를 생략해서 해결하지 않는다. 위젯은 후속 DS-033이다.
- **Write behavior**: STALE 저장소의 focused merge. 기존 nonfocused 운영·알림·업무 분석은 역사적 참고로 보존하고 이번에 읽지 않은 deep 경로는 shallow로 낮춘다. 후보9개만 staged에 작성하며 공유 CodeKB 게시와 링크 기록·승인 처리는 부모가 수행한다.
