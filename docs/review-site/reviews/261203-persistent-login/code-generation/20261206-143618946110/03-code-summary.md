---
layout: review
title: "개인 기기 로그인 유지 구현 결과"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/code-generation/code-summary.md"
permalink: "/reviews/261203-persistent-login/code-generation/20261206-143618946110/03-code-summary/"
---

# 개인 기기 로그인 유지 구현 결과

## Summary

개인 브라우저·Android의 로그인 유지 후보를 구현했다. 새 명시적 일반 로그인은 정확30일이며, 자동 복원은 기존 세션을 검증할 뿐 발급·만료 연장을 하지 않는다. 서버 확인 전에는 업무를 숨기고, 로그아웃·계정 변경보다 오래된 응답과 정리 작업이 새 신원을 되살리거나 삭제하지 않도록 했다.

**현재 판정은 구현·타깃 검증을 마친 후보다. 전체 coverage≥80%와 Android 앱 통합/assemble은 미확인이다. 실제 Firebase·실기기·운영 전환·APK 설치도 수행하지 않았다.** 운영 버전은 기존 고정 릴리스를 유지한다.

## Sources

- 사용자 결정 D-109(정확30일·기존 만료 보존), D-111(진행자의 기술 판단·일반 진행 위임), Q-085의 위임에 따른 선택. [결정 등록부](../../../../../../../docs/decision-register.md), [인터뷰](../../../../../../../docs/interviews/2026-12-04-session-14.md).
- [요구사항 FR1.1~FR5.2](../../inception/requirements-analysis/requirements.md), [기능 흐름](../functional-design/functional-spec.md), [업무 규칙](../functional-design/rules.md), [보안 설계](../nfr-design/security-design.md), [성능 설계](../nfr-design/performance-design.md).
- [승인된 관측·문서 요구사항 NFR5.1/5.3](../nfr-requirements/observability-requirements.md), [ADR-041](../../../../../../../docs/decisions/ADR-041-persistent-login-coordination.md), [실행 계획](code-generation-plan.md), [검증 명령](unit-test-instructions.md).
- Testing Contract:`sha256:0bacae4a9616d92100633d2f99c73bbe37c15aea7c170c2cb0d06beca248fcb8`. TDD·Standard·기존 전체 line80%를 유지했다.

## 변경 파일과 구현 경계

| 영역 | 구현 | 관련 시험 |
|---|---|---|
| 서버 수명·인가 | `src/server/auth.ts`:일반 발급30일,proof replay 보존12시간 분리. 기존 expiresAt/endedAt·신원 결합 검사는 보존 | `tests/u1/auth-session.test.ts`, `tests/u1/http.test.ts` |
| 복원·응답 세대·15초 예산 | `src/web/auth-coordinator.ts`, `src/web/App.tsx`:초기 상태와 서버 검증,늦은 성공/401·종료·언마운트·계정 변경 처리 | `auth-coordinator.test.ts`, `persistent-login-web.test.tsx` |
| 동일 출처 변경 조정 | `src/web/browser-auth-state.ts`:Web Locks 전체 pipeline,비밀 없는 SETTLED/UNSETTLED 기록,고유 logout key,현재 소유·세대 확인 | `browser-auth-state.test.ts`, 실제 cookie E2E |
| SDK·HTTP 경계 | `src/web/persistent-auth-client.ts`, `sdk-auth-storage.ts`, `client.ts`, `api-error.ts`:SDK LOCAL 준비·token 갱신 저장·자동 삭제·저장 이벤트의 소유 조정,캡처한 신원/SDK 세대,실제 headers와 body 해석 분리 | `persistent-auth-client.test.ts`, `sdk-auth-storage.test.ts`, 설치된 browser SDK를 실행하는 `sdk-auth-contract.test.ts` |
| 공유 UI·안내 | `src/web/App.tsx`, `device.ts`, `messages.ts`:수동/자동 로그인과 최초 설정 lease,독립 종료 시도,부분 기기 정리 실패·저장 제한 안내,ko-KR/en-US | 새 인증 UI 및 기존 U1/U2/U3/U4 UI 회귀 |
| Native→공유 UI | `src/web/native-auth-state.ts`, `client.ts`, `device.ts`, `App.tsx`:비밀 없는 epoch/generation/revision,선구독과 status 합류,현재 참조 재확인·오래된 성공/오류 폐기,구독 소유권·해제·runtime 상태 검증 | `native-auth-state.test.ts`15개,실제 App/client/device 경계와 합성 Capacitor envelope를 쓰는 `native-auth-web.test.tsx`6개. Kotlin Plugin 실행과 구분 |
| Android | `NativeAuthLifecycle.kt`, `NativeApi.kt`, `ProtectedState.kt`, `NotifyDevicePlugin.kt`, `DeviceSchedule.kt`:scope/sync 및 공유 UI까지 인증 참조 전달,정확한 참조의 CAS 시작과 검증 완료 publication,독립 종료 metadata/자격 항목 제거,단일 복원 예산·잠금 순서 | `NativeAuthLifecycleTest.kt`26개,`NativeApiTest.kt`의 bridge DELETE 거부·응답 generation assertion. Plugin의 JSONObject import도 보완. 앱 SDK 통합·컴파일은 아래 미확인 |
| 실제 브라우저 | `tests/e2e/u1/persistent-login.spec.ts`, `tests/e2e/fixtures/persistent-firebase-{app,auth}.ts` | 테스트용 Vite 별칭의 fake SDK와 실제 HTTPS/HttpOnly cookie·SQLite·두 탭. fixture build는 배포 후보에서 제외 |
| 기존 시험 준비 | 기존 UI 테스트의 storage/Web Locks·SDK 준비 fixture 보완. 도메인 기대값 보존 | `tests/u1/{web-interactions,mobile-admin-onboarding-web}.test.tsx`, U2/U3/U4 UI |

새 의존성·DB 테이블·migration·서비스·포트·provider는 추가하지 않았다. DS-027 상태 배지/버튼 구분과 DS-031 홈 링크/스타일의 기존 승인 결과는 보존한 baseline이며 DS-032 신규 기능으로 집계하지 않는다. 위젯·테마·칸반·AI·포인트는 이번 변경에 포함하지 않았다.

## 주요 구현 판단

1. 자동 복원은 SDK 준비→캡처 사용자 token→기존 `/me` 검증으로 끝난다. 명시 Google 증명과 후보/일반 발급·최초 설정 확인/취소는 별도 사용자 흐름이다. 후보10분·challenge5분을30일로 늘리지 않는다.
2. 모든 cookie 변경과 앱이 시작한 SDK 지속 쓰기는 하나의 exclusive lease와 비밀 없는 기록을 사용한다. SDK 초기화부터 ready,token 갱신 저장·무효 자격 자동 삭제·저장 이벤트까지 포함한다. 수동 로그인은 가진 lease를 재사용한다. 실제 headers 또는 SDK 쓰기 완료가 확인돼야 SETTLED다. 시간 경과·응답 폐기·잠금 재획득만으로 UNSETTLED를 지우지 않는다.
3. 명시 종료는 먼저 보호 UI와 세대를 무효화하고 고유 종료 의사를 남긴다. 새 로그인은 시작 때 캡처한 종료 key만 지운다. 지연된 옛 journal 이벤트도 현재 저장값과 대조한다.
4. 로그아웃의 token/lock/SDK 대기 뒤에는 현재 action을 다시 확인한다. 옛 종료가 새 서버 세션·SDK 사용자·journal을 삭제하지 않는다. UI15초 안내와 실제 mutation 완료를 구분한다.
5. Android 종료는 KeyStore 새 암호화와 분리된 metadata commit/재읽기,기존 cookie 항목 제거를 각각 시도한다. provider 메모리 정리만으로 지속 종료를 확정하지 않는다. native 자격은 bridge로 반환하지 않는다.
6. Native snapshot은 현재 세대에서만 캡처하고 token 대기 뒤 재확인한다. generic bridge 세션 DELETE는 차단하고 전용 종료 경계를 사용한다. scheduler scope 정리는 인증 잠금 밖에서 실행하고 scheduler monitor 안에서 세대를 재확인한다. 응답·HTTP/SDK/일반 오류는 실제 요청의 인증 참조를 Plugin·scope·sync·공유 UI까지 보존하며 새 참조로 바꿔 붙이지 않는다. 오래된401은 새 종료를 시작하지 않으며,성공 sync도 retire/reconcile/drain 및 후속 요청에서 같은 세대를 검사한다.
7. 모든 지속 수단과 서버 종료가 실패하면 현재 UI를 차단하되 완료·재시작 차단을 거짓 보장하지 않는다. 인증 종료 성공과 cache/예약/geofence 부분 정리 실패도 구분한다.
8. 최초 설정은 token 대기 뒤와 요청·응답 반영 직전에 시도·신원·lease를 함께 확인한다. 종료된 웹 mutation은 직접 API로 우회하지 않는다. 준비·서버 검증 중 신원 변경도 관찰하며,늦은 성공/401과 정리 callback은 새 시도를 변경하지 않는다.
9. 명시 발급 후 프로필만 일시 실패하면 발급된 자격과 검증 맥락을 유지한다. 재시도는 새 발급 없이 프로필을 재검증하고 검증 성공 때만 캡처한 옛 종료 key를 해제한다. 취소·로그아웃은 보존된 실행기를 먼저 끝내고 별도 종료 lease로 독립 정리를 시도한다.
10. Android signIn은 발급 성공 metadata를 반환하고 프로필 조회·scope 반영을 별도 검증으로 분리한다. pending은 메모리에 두며 native에서 현재 pending의 `/me` 성공을 확인한 뒤 completeSession이 이전 key만 제거한다. 완료 시 같은 generation의 revision을 올려 지연된 이전 status/오류와 구분한다. signedIn과 restoreAllowed를 분리하고 pending을 자동 복원하지 않는다. native 자격 원문은 bridge에 반환하지 않는다.
11. Native 신원은 process epoch+generation으로,각 명령과 응답은 exact revision 참조로 검사한다. 현재 참조 확인과 새 generation 시작은 CAS로 결합한다. SDK callback은 [공식 스레드 계약](https://firebase.google.com/docs/reference/android/com/google/firebase/auth/FirebaseAuth.AuthStateListener)에 따라 UI thread에서 가벼운 metadata만 처리하며 인증 잠금·저장·SDK 대기를 수행하지 않는다. 초기 baseline·자기 SDK 변화와 외부 UID 변경을 구분하고,status·요청도 실제 UID를 재확인한다. observer는 선등록→snapshot 합류·해제 소유권을 지키며 낮은 revision과 잘못된 status를 거부한다. IPC 순간 전파를 보장했다는 의미는 아니다.

`AuthSnapshot.active`는 프로세스의 차단 해제 여부이며 실제 Firebase 사용자·cookie 유효성을 뜻하지 않는다. 실제 자격 확인은 NativeApi가 맡는다. lifecycle callback은 인증 잠금 보유 스레드에서 호출하지 않으며,외부 코드가 그 잠금에 재진입했다면 unlock 후 publishPending을 호출한다. marker 쓰기와 challenge의 이전 key 캡처도 같은 captureFor/잠금 경계로 순서를 보장한다.

SDK adapter는 현재 lock의 Firebase12.19.0/@firebase/auth1.13.6 내부 persistence/queue ABI에 의존한다. 공개 API로 보장된 계약이라고 주장하지 않는다. 저장 key·형식은 기존 SDK에 위임하고,지원하지 않는 형태·소유 없는 쓰기는 차단한다. SDK queue 진입과 저장 read 대기 전의 소유권을 캡처해 오래된 쓰기가 새 lease를 빌리지 못하게 한다. storage-event는 SDK queue 밖에서 lease를 얻어 잠금 역전을 피한다. owned token queue에서 발생한 자동 삭제 통지만 실제 정리와 기록 완료 뒤 전달하며,외부 다른 신원·null 변경은 queue/lock 대기 전에 무효화한다. 저장 실패는 차단·미완료 기록을 유지한다. 미사용 proactive refresh를 중지하고 예상치 못한 재시작은 무효화한다. 의존성 변경 시 설치된 browser SDK 계약 시험과 브라우저 회귀를 다시 수행한다.

## 검증 결과

아래 수치는 서로 중복되는 실행이 있으므로 합산하지 않는다. source를 쓰는 검증은 `ds030-work/login/source/`에서 수행했다. 순수 native 보조 harness만 프로젝트의 `.local/persistent-login/native-jvm`에 두고 isolated Android 두 파일을 명시적으로 컴파일했다.

| 실제 실행 | 결과·해석 |
|---|---|
| 서버 auth-session+HTTP | 2파일20/20,exit0. 앞선 HTTP hook timeout 이력은 보존 |
| 최종 인증/UI·실제 SDK10파일 | 129/129,exit0,11.01초. Native 상태15개·Native UI6개·설치 browser SDK10개·gate9개 및 기존 인증/UI 회귀. 아래 명령 참조 |
| 기존 U2/U3/U4 포함 UI4파일 | 35/35,exit0,6.18초. Web Locks/storage fixture 보완,도메인 기대값 유지. 위83개와 일부 중복 |
| 순수 Native lifecycle | 최종26/26,exit0,26초. main 컴파일·실제 test task 실행,test 컴파일 up-to-date. 기존 종료/scope 소비와 epoch/revision·CAS 단일 승자·구독/해제·잠금 밖 통지·검증 완료 발행 검증. Android 앱 통합 결과가 아님 |
| 기존 schedule-core | 16/16,exit0,43초. 기존 알림 로직 회귀 |
| cookie 브라우저 | 직전 웹 후보에서 초기9/9,exit0. 확장12개11pass/1fail,exit1,2.3분. 두 탭 Google 버튼5초 대기 실패·SIGNING_IN 화면의 원인 미확정. 해당 사례 단독은 같은 제한으로2.1초 통과,전체13.2초,exit0. 이번 Native 보완 뒤 전체 browser는 미반복이며 이전 combined 실패를 통과로 바꾸지 않음 |
| 기존 core-flow | 온보딩 통과. HTTPS/재시작은 combined에서75초 timeout/exit1 후 같은75초 제한의 단독 실행에서14.4초,exit0. 두 사례 모두 실제 통과했지만 combined 실패를 지우지 않음 |
| 전체 coverage | 1worker 실행을20분31초 상한에서 종료,exit130. 상세 최종 report/coverage 수치 미생성. 전체 line≥80% 판정은 미완료 |
| 중단 실행의 backend2사례 | 같은 hook90초/test60초·1worker·coverage 없이2/2,exit0,83.89초. 다른23개는 선택패턴 skip. 두 파일 전체/전체 coverage 성공이 아님 |
| TypeScript·후보 build | 현재 동일 입력에서 각각 exit0. Prisma 생성·TypeScript 컴파일·Vite52modules/436ms,index-BxdkS29q.js. 기존 React Router/Vite bundle advisory 보존 |
| 독립 fresh npm ci | 별도 fresh 경로1회537,243ms,15분 예산 이내 exit0. native SQLite 메모리 SQL 확인. 기존 dependency 재배치와 구분 |
| 입력·문서 | 공개 src/tests/Android·설정196파일 shared↔isolated mismatch0,aggregate `55d306eea8a436ac3c3bc6361f5acbafad673629c499da50dc4b443de3bb18c9`. Android 공개 자원을 더 포함한 manifest이며 개발자183파일 집계와 구분. canonical8개+검증 안내1개의1,685링크 오류0 |

최종 인증/UI 명령:

```sh
npx vitest run tests/u1/native-auth-state.test.ts tests/u1/native-auth-web.test.tsx tests/u1/sdk-auth-contract.test.ts tests/u1/sdk-auth-storage.test.ts tests/u1/persistent-auth-client.test.ts tests/u1/browser-auth-state.test.ts tests/u1/persistent-login-web.test.tsx tests/u1/web-interactions.test.tsx tests/u1/mobile-admin-onboarding-web.test.tsx tests/u4/web-interactions.test.tsx --maxWorkers=1
```

실제 browser 명령과 기존 core-flow 단독 재확인:

```sh
npx playwright test tests/e2e/u1/persistent-login.spec.ts --workers=1
npx playwright test tests/e2e/u1/persistent-login.spec.ts tests/e2e/u1/core-flow.spec.ts --workers=1
npx playwright test tests/e2e/u1/core-flow.spec.ts --workers=1 --grep 'creates a time reminder'
```

Chromium은 프로젝트의 기존 library/fontconfig를 사용했다. 처음 fontconfig 누락의 hidden 실패,별도 fresh 설치와 겹친 beforeAll30초 준비 실패,이후 실제 기능 Red는 원인을 구분해 로컬 증거에 남겼다. 기본 beforeAll30초·기존 core75/90초·버튼 expect5초·Vitest hook90초/test60초·coverage80은 올리거나 낮추지 않았다. 최종 두 탭 실패 뒤 I/O full avg10 약84.75%를 관찰했지만,단독 통과만으로 실패 원인을 I/O로 확정하지 않는다. 실패 때만 비밀 없는 단계 진단을 남기는 시험 보완을 했고 추가 전체 반복으로 압박을 늘리지 않았다.

TDD는 정확30일 발급의 실제43,200,000ms→2,592,000,000ms assertion Red,세대/저장/SDK/화면/실제 cookie 경계 Red,옛 logout의 token·잠금·queued 삭제 Red,Native snapshot·정리·2thread/소비자 Red를 먼저 확인하고 수정했다. 최초 설정의 늦은 token·프로필 검증 중 신원 변경·발급 후 일시 실패 재시도와 SDK 무소유 쓰기·deferred storage read의 실제 assertion 실패도 확인했다. import/runner 준비 실패를 기능 Red로 바꾸지 않았다.

Native 상태는 최초8개 중7개 assertion 실패,실제 App/client와 합성 bridge 소비6개 실패를 먼저 확인했다. 이어 구독 owner·해제 실패·잘못된 status,이벤트보다 먼저 도착한 native409와 낮은 revision 응답이 새 완료 상태를 무효화하는 실패를 수정했다. 순수 lifecycle도 최소 API 형태를 갖춘 뒤 실제6개 실패→21개 통과,동시 claim/외부 잠금 통지→23개 통과,완료 발행2개 실패→최종26개 통과를 각각 기록했다. 이 결과는 실제 Android SDK/Plugin 실행과 별개다.

## 성능·운영 보존

- Pi loopback HTTPS 보호 `/me`:1client100/100 성공,server p95 3ms/client p95 4.36ms;5clients100/100 성공,server p95 8ms/client p95 19.77ms,오류0. 각100개 전체를 측정했다. 첫 관찰 client 요청은40.91/16.55ms다. 합성 provider이며 외부 Firebase·전체 UI 시간은 측정하지 않았다.
- 별도 실제 AuthCoordinator+프로필1회 복원 후60,003ms 동안 새 요청/세션0·expiresAt/endedAt 불변·ACTIVE 유지. 실제 UI60초 관찰은 위 browser 시험에서 따로 통과했다.
- 실제 active proxy의 `--config`·selected/ops/Caddyfile·manifest·index·JS/CSS·API/proxy PID/시각·DB 대상 지문은 `e5d28a409aafa58975b1fe758392fa4ca314e5246233910c7b503ef7bd892f2b`로 재확인했다. selected는 기존 isolated-b-20261201,API699282/proxy699311이다. 과거 홈 디렉터리 Caddyfile을 읽는 legacy snapshot만으로 이 사실을 대신하지 않았다.
- 이번 작업의 미사용 partial/fresh node_modules만 비참조·경로 중첩을 확인해 제거했다. 약1.32GiB 회수,정상 검증 dependency·h2 호환 링크·fresh 설치 JSON/lock 보존. 정리 뒤 정상 runner·native SQLite·실제 운영 지문을 다시 확인했다.
- 같은 package-lock SHA-256:`20a652443b4a972b7dc44c6ae6b8f45d30f3d3ab45516829c16900cba945fb99`. npm의 기존 보안 경고는 별도 의존성 정비 후속이다. audit fix/major 변경은 하지 않았고 노출 분석 완료로 표시하지 않는다.

로컬 명령·시각·해시·실패 이력의 상세 증거는 `.local/persistent-login/implementation-evidence.md`, `root-verification.md`, `performance-evidence.json`, `fresh-install.json`에 있다. 이들은 공개 검토 문서와 분리한 로컬 실행 기록이다. 핵심 수치와 한계는 본 문서에도 보존했다.

## 미완료 검증과 다음 행동

| 항목 | 현재 상태·이유 | 다음 행동 |
|---|---|---|
| 전체 line≥80%·전체 기존 회귀 | Pi 전체 실행 exit130,수치 없음. SD I/O pressure full 약92%·worker D상태를 관찰했으나 상세 미수집 실패를 모두 timeout으로 확정하지 않음 | 기존 application CI에서 검토된 exact source commit의 전체 verify:u1 결과 확인 |
| Android NativeApiTest·앱 compile/assemble | 최근 compileDebugKotlin offline 시도도 AGP8.13.0/google-services4.4.4/Kotlin2.2.20 cache 부재로 configure exit1,95초. 실제 Kotlin 앱 컴파일·앱 테스트0건 | 기존 Android CI의 app:testDebugUnitTest/assemble 결과를 exact commit으로 확인 |
| 실제 Firebase 저장·Android 실기기 | fake SDK·순수 JVM·browser 결과로 대체할 수 없음 | 비운영 자격/대상 앱의 실제 로그인→재실행→종료 검증 |
| 브라우저별 완전 종료·자료 정리 복구 | 실제 환경 절차는 아직 미확인 | 브라우저/OS별 절차 확인 후 사용자 운영 가이드에 근거 추가 |
| 운영 전환·APK 설치 | 미수행 | 검증 후보·버전·manifest·복구 절차와 별도 승인 범위로 진행 |

기존 CI는 이미 저장소에 있다. application checks는 `npm run verify:u1`,Android checks는 JVM 및 `:app:testDebugUnitTest :app:assembleDebug`를 실행한다. 이 문서는 아직 실행되지 않은 CI를 통과로 기록하지 않는다. 빌드·테스트 단계에서 그 결과를 확인해야 한다.

## 문서·추적성과 계획의 차이

제품 수용 기준·설정 상수 소유·보안·테스트·운영·도움말·DS-032 추적표·ADR-041을 현재 구현과 연결했다. 기존 ID·결정·열린 질문은 보존했다. 로컬 native 보조 harness와 fake SDK build는 검증 도구이며 제품 모듈·새 provider가 아니다.

`traceability.json`은13개 상세 FR·13개 BR·14개 NFR의40개 ID를 실제 구현/시험 파일에 연결한다. 생성기가 누락한 NFR5.1/5.3은 승인된 observability 원본에서 보존했다. `OK`는 구현/시험 연결이 존재함을 뜻하며,미완료 전체 coverage·Android 통합·실기기·배포를 통과로 바꾸지 않는다.

계획 Step7/9에는 앱 통합·전체 coverage가 남고 Step10의 일반 문서 갱신·요약·추적성·후보 확인 절차는 완료했다. 이번 결과는 이 미완료 검증을 생략하자는 선택이 아니며,다음 검증 단계에서 계속 확인할 작업이다. 위젯 DS-033은 후속 작업으로 유지한다.

## Loop-back 1 — 설치 설정 Chromium fixture 보완

통합 검증에서 source commit `3f3bfcca1b28cccc1fb753552141d6b44f70ec4f`의 application CI는 typecheck/build·Vitest370/370·전체 line88.25%를 통과했고 Chromium17/18이었다. Android CI는 앱 SDK 컴파일·JVM·assemble에 성공했다. 이 결과는 [Build and Test 실행 기록](../build-and-test/test-results.md)의 해당 입력 증거이며 아래 fixture 변경 뒤 새로 실행한 결과와 구분한다. 위 표의 이전 로컬 미확인·실패 이력도 삭제하지 않는다.

이번 변경은 [설치 설정 E2E](../../../../../../../tests/e2e/u4/installation-notifications.spec.ts)1파일의 가상 Capacitor 계약만 보완한다. auth epoch/generation/revision/active와 restoreAllowed, native callback listener 등록·해제, snapshot/status, 요청 성공·오류의 origin metadata를 제공한다. 요청은 captured ref를 확인한다. 앱·Kotlin·의존성·CI·제품 정책·기존30초·화면 동작/assertion은 변경하지 않았다. 실제 Android SDK나 기기 실행으로 간주하지 않는다.

검증 cwd는 계속 `ds030-work/login/source`다. 프로젝트의 기존 Chromium/library/fontconfig와 프로젝트 TMPDIR을 사용했으며 설치나 HOME 재지정은 하지 않았다. 환경과 재현 명령은 [검증 안내](unit-test-instructions.md#loop-back-1--기존-설치-설정-chromium-fixture)에 있다.

| 이번 실제 실행 | 결과 |
|---|---|
| 기본 browser cache로 지정 타깃 실행 | 실행파일 부재로 launch exit1,6ms. 제품 Red로 세지 않음 |
| 기존 browser 경로를 지정한 변경 전 같은 타깃 | Add reminder link 대기30.1초·기존 line49,exit1. CI 실패를 실제 재현 |
| 최소 fixture 수정 뒤 같은 타깃 | 1/1pass,case835ms,total1.9초,exit0. 기존 assertion과30초 유지 |
| 영향 UI `npx vitest run tests/u4/web-interactions.test.tsx --maxWorkers=1` | 2/2pass,exit0,2.47초 |
| `npm run typecheck` | exit0. 독립 source의 Prisma 생성·TypeScript 검사 |
| 전체 `npx playwright test --workers=1`1회 | 10pass/2fail/1interrupted/5did-not-run,5.1분,exit130. 기존 core-flow75초/90초 timeout2개이며 두 번째는 서버 준비 poll에서 제한 초과. I/O full avg60=70.83%를 관찰했으나 원인을 확정하지 않음. root 요청으로 실행 중 안정상태60초 시험을 중단. 전체 suite 통과로 표시하지 않음 |

전체 실행에서 u4 사례는 아직 실행되지 않았으며 위 단독 Green이 이번 수정의 실제 근거다. 같은 Pi에서 전체를 반복하지 않고 독립 검토 후 fixture-only commit의 기존 hosted CI에서 전체 Chromium을 다시 확인한다. 이번 변경을 이전 독립 검토가 검토했다고 표시하지 않는다. 실제 기기·Firebase 서비스·운영 전환·APK 설치는 여전히 미수행이다.

fixture SHA-256은 변경 전 `09fd53c8b22e68f23f9763308ef7b3af18ddc5f0beb63ceb59cf303d55edbdd2`, 최종 `928db132fb66c8b7d1804bf5c9a2a0398a714b1148dc1726e356ad2c27a4e091`이다. 첫 Green 뒤에는 응답 wrapper 내부 들여쓰기만 정리했고, 전체 실행 중단 후 이 최종 입력의 같은 u4 타깃을1회 확인해 **1/1pass,case13.2초,total14.0초,exit0**였다. shared/isolated183개 입력 불일치0,aggregate `ba4e53acbf434d0d4c2b9efd38e6827bdfb1fbbad34ad216ebbdddaa326f1fd0`이며 root의 더 넓은 공개 입력 집계와 범위가 다르다. 문서 검사1,686링크 오류0,요약의 새 링크3개 대상/anchor 오류0,`git diff --check` exit0을 확인했다. 앱·테스트 설정·lock은 이번 작업에서 변경하지 않았다. 운영 접근/변경·서비스 재시작은 하지 않았다. 이 입력의 fixture/단계 문서를 동결하고 새 독립 검토로 인계한다.

## Assumptions & Open Questions

None.

새 제품 정책을 가정하지 않았다. 위의 실행 미확인은 기술 검증의 남은 작업으로 명시했으며 사용자 승인이나 성공 근거로 대체하지 않았다.
