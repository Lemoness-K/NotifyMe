---
layout: review
title: "로그인 유지 구현 계획"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/code-generation/code-generation-plan.md"
permalink: "/reviews/261203-persistent-login/code-generation/20261206-143618946110/01-code-generation-plan/"
---

# 로그인 유지 구현 계획

## Summary

- Builds: 개인 웹·Android의 정확한30일 로그인 유지와 검증된 재실행 복원, 안전한 로그아웃.
- Touches: 서버 auth, 공유 UI 인증 경계, Android NativeApi/ProtectedState와 관련 테스트·도움말.
- Tests: 관련 구성요소별5~8개를 기준으로 약45~60개 회귀·경계 사례와 실제 cookie 두 탭 검증, 기존 전체 회귀·line80%.

## 범위와 근거

DS-032 로그인 유지의 단일 구현 반복이다. 별도 Unit·story는 생성하지 않고 승인 requirements의 FR1.1~FR5.2, BR1.1~BR5.2와 상세 NFR14개를 추적한다. D-109 정확30일·절대 만료와 D-111 위임에 따른 Q-085 A를 적용한다. 원본 설계는 ../functional-design/ 및 ../nfr-design/의 전문 문서다.

홈 이동·온보딩·초대·가구 권한·기존12시간 세션을 보존한다. 위젯·칸반·테마·AI·포인트·추가 provider·공유 모니터·무기한 갱신은 이번 변경에 포함하지 않는다. 새 의존성·DB 테이블·서비스·포트·인증 제공자를 도입하지 않는다.

## 작업·검증 경로

애플리케이션 변경은 현재 공유 checkout의 해당 파일을 수정한다. 기존 다른 변경을 보존하고 비교 가능한 시작 hash를 기록한다. build·Prisma generate·테스트는 사용 서비스가 참조하지 않는 ds030-work/login/source/의 작업 복사본에서 실행한다. .git·환경/비밀·DB·기존 dist·다른 작업 복사본은 가져오지 않는다. 현재 소스/manifest/lock과 테스트에 필요한 공개 파일만 복사하고 입력 hash를 확인한다.

원본 보호 대상은 /opt/notify-me-release/selected 및 해당 릴리스·DB·프록시다. 별도 작업 복사본의 의존성은 lock 일치 여부를 확인한 독립 사본으로 준비한다. SD에서 전체 재복사가 오래 걸리는 경우, 완료된 이전 h2 검증의 독립 dependency 디렉터리가 사용 중이 아니고 운영/공유 root와 분리돼 있음을 확인한 뒤 login/source/node_modules로 동일 파일시스템 rename 재배치할 수 있다. h2 앱 source·dist·evidence는 보존하고 옛 node_modules 경로는 호환 symlink로 유지한다. 이번 부분 복사는 따로 보존하며 .local/persistent-login/reuse-dependencies.mjs 같은 준비 helper로 조건·lock·실제 경로·운영 불변을 확인한다. 이는 기존 독립 사본의 귀속 변경이며 새 설치로 보고하지 않는다. 새 npm ci는 별도 ds030-work/login/fresh/에서15분·1회 예산으로 시도하고 실패하면 종료 코드·원인을 기록한다. 공유 또는 고정 사용 릴리스의 node_modules를 변경하는 symlink를 만들지 않는다.

## 순서가 있는 구현 단계

- [ ] Step 1 — 기존 runner·분리 환경 준비. package.json, vitest.config.ts, playwright.config.ts, Android Gradle/JDK/SDK를 확인한다. 기존 U1 인증/API/UI의 정확한 명령을 먼저 분리 실행해 baseline을 남긴다. 테스트 설정을 검토하되 threshold·timeout·coverage를 낮추지 않는다. 사용 릴리스/asset/manifest·PID/실행 경로·DB 대상의 읽기 전용 전후 비교를 준비한다. 새로운 helper는 .local/persistent-login/에 한정하고 운영 설정·실사용 자격은 쓰지 않는다. [NFR3.1, NFR4.1]

- [ ] Step 2 — 세션 발급·저장·API 경계 TDD. tests/u1/auth-session.test.ts와 tests/u1/http.test.ts에서 정확2,592,000,000ms·기존12시간·endedAt·만료±1ms·후보/challenge 불변·자동 조회 비갱신·issuer/subject/authTime·회수·membership 거부 테스트를 먼저 추가/검토해 Red를 기록한다. src/server/auth.ts 일반 발급 수명만 최소 변경해 Green, 공통 발급 경계를 Refactor한다. 필요한 HTTP 경계 변경은 src/server/http.ts에 한정한다. 새 schema/repository는 설계상 불필요하므로 별도 DB/Repository 구현 층은 생략하며 기존 임시 SQLite 검증으로 보존을 입증한다. [FR1.1~1.3, FR3.3, FR5.2; NFR1.1/1.2]

- [ ] Step 3 — 클라이언트 상태·시간·응답 세대 TDD. tests/u1/auth-coordinator.test.ts의5~8개 이상 주요 시나리오에서 복원 single-flight·하나의15초 예산·늦은 성공/401·계정 전환·retry·unmount·미완료 쓰기를 먼저 Red로 확인한다. src/web/auth-coordinator.ts에 최소 상태 조정 로직을 구현해 Green 후 UI/SDK와 독립적인 책임 경계만 Refactor한다. 존재하지 않는 import/runner 실패만을 기능 Red로 기록하지 않는다. [FR2, FR3.1, FR4.1/4.2; NFR3.3/3.4]

- [ ] Step 4 — 웹 저장·다중 탭 변경 조정 TDD. tests/u1/browser-auth-state.test.ts에서 Web Locks·비밀 없는 journal·고유 logout key를 주입 가능한 저장/잠금 port로 검증한다. 작업 기록은 하나의 명시 로그인 전체 pipeline 동안 유지하고 challenge/proof/session/setup 각 요청의 현재 진행 경계를 구분한다. 사용자 입력 대기 중 탭 종료, 첫 headers 수신 뒤 후속 발급 전 종료, headers 유실, body 파싱 실패, 새 logout key와 과거 key 정리 경합을 포함한다. src/web/browser-auth-state.ts를 구현·Green·Refactor한다. 불확실한 작업은 timeout/lock 재획득으로 해제하지 않는다. 조정 저장/잠금이 없으면 안전하지 않은 발급으로 fallback하지 않는다. [FR2.3, FR3.1/3.2, FR4.2; NFR2.2/2.3]

- [ ] Step 5 — SDK adapter·HTTP 응답 경계 TDD. tests/u1/persistent-auth-client.test.ts에서 초기 준비·LOCAL 설정·없는 사용자·제공자 일시/확정 오류·저장 제한·캡처한 사용자 token supplier·각 cookie 변경 응답 headers/body 경계를5~8개 이상 검사한다. src/web/client.ts와 필요 시 src/web/persistent-auth-client.ts를 수정해 하나의 SDK 초기화와 명시 로그인/복원 경계를 구현한다. 세션/후보/취소/로그아웃의 cookie 변경을 모두 같은 조정자로 통과시키고 headers 확인과 API 본문 해석을 구분한다. Green 후 중복 초기화와 불필요 추상화를 정리한다. [FR2.1/2.3, FR3.2, FR4, FR5; NFR2.1/2.3]

- [ ] Step 6 — 공유 UI 행동 TDD. tests/u1/persistent-login-web.test.tsx 및 기존 tests/u1/web-interactions.test.tsx, tests/u1/mobile-admin-onboarding-web.test.tsx에서 서버 확인 전 업무 숨김·복원중·재시도·재로그인·서버 종료 미확인·전체 종료 수단 실패·새 계정 보호·setup/초대의 명시성을 먼저 Red로 확인한다. src/web/App.tsx, src/web/device.ts, src/web/messages.ts와 필요한 최소 styles를 구현해 Green·Refactor한다. 오류 문구는 ko-KR/en-US resource로, 사용자 화면에는 lock/journal 내부 용어를 노출하지 않는다. 완료 성공은 확인된 지속 효력에서만 표시한다. 기존 홈 링크와 내비게이션을 보존하고 필요한 interactive data-testid를 추가한다. [FR2~5, PR-AC-071~075; NFR5.1]

- [ ] Step 7 — Android 경계 TDD. android/app/src/test/java/app/notifyme/client/NativeAuthLifecycleTest.kt와 기존 NativeApiTest.kt에서 공통 generation·늦은 저장 차단·종료 표식·각 정리 실패·모두 실패·메모리 자격 snapshot·bridge 비노출을5~8개 이상 먼저 Red로 확인한다. 순수 Kotlin 보조 경계 NativeAuthLifecycle.kt가 필요하면 app 내부에서 만들고 외부 모듈/의존성은 추가하지 않는다. NativeApi.kt, ProtectedState.kt, NotifyDevicePlugin.kt와 필요한 기존 DeviceSchedule.kt 경계만 수정해 Green·Refactor한다. provider token 대기와 HTTP가 복원15초 남은 예산을 공유하도록 한다. KeyStore 실패가 종료 metadata 및 다른 정리 시도까지 생략하지 않게 한다. [FR2.2, FR3, FR4.2; NFR2.1/2.2, NFR3.3]

- [ ] Step 8 — 실제 브라우저 cookie 경계 TDD. tests/e2e/u1/persistent-login.spec.ts와 필요한 test fixture를 먼저 추가해 재방문·서버 확인·두 탭의 challenge/발급/종료·새 logout key·탭 종료와 미확인 journal·headers/body 실패·이전 신원 복귀 차단을 실제 HttpOnly cookie와 함께 검증한다. 기존 synthetic provider·임시 SQLite만 사용한다. 실사용 Firebase/Google 자격이나 운영 서버를 사용하지 않는다. SDK fake의 persisted 사용자와 token 발급은 테스트 fixture 안에서만 제공하고 실제 SDK 저장 검증 결과로 혼동하지 않는다. 관찰된 실제 기능 실패에 필요한 최소 수정만 하고 Green·Refactor한다. [FR1~5; NFR2.3, NFR3.1/3.4]

- [ ] Step 9 — 통합 회귀·부하·후보 build. 정확한 단계별 명령으로 UI/unit·API·Kotlin JVM을 확인하고 독립 복사본에서 typecheck/build, 기존 전체 coverage line≥80%, 선택 E2E를 실행한다. synthetic100건·클라이언트1/5개에서 서버 p95≤500ms 및 성공률/오류를 측정하고 SDK/전체 UI 시간과 구분한다. 안정 상태60초 동안 새 auth polling·자동 세션 쓰기0건을 검증한다. fresh 설치·Android assemble/실기기·브라우저별 복구 절차의 실제 결과/미수행을 분리한다. DS-031 onboarding 준비 timeout과 fresh npm 미확인을 숨기거나 timeout 상향으로 통과시키지 않는다. 실패는 원인과 종료 코드로 보고하고 품질 기준을 낮추지 않는다. [NFR3.1~3.4, NFR4.1, NFR5.2/5.3]

- [ ] Step 10 — 문서·추적성·코드 요약과 후속 인계. docs/01-product-requirements.md, docs/05-settings-and-feature-configuration.md(정책 상수 소유만), docs/07-security-and-privacy.md, docs/08-test-strategy.md, docs/06-deployment-and-operations.md, docs/u1-local-run.md, docs/09-feature-design-coverage-and-backlog.md와 ADR-041의 실제 변경·검증 링크를 정합화한다. 다른 기존 변경은 덮어쓰지 않는다. 원본 사용 asset/manifest·서비스/PID·DB 대상 불변을 재확인한다. code-summary.md와 traceability.json은 실제 구현/시험 파일을 가리키며 테스트 미수행 이유를 명시한다. 배포 후보·브라우저 옛 탭 종료·재방문/로그아웃 확인·복구 절차를 준비하되 실제 운영 전환/재시작·APK 설치는 이 계획에서 실행하지 않는다. [NFR4.2, NFR5.1/5.3]

## 통합 검증에서 확인한 fixture 보완

Step 8·9의 필요한 회귀 fixture 범위에 `tests/e2e/u4/installation-notifications.spec.ts`를 포함한다. 기존 가상 Capacitor의 인증 상태·구독·snapshot·요청 응답 참조를 현재 Android bridge 계약에 맞춘다. 변경 전 같은30초 제한의 실제 Chromium 시나리오 실패를 확인하고, 최소 fixture 수정 후 같은 시나리오와 전체 Chromium 회귀를 확인한다. 실제 인증 차단·제품 코드·기존 timeout·coverage 기준을 완화하지 않는다. 적용 근거와 예상 영향은 [통합 검증 실행 기록](../build-and-test/test-results.md#loop-back-log)에 보존한다. 그 외 구현은 보존하며 이번 수정은 기기 수용이나 운영 전환의 승인이 아니다.

## 검증 결과의 해석

현재는 구현 전 계획이다. 테스트 수는 범위 산정이며 통과 수가 아니다. 사전 runner 실패를 기능 실패로, fake SDK를 실제 Firebase/기기로, dependency 복사를 fresh 설치로 바꾸어 보고하지 않는다. 성공 기준은 승인 요구사항과 NFR 원본을 따른다. 변경이 불필요한 schema/formatter/package/CI는 그대로 두며 필요한 차이가 확인되면 영향과 근거를 계획에 기록한다. 출시/운영 전환은 검증된 후보·복구 근거와 별도 확인 뒤다.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "변경 동작과 주요 위험을 검증하는 테스트를 먼저 작성·검토하고 가능한 경우 실패를 확인한 뒤 구현하여 통과시키며 관련 회귀 검증을 실행한다.",
  "scope": "refactor",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: tdd\n- **Methodology evidence**: D-071(테스트 우선 구현)과 `AGENT.md` §8, `docs/08-test-strategy.md` §2에서 이미 확정했다.\n- **Ordering**: 변경 동작과 주요 위험을 검증하는 테스트를 먼저 작성·검토하고 가능한 경우 실패를 확인한 뒤 구현하여 통과시키며 관련 회귀 검증을 실행한다.\n- D-070(개발 루프·환경 분리)에 따라 TypeScript 전체 typecheck, 관련 unit/UI, 임시 SQLite API integration을 적용하고 Kotlin 변경 시 해당 JVM 테스트를 추가한다. 기능·운영 변경에 맞춰 브라우저 E2E와 운영 검증을 별도로 수행한다.\n- 전체 line coverage 80%를 유지한다. 현재 `docs/08-test-strategy.md` §3와 `vitest.config.ts`의 `thresholds.lines: 80`은 일치한다. 이전 팀 기록의 coverage 충돌 메모는 현재 파일과 맞지 않아 다시 질문하지 않는다.\n- 자동 테스트에는 synthetic fixture·임시 SQLite·fake provider를 사용한다. 운영 데이터·계정·자격 증명을 사용하지 않는다. build 또는 `verify:u1`처럼 `dist`를 쓰는 검증은 사용 서비스가 참조하지 않는 별도 작업 복사본에서만 실행한다.\n- 분리된 환경의 build 전후 사용 asset hash·서비스 실행 경로·DB 대상의 불변성을 검증하고 실행 환경·명령·결과·미수행을 각각 남긴다. 환경 파일 전체와 DB 내용은 출력하지 않는다."
    },
    {
      "layer": "project",
      "text": "- Follow `docs/08-test-strategy.md` and the verification rules in `AGENT.md`. Use synthetic data and local test resources; never connect tests to production data or credentials."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "tdd",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - Red: write the failing tests and record the failing command output.",
      "Data model / database behavior - Green: implement only enough behavior to pass.",
      "Data model / database behavior - Refactor: improve the implementation while tests stay green.",
      "Repository / data access - Red: write the failing tests and record the failing command output.",
      "Repository / data access - Green: implement only enough behavior to pass.",
      "Repository / data access - Refactor: improve the implementation while tests stay green.",
      "Business logic - Red: write the failing tests and record the failing command output.",
      "Business logic - Green: implement only enough behavior to pass.",
      "Business logic - Refactor: improve the implementation while tests stay green.",
      "API / endpoint - Red: write the failing tests and record the failing command output.",
      "API / endpoint - Green: implement only enough behavior to pass.",
      "API / endpoint - Refactor: improve the implementation while tests stay green.",
      "Frontend behavior - Red: write the failing tests and record the failing command output.",
      "Frontend behavior - Green: implement only enough behavior to pass.",
      "Frontend behavior - Refactor: improve the implementation while tests stay green.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:0c67b1dc1353b2e55e60013a099f8902a180d3a44038052f07f6742b270f63d3",
  "contract_sha256": "sha256:0bacae4a9616d92100633d2f99c73bbe37c15aea7c170c2cb0d06beca248fcb8"
}
```
