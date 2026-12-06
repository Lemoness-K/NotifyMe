---
layout: review
title: "로그인 유지 빌드·테스트 실행 기록"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/build-and-test/test-results.md"
permalink: "/reviews/261203-persistent-login/build-and-test/20261206-145035095029/03-test-results/"
---

# 로그인 유지 빌드·테스트 실행 기록

## Sources

[구현 계획](../code-generation/code-generation-plan.md),[구성요소 명령](../code-generation/unit-test-instructions.md),[구현 단계 결과](../code-generation/code-summary.md),[실행 절차](build-instructions.md)와 [현재 Target Verification Matrix](build-and-test-summary.md#target-verification-matrix)를 따른다. 이전 결과와 이번 실행을 합산하지 않는다.

## 검증 입력

- 검토된 공개 입력196개: `55d306eea8a436ac3c3bc6361f5acbafad673629c499da50dc4b443de3bb18c9`.
- 독립 source 복사본과 불일치0. 검증 source commit은 `3f3bfcca1b28cccc1fb753552141d6b44f70ec4f`이며 아래 두 CI의 headSha와 일치한다. 공유 checkout의 HEAD/index를 바꾸지 않고 검토된 파일만 반영했다.
- 기존 운영 지문: `e5d28a409aafa58975b1fe758392fa4ca314e5246233910c7b503ef7bd892f2b`,selected `isolated-b-20261201`,API699282/proxy699311. 운영 변경은 하지 않았다.

## 이전 단계의 근거

구현 타깃10파일129/129·typecheck/build exit0,순수 Native26/26,독립 재검토3파일50/50이 있다. 독립 재검토의 JVM 재호출은 UP-TO-DATE였으므로26개 신규 실행으로 세지 않는다. 이전 전체 coverage exit130/수치없음,실제 browser12개11pass/1fail+같은 제한 단독pass,Android offline configure exit1/Kotlin0건을 보존한다. 상세는 구현 요약과 로컬 실행 증거다.

## 이번 단계 실행

### 호스팅 Android 검증

[Android CI 47659541668](https://github.com/Lemoness-K/NotifyMe/actions/runs/47659541668)는 2026-12-06 14:13:20~14:17:15 UTC에 Ubuntu 호스팅 실행기·Node24·JDK21·Android SDK36에서 **success**로 종료됐다. `npm ci`, `npm run build`, `npm exec -- cap sync android`, `npm run test:android:jvm`, `./android/gradlew -p android :app:testDebugUnitTest :app:assembleDebug -PnotifyApiOrigin=https://notify.invalid`가 모두 성공했다. 앱 Kotlin/SDK 컴파일과 앱 JVM 테스트·debug APK 생성의 근거다. 이 APK의 대상은 가상 원본이며 설치·실제 로그인·운영 배포는 수행하지 않았다. 개별 테스트 수는 상세 로그 확인 후 기록한다.

### 호스팅 application 검증

[Application CI 47659541667](https://github.com/Lemoness-K/NotifyMe/actions/runs/47659541667)는 같은 source commit에서 실행 중이다. `npm ci`와 릴리스 분리 도구 테스트가 성공했으며 `npm run verify:u1`의 typecheck/build/전체 coverage/Chromium E2E 결과를 기다린다. 실행 중 결과를 성공으로 간주하지 않는다.

### ARM64 성능·운영 경계

독립 source 복사본과 임시 SQLite·합성 provider·loopback HTTPS에서 기존 성능 검증 도구를 실행 중이다. 실행 전 운영 지문 재측정은 위 기존 값과 동일했다. 실제 Google/Firebase와 실기기 로그인은 이 측정에 포함하지 않는다.

### 요구사항 연결

`aidlc engine sensor-traceability --stage build-and-test` exit0, pass=true, uncovered=[]를 확인했다. [ID별 연결](cross-unit-traceability.md)을 기록했다. 연결 점검과 실제 테스트 통과를 구분한다.

실행 안내·요약·결과·ID 연결의7개 Markdown에서 로컬 링크와 heading anchor55개를 확인해 오류0이었다. 원본 제품/도움말·운영 문서9개에 대한 기존 연결 검사1685개 오류0 근거를 보존하며,이번 변경의 계획 링크도 별도 확인해 오류0이었다. `git diff --check` exit0. 요구사항·정책·ID 변경은 없다.

## 이번 실행 최종 결과

Application CI는 typecheck/build 성공,Vitest43파일370/370 성공,전체 line coverage88.25%(statement82.14%,branch75.71%,function84.44%),Chromium18개 중17pass/1fail로 exit1이었다. 실패는 `tests/e2e/u4/installation-notifications.spec.ts:49`, `getByRole('link', { name: 'Add reminder' }).click()`의30초 제한이다. 이 fixture는 `signedIn`만 반환하며 새 epoch/generation/revision/active 상태와 인증 구독·응답 참조를 제공하지 않는다. 공유 UI의 엄격한 인증 상태 계약을 통과할 수 없는 옛 fixture이며,실제 인증 차단을 완화하는 수정은 하지 않는다. stack은 동일 파일49:58이다. 기존 앱 JVM/assemble 성공을 이 브라우저 실패와 상쇄하지 않는다.

성능 도구는 2026-12-06 14:16:53~14:18:01 UTC exit0이었다. 단독100/100성공 server p95 3ms/client4.28ms,5clients100/100성공 server p95 8ms/client18.28ms였다. 60,003ms 안정 관찰에서 추가요청0·세션생성0·기존 세션 값 변경0,복원 소요7ms였다. 도구 입력 hash는 `.local/persistent-login/performance-evidence.json`에 기록했다. 실제 provider/기기 검증을 대체하지 않는다. 전후196입력 aggregate 동일·불일치0,운영 지문도 동일했다.

## Loop-Back Log

### Loop-back 1 — 2026-12-06T14:20:00Z

- Diagnosis: 기존 u4 Chromium 시험의 가상 Capacitor fixture가 새 인증 상태/구독/요청 응답 계약을 누락해 첫 화면이 인증 차단 상태에 머문다. 전체370개와 로그인 유지 Chromium 시험은 통과했고,기존 Android 화면 E2E1개가 실패했다.
- Root-cause stage: code-generation의 회귀 시험 fixture 갱신 누락. 단계 build 설정/timeout 문제로 분류하지 않는다.
- Planned fix: `tests/e2e/u4/installation-notifications.spec.ts`의 가상 native 상태·listener·snapshot 및 captured 요청 참조를 실제 계약에 맞춘다. 로그인/인가 구현·timeout·coverage를 완화하지 않는다. 동일30초 Chromium 시험으로 재현/Green을 확인하고 전체 E2E를 검증한다. 필요하면 fixture의 잘못된 동작만 최소 보완한다. Code Generation 문서·추적표를 갱신하고 새 독립 검토를 받는다.
- Estimated impact: fixture1파일과 해당 단계 문서,예상 작업20~40분,새 의존성·유료 서비스 비용0,실제 서비스/DB/스키마/제품 정책 영향없음. 위험은 가상 응답이 실제 계약을 잘못 흉내 내는 것이므로 strict 상태 검사와 현재 app 소비자에 대조한다. 실제 기기/운영 검증 미확인은 별도로 유지한다.

## Loop-back 1 이후 재검증

Modify로 이 문서와 위 Loop-Back Log를 보존하고 재개했다. 검토된 수정 커밋은 [`aa90bffbb153459c47bae313514ab200c4d7c7fd`](https://github.com/Lemoness-K/NotifyMe/commit/aa90bffbb153459c47bae313514ab200c4d7c7fd),부모는 위 최초 CI 입력3f3bfcca다. fixture와 구현 단계 문서4개를 명시 목록으로 검토·반영했으며,traceability는 내용이 같아 실제 commit 차이는 fixture1개·문서3개인4파일이다. 공유 HEAD/index 불변을 확인했다.

수정 fixture 최종 SHA-256은 `928db132fb66c8b7d1804bf5c9a2a0398a714b1148dc1726e356ad2c27a4e091`이다. 변경 전 같은30초에서Red 재현,최종1/1Green13.2초·typecheck exit0·관련jsdom UI2/2를 확인했고 독립 검토자는 같은최종파일의Chromium1/1pass710ms를 확인했다. 겹치는 단독시험 결과를 전체성공이나합산수로표시하지않는다. Pi전체1회는10pass/2coretimeout/1interrupted/5미실행,5.1분exit130이었다. 기존75/90초기준을유지했고높은I/O대기는관찰사실일뿐확정원인이아니다.

새 [application CI 47662043616](https://github.com/Lemoness-K/NotifyMe/actions/runs/47662043616)가 exact aa90bff headSha에서 실행 중이다. 앱·서버·Android 및package/검증설정133파일의 실제blob은3f3과동일했다. Android CI47659541668의성공은해당동일입력근거로연결하며새커밋에서Android를다시실행했다고주장하지않는다. 수정후독립/공유196입력불일치0,aggregate `8986863366c038327cf7f8147600042f1a61fd1cb0a86e4cf9b2e7460ed9063d`이다. 새전체CI결과가나오기전성공으로판정하지않는다.

### 현재 자동 검증 최종 결과

2026-12-06 14:38:25~14:42:13 UTC의 [application CI47662043616](https://github.com/Lemoness-K/NotifyMe/actions/runs/47662043616)은 headSha aa90bff와 일치하고 **success**다. 호스팅 job3분46초,`npm ci`·릴리스 분리 도구 시험·typecheck·build·전체coverage·Chromium 전체가 성공했다. Vitest43파일370/370(22.37초),전체statement82.14%/branch75.71%/function84.44%/**line88.25%**,Chromium18/18(1.9분)이다. 실패0,미실행으로 보고된 사례0이며 이전 Pi/최초CI 실패는 위에 보존한다. 전체coverage 분모는 현재vitest설정의src/server·src/web(서버generated제외)이며 선택타깃의coverage로대신하지않았다.

현재 앱/Kotlin/의존성 입력은 앞서 Android CI가 검증한 입력과 동일하다. 해당 CI의 앱 SDK compile/JVM/assemble 성공과 순수 lifecycle26개 증거를 구분한다. CI로그에 개별 Android 테스트수 집계가 없어 임의 수를 추정하지 않았다. Android 검증APK는가상origin이며 실제설치용/운영앱으로배포하지않았다.

### 남은 검증과 원인 분류

최종7개 단계문서의로컬링크/anchor56개오류0,필수구조점검pass=true,요구사항연결uncovered0,`git diff --check` exit0을 확인했다. 마지막 운영지문도 기존e5d28a409aafa58975b1fe758392fa4ca314e5246233910c7b503ef7bd892f2b와 같았다.

- NFR2.2: 실패 주입·native 상태·bridge 소비·실제 Chromium 웹 종료는 검증했지만,실제 Android 보호 저장/프로세스 재시작과 실제 Firebase 서비스에서의 지속 종료 효력은 미확인이다. 실제 계정/기기 작업을 합성시험으로 대체하지 않는다.
- NFR4.2: 합성 세션의기존12시간·새30일·종료상태와서버재시작은 검증했지만 현재고정후보의웹/API전환·복구 리허설과 실제전환은 미수행이다. Deployment Execution이 다음 단계이며 서비스전환은 별도 승인 대상이다.
- 원인 분류: 현재 발견된 소스/fixture 결함은 해소됐다. 남은 두 항목은 기기·실제 인증 서비스·고정후보 검증환경의 부재다. 라이브러리/버전/이미지/알고리즘/플래그의 교체로 실제 기기 증거를 만들 수 있는 수정은 식별되지 않았다. 출처를 합성으로 바꾸거나 요구를 낮추는 수정은 후보로 삼지 않는다. 자동 loop-back은1/3이며 새 코드 수정 loop-back은 열지 않는다.
- 영향: 미확인을 유지한채 다음 단계로 진행하면 후보·복구·사용자 확인 준비는 가능하지만 출시완료/실기기합격으로 판정할 수 없다. 실제 Google/Firebase/기기 확인의 수동시간은 환경 준비후약10~20분이나 계정/기기 접근은 진행자가 대신 보장할수없다. 추가 의존성·유료서비스비용0. 미검증 상태에서 운영 전환하면 로그인/종료 문제를 놓칠 위험이 있으므로 실제전환과출시판정은 별도다.

## 미확인 항목 유지와 진행 선택

사용자900e9ca1의 원문 `1번으로 ㄱㄱ`를 질문f3cc8252의 **Accept failure** 선택으로 기록했다. 실제 Android/Firebase 재실행·지속 종료와 고정 후보 전환·복구는 Unverified로 유지하고 배포 후보·복구 절차 준비로 진행한다. 이 선택은 해당 시험의 통과·실기기 수용·실제 운영 전환 승인이 아니다. 일반 단계 완료 판단은 D-111의 위임 범위에서 진행자가 수행한다.

## Assumptions & Open Questions

None.
