---
layout: review
title: "로그인 유지 구현의 검증 명령"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/code-generation/unit-test-instructions.md"
permalink: "/reviews/261203-persistent-login/code-generation/20261206-143618946110/02-unit-test-instructions/"
---

# 로그인 유지 구현의 검증 명령

## 실행 위치와 격리

모든 명령의 working directory는 프로젝트의 ds030-work/login/source/ 독립 작업 복사본이다. 공유 checkout·fixed release에서 실행하지 않는다. 임시 SQLite·fake provider·별도 포트만 사용하고 환경 파일 전체·DB·실사용 자격은 출력하지 않는다. 코드/lock 입력 hash와 사용 릴리스 불변을 전후 확인한다.

의존성 준비의 기술 보완: 사용 중이 아니며 운영/공유 root와 분리된 기존 h2 dependency 사본은 lock과 실제 경로를 확인한 뒤 동일 파일시스템 rename으로 새 작업에 재배치할 수 있다. h2 source·dist·evidence 및 호환 경로는 보존한다. 부분 복사와 실제 완료된 사본을 구분하고, fresh 설치 시험은 별도 fresh/ 경로에서 수행한다. 실행 명령·TDD 순서·coverage 기준은 바뀌지 않는다.

## Runner 준비 — 첫 Red 전

Node≥24와 lock 일치 의존성·Prisma 생성물이 준비됐는지 확인한 뒤 기존 경로로 다음 명령을 실행한다. 이 명령을 실행할 수 없으면 도구 준비 실패이며 기능 Red가 아니다.

```sh
npx vitest run tests/u1/auth-session.test.ts tests/u1/http.test.ts tests/u1/web.test.ts tests/u1/web-interactions.test.tsx
```

## 층별 Red·Green·Refactor 명령

각 명령은 해당 테스트 파일을 만든 다음 실행한다. 컴포넌트당5~8개 기준에 정상·경계/오류2개 이상을 포함하고, 보안 matrix에 필요하면 더 작성한다. Red command·실패 assertion·exit code와 Green 결과를 각각 남긴다.

```sh
npx vitest run tests/u1/auth-session.test.ts tests/u1/http.test.ts
npx vitest run tests/u1/auth-coordinator.test.ts tests/u1/browser-auth-state.test.ts
npx vitest run tests/u1/persistent-auth-client.test.ts
npx vitest run tests/u1/persistent-login-web.test.tsx tests/u1/web-interactions.test.tsx tests/u1/mobile-admin-onboarding-web.test.tsx
./android/gradlew -p android :app:testDebugUnitTest --tests app.notifyme.client.NativeAuthLifecycleTest --tests app.notifyme.client.NativeApiTest
npx playwright test tests/e2e/u1/persistent-login.spec.ts --workers=1
```

기존 Android schedule 회귀는 해당 범위에서 별도로 실행한다.

```sh
./android/gradlew -p android/schedule-core test --tests 'app.notifyme.schedule.*'
npx vitest run tests/u1/mobile-admin-onboarding.test.ts tests/u1/runtime.test.ts tests/u1/provider.test.ts
npx playwright test tests/e2e/u1/core-flow.spec.ts --workers=1
```

## Fixture・mock

fake clock으로 정확한30일과 만료 경계를, deferred 응답으로 순서 역전을, fake storage/SDK/native로 실패 조합을 제어한다. 실제 cookie 브라우저 시험은 임시 HTTPS/local fixture와 기존 synthetic provider를 쓰고 운영 자격은 사용하지 않는다. SDK fake 성공은 실제 Firebase 저장이나 실기기의 성공이 아니다.

## Review-01 SDK 저장·소비자 경계 보완

기존 층별 명령을 유지하며 token의 SDK 지속 쓰기와 실제 설치 browser SDK 계약은 다음 타깃으로 추가 검증한다. working directory는 같은 독립 source이고 기존 hook90초·test60초·coverage lines80 기준을 바꾸지 않는다.

```sh
npx vitest run tests/u1/sdk-auth-storage.test.ts tests/u1/sdk-auth-contract.test.ts tests/u1/persistent-auth-client.test.ts --maxWorkers=1
npx vitest run tests/u1/persistent-login-web.test.tsx tests/u1/web-interactions.test.tsx tests/u1/mobile-admin-onboarding-web.test.tsx --maxWorkers=1
npx playwright test tests/e2e/u1/persistent-login.spec.ts --workers=1
```

`sdk-auth-storage`는 refresh/자동 삭제의 lease·UNSETTLED/SETTLED, 동일 값 복제, 무소유 쓰기, `_get` 대기 중 새 permit 차용을 검증한다. `sdk-auth-contract`는 설치된 `firebase12.19.0`/`@firebase/auth1.13.6`의 **실제 browser entry**·LOCAL 저장·queue를 사용하고 HTTP transport만 합성한다. Node용 export가 LOCAL을 NONE으로 바꾸는 차이 때문에 실제 browser entry를 명시한다. 초기 빈/저장 사용자 준비, refresh 저장, invalid 자동 signOut, 실제 StorageEvent, 옛 queue가 새 owner 실행 중 쓰는 경합을 확인한다. SDK의 `_set`/`_remove`·queue·storage-event·proactive 제어는 고정 버전 내부 ABI에 의존하므로 지원하지 않는 모양은 fail-closed이며 SDK 업그레이드 시 본 계약과 실제 cookie 두 탭 시험을 다시 수행해야 한다. 앱은 기존 SDK key/형식을 위임하고 별도 원문 자격 저장소를 만들지 않는다.

브라우저 E2E는 실제 cookie/HTTP/Web Locks와 fixture fake SDK이며 설치 SDK 계약 시험과 서로 다른 증거다. 둘 다 외부 Firebase 통신·실사용 계정·완전한 브라우저 재시작 수용·실기기 성공을 뜻하지 않는다. profile503 뒤에는 발급 credential과 captured logout keys를 유지해 profile만 재시도하며, 취소/새 logout과 옛 setup·SDK callback이 새 계정을 변경하지 않는지도 검증한다. native Reply/오류의 generation은 scope·sync/401 소비자까지 전달한다. 순수 lifecycle consumer 시험은 로컬 harness에서, 실제 NativeApi/Plugin/DeviceSchedule 앱 통합은 기존 Android CI의 exact reviewed commit에서 확인하며 순수 JVM 통과로 대신하지 않는다.

## Review-02 Android bridge 소비 경계 보완

다음 명령은 같은 독립 source에서 실행한다. 새 상태 mirror와 실제 App/client/device에 합성 Capacitor 응답을 연결해 listener 선등록·초기 snapshot 합류·등록/해제 owner·필수 status 필드·옛 성공/401 폐기·발급 후 profile 재시도를 검증한다. native 자격 원문은 bridge에 노출하지 않는다.

```sh
npx vitest run tests/u1/native-auth-state.test.ts tests/u1/native-auth-web.test.tsx tests/u1/sdk-auth-contract.test.ts tests/u1/sdk-auth-storage.test.ts tests/u1/persistent-auth-client.test.ts tests/u1/browser-auth-state.test.ts tests/u1/persistent-login-web.test.tsx tests/u1/web-interactions.test.tsx tests/u1/mobile-admin-onboarding-web.test.tsx tests/u4/web-interactions.test.tsx --maxWorkers=1
```

이 타깃은 실제 Kotlin Plugin/Android SDK 실행을 대체하지 않는다. 순수 lifecycle26개는 별도 JVM 증거이며 앱 Kotlin 컴파일 시도는 offline AGP/google-services/Kotlin plugin cache 부재로 configure 단계 exit1, 실제 앱 Kotlin 컴파일·앱 테스트0건이었다. 기존 Android CI의 exact reviewed commit 검증과 실제 기기 수용은 미확인으로 유지한다. timeout·coverage 기준은 바꾸지 않는다.

## Loop-back 1 — 기존 설치 설정 Chromium fixture

`tests/e2e/u4/installation-notifications.spec.ts`는 현재 native 인증 상태·구독·snapshot·요청 성공/오류의 참조를 합성한다. 제품 인증 코드를 우회하지 않고 기존 좁은 터치 화면·초안 보존·위치 용량 확인의 assertion과30초 제한을 유지한다. 같은 독립 source에서 변경 전 실패와 수정 후 통과를 다음 명령으로 대조한다.

```sh
env TMPDIR=/home/junshome/sandbox/toyproj_notify_me/.local/persistent-login/tmp npx playwright test tests/e2e/u4/installation-notifications.spec.ts --workers=1
env TMPDIR=/home/junshome/sandbox/toyproj_notify_me/.local/persistent-login/tmp npx playwright test --workers=1
env TMPDIR=/home/junshome/sandbox/toyproj_notify_me/.local/persistent-login/tmp npm run typecheck
env TMPDIR=/home/junshome/sandbox/toyproj_notify_me/.local/persistent-login/tmp npx vitest run tests/u4/web-interactions.test.tsx --maxWorkers=1
```

이 Pi에서는 이미 준비된 browser/library/fontconfig를 사용하기 위해 Playwright 명령에 다음 환경 변수도 지정한다. 새 browser·패키지를 설치하거나 HOME을 바꾸지 않는다. 최초 기본 cache의 실행파일 누락은 runner 준비 실패로 구분한다.

```text
PLAYWRIGHT_BROWSERS_PATH=/home/junshome/sandbox/toyproj_notify_me/.local/playwright
LD_LIBRARY_PATH=/home/junshome/sandbox/toyproj_notify_me/.local/chromium-deps/usr/lib/aarch64-linux-gnu
FONTCONFIG_FILE=/home/junshome/sandbox/toyproj_notify_me/.local/fontconfig-u1.conf
```

합성 Capacitor와 Chromium의 UI 소비 시험이며 실제 Android 기기·provider 통신 검증은 아니다. 기존 소스 commit의 전체370개/line88.25% 및 Android 앱 컴파일·JVM·assemble CI 결과는 [통합 검증 기록](../build-and-test/test-results.md)의 별도 입력 증거로 유지한다. fixture만 바꾼 뒤 그 전체 검증을 새로 실행했다고 표시하지 않는다.

## 통합 시 품질 기준

현재 전체 line coverage≥80%는 Build and Test에서 조립된 전체 suite로 확인한다. 위 파일 한정 명령은 전체 threshold 판정을 대체하지 않는다. 부분 run을 위해 threshold를 낮추거나 변경하지 않는다. TypeScript typecheck·후보 build·전체 coverage는 통합 검증에서 각각 실행하며 앞선 exit 때문에 후속 검증을 생략하지 않는다.

성능은 synthetic100건과 클라이언트1/5, 안정 상태60초, 복원15초, 주요 API p95≤500ms라는 NFR 측정 경계를 사용한다. npm ci의15분 상한과 DS-031 준비 실패를 숨기지 않는다. 실기기·실제 Firebase·브라우저별 완전 종료/자료 정리 복구 절차의 미확인은 미수행으로 남기고 출시 근거로 혼동하지 않는다.
