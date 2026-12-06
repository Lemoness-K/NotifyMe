# ADR-041 개인 기기 로그인 복원과 인증 변경 조정

## Status: Accepted

## Context

D-109 개인 기기30일과 D-111 자율 판단, DS-032·F-ACC-002·PR-AC-071~075가 원천이다. Firebase 신원과 서버 HttpOnly session cookie를 함께 검증하는 기존 구조에서 웹은 inMemory 인증이라 재진입 복원이 없었다. cookie를 바꾸는 늦은 응답은 UI generation 검사만으로 제어되지 않는다.

## Decision

기존 SDK 지원 LOCAL persistence와 초기 authStateReady 뒤 `/me` 검증으로 복원한다. 정상 일반 세션만 정확30일로 발급하고 복원·SDK refresh는 만료를 연장하지 않는다. 웹 인증 변경은 Web Locks와 비밀 없는 지속 작업 기록으로 조정한다. 소유자 소실·headers 미확인 작업은 자동 재발급/시간 경과로 해제하지 않는다. 종료 의사는 고유 append-only key로 먼저 기록하고 새 수동 로그인은 캡처한 이전 key만 정리한다. native 원문 자격은 기존 OS 보호 경계에 유지한다.

## Consequences

보호 UI 활성화는 서버 검증 이후다. 불확실한 cookie 작업은 같은 profile의 새 로그인까지 차단할 수 있어 분리 profile 또는 검증된 완전 종료·사이트 자료 정리 절차가 필요하다. 기존/신규 웹 탭 혼재는 배포 절차에서 제거해야 한다. 전체 지속 종료 수단과 서버 종료가 실패하면 완료 아님·복구 안내로 처리하고 재시작 보장을 주장하지 않는다(Q-085의 위임에 따른 A 선택).

## Alternatives Considered

cookie만 확인하는 복원은 제공자/인가 검증을 생략한다. 임의 JS token 저장은 기존 비밀 경계를 바꾼다. 탭 메모리 mutex·잠금만 사용·timeout 후 무조건 해제는 늦은 cookie 부작용을 다루지 못한다. 새로운 인증 서버/제공자·세션 모델 전면 교체는 이번 범위에 필요하지 않다.

## Verification

구현 단계 보완: 작업 기록을 SETTLED/UNSETTLED로 나눈다. 모든 cookie 요청·SDK 지속 쓰기 전에 UNSETTLED를 확인하고 실제 완료 뒤에만 SETTLED를 기록한다. 새 소유자가 exclusive lock과 명확한 SETTLED 기록을 함께 확인하면 정상 사용자 입력 대기 중의 탭 종료를 회수할 수 있다. 미확인 작업은 계속 차단하며 늦은 callback은 executor 종료 뒤 부작용을 시작할 수 없도록 한다. D-111의 위임에 따른 진행자 기술 판단이며 최종 코드 검토의 별도 확인 대상이다.

연결부 회귀 보완: 늦게 도착한 옛 journal 이벤트는 현재 저장값과 대조한다. 옛 logout은 token/lock 대기 뒤와 각 삭제·서버 요청 직전에 현재 UI generation을 확인하고, queued provider 삭제는 journal을 쓰기 전에도 소유권을 확인한다. 인증의 지속 종료와 native 기기 자료 정리 실패는 별도 결과로 안내한다. 해당 경합은 UI/저장 단위 시험에서 실제 Red→Green으로 확인했다.

Review-01 보완: token 조회도 SDK 지속 변경이다. 설치된 `firebase12.19.0`/`@firebase/auth1.13.6`의 browser bundle에서 `getIdToken`은 refresh를 저장하고 invalid-user 오류에서 자동 signOut하며, storage-event도 token 조회/현재 사용자 저장을 실행한다. [SDK 저장 adapter](../../src/web/sdk-auth-storage.ts)는 기존 SDK LOCAL delegate의 저장 key·형식·listener를 그대로 위임한다. 원문 자격을 별도 앱 저장소에 복제하지 않는다. `initializeAuth` 생성 전부터 ready 완료까지, 앱의 signIn/signOut/token 호출, SDK storage-event 진입을 소유된 lease로 감싼다. storage-event는 SDK queue에 들어가기 전에 lock을 얻어 callback의 실제 async 완료까지 기다리므로 queue 안에서 Web Lock을 기다리지 않는다. 수동 pipeline의 token은 기존 lease를 재사용한다.

SDK queue callback은 진입 당시의 permit을 캡처한다. 옛 queue 작업은 새 managed lease가 활성화돼도 그 권한을 빌릴 수 없다. 같은 값의 storage 복제는 쓰기를 생략하고 무소유 실제 `_set`/`_remove`는 거부·신원 무효화한다. 현재 auth 전용 앱은 Firebase interop token listener/다른 Firebase 서비스를 사용하지 않는다. SDK proactive refresh는 명시적으로 중지하며 추가 기동 시도를 안전하게 거부한다. token은 실제 업무/명시 복원 요청 때 갱신하고 자동 polling을 추가하지 않는다. SDK 목적의 journal은 같은 신원의 token 유지에 쓰이므로 다른 탭의 보호 화면을 매번 폐기하지 않는다. 실제 LOGIN/고유 logout key/SDK 신원 변경은 계속 폐기 경계다.

SDK 자동 signOut의 null-user observer가 token effect의 실제 완료보다 먼저 lease를 끝내는 경합은 별도 순서 경계다. 현재 token의 소유된 SDK queue에서 온 자동 삭제 통지만 effect 정리/SETTLED 뒤 전달한다. 외부 storage-event의 다른 uid 또는 null은 SDK queue/lock 대기 전에 신원 version을 즉시 무효화하며 외부 신원 observer를 지연하지 않는다. 저장 실패는 즉시 차단하고 실패한 쓰기의 UNSETTLED를 유지한다. 의도된 setup 취소/오류 정리는 해당 executor의 watch만 먼저 종료하므로 완료된 SDK 삭제를 새 신원 변경으로 오인하지 않는다.

이 adapter의 `_set`/`_remove`·queue·storage-event·proactive 제어는 안정된 공개 Persistence API 전체가 아니라 **고정 SDK 내부 계약 의존**이다. 모양이 지원되지 않으면 저장 차단으로 종료한다. SDK 업그레이드 전 [설치 SDK 계약 시험](../../tests/u1/sdk-auth-contract.test.ts)과 [저장/권한 시험](../../tests/u1/sdk-auth-storage.test.ts), 실제 cookie 두 탭 회귀를 필수 재검증한다. 계약 시험은 실제 browser SDK와 LOCAL 저장/queue를 사용하고 HTTP transport만 합성하므로 실제 Firebase 서비스·계정·기기 수용 시험과 구분한다.

수동 발급 뒤 profile의 일시 실패는 credential·현재 SDK 신원·lease·captured logout keys를 보존한다. 명시 재시도는 profile만 검증하며 추가 세션을 발급하지 않는다. 보호 UI 반영과 이전 logout key 정리는 성공 뒤에만 한다. setup의 confirm/cancel은 캡처한 시도·신원·lease를 재검사하고 종료된 웹 mutation을 직접 HTTP 호출로 바꾸지 않는다. native Reply/오류는 generation을 scheduler 소비자까지 유지하며 stale 성공/401은 새 자격 정리로 바꾸지 않는다.

Review-02에서는 native 발급 성공과 `/me`·scope 검증을 분리한다. 프로세스 메모리의 pending은 실제 native `/me` 성공을 기록하고, completeSession이 current pending·verified·exact ref를 확인한 경우만 캡처한 이전 key를 정리한다. 키 정리와 publishIfCurrent는 같은 mutation 경계에서 수행하고 unlock 뒤 이벤트를 전달한다. 완료는 같은 generation의 revision을 증가시킨다. JS credential 신원은 epoch+generation으로 유지하되 각 요청·응답·정리는 exact revision ref로 묶어 own completion이 자기 시도를 취소하지 않고 옛 status/401은 폐기되게 한다. signedIn과 restoreAllowed는 별도이며 lifecycle active만으로 SDK/cookie나 복원 가능성을 추정하지 않는다.

[NativeAuthState](../../src/web/native-auth-state.ts)는 listener 선등록→snapshot 합류, 단조 revision, 준비 owner별 handle, 해제 실패 뒤 재준비를 관리한다. authoritative status의 필수 boolean은 event와 구분해 검증한다. bridge 응답·401 소비 전 현재 status를 확인하고 native가 ref 종료를 확인하면 event가 늦어도 그 옛 mirror만 무효화한다. 오래된 오류의 origin은 새로운 snapshot으로 다시 붙이지 않는다. reference 기반 begin은 원자적이며 marker 쓰기와 challenge key 캡처는 같은 잠금/세대 경계로 순서를 보장한다.

Firebase Android provider의 초기 baseline·own SDK 호출과 외부 신원 전환을 구분한다. UI callback에서는 SDK currentUser와 원자 metadata만 관찰하고 네트워크/보호 저장/credential lock 대기를 하지 않는다. Task 결과와 현재 사용자가 다르거나 두 번째 외부 UID 전환이 발견되면 현재 세대를 먼저 무효화해 catch 정리가 새 사용자를 삭제하지 않게 한다. 실제 Android SDK/Plugin 컴파일·기기 검증은 로컬 도구 준비 실패로 미확인이며 [bridge envelope 회귀](../../tests/u1/native-auth-web.test.tsx)와 root의 순수 JVM 결과로 대신하지 않는다. IPC의 비동기 전파 한계에 대해 순간적인 전역 동시성을 보장한다고 주장하지 않는다.

원본 상세 설계와 구현·검증 추적은 [NFR Design](../../aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-design/security-design.md), [검증 matrix](../../aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-design/reliability-design.md), [DS-032](../09-feature-design-coverage-and-backlog.md#ds-032)를 따른다. 구현 후보는 [서버](../../src/server/auth.ts), [SDK adapter](../../src/web/persistent-auth-client.ts), [웹 조정](../../src/web/browser-auth-state.ts), [UI](../../src/web/App.tsx), [native](../../android/app/src/main/java/app/notifyme/client/NativeAuthLifecycle.kt)에 있다. [실 cookie/SDK fake E2E](../../tests/e2e/u1/persistent-login.spec.ts)와 [순수 JVM](../../android/app/src/test/java/app/notifyme/client/NativeAuthLifecycleTest.kt)은 실제 Firebase·SDK 앱 통합/실기기와 구분한다. 실제 운영 전환은 실행하지 않았다.
