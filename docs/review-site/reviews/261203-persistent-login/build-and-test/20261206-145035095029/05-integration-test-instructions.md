---
layout: review
title: "로그인 유지 통합 검증"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/build-and-test/integration-test-instructions.md"
permalink: "/reviews/261203-persistent-login/build-and-test/20261206-145035095029/05-integration-test-instructions/"
---

# 로그인 유지 통합 검증

## Sources

[구현 계획](../code-generation/code-generation-plan.md), [구성요소 검증 명령](../code-generation/unit-test-instructions.md), [현재 구현 결과](../code-generation/code-summary.md)를 따른다. [빌드 절차](build-instructions.md)의 exact source commit을 검증한다.

## 검사 집합과 중복 해석

기존 application CI의 `npm run verify:u1` 안에서 전체 Vitest coverage와 Playwright를 실행한다. 구성요소 명령의 파일들이 그 전체 집합에 포함되는지 확인하고 각 suite/test 결과로 연결한다. 과거129개 타깃·독립 검토50개와 이번 전체 suite를 합산하지 않는다. 동일 전체 coverage 명령은 이 단계에서 한 번만 실행하고, 실패가 확인된 범위만 원인에 따라 다시 검증한다.

임시 SQLite API는 bearer/cookie 신원 결합·가구 인가·정확한30일·기존 만료·후보/challenge·회수·CSRF·자동 복원의 쓰기0을 확인한다. 인증 coordinator와 웹/native 상태 시험은 single-flight·15초·재시도·새 신원 보존·종료 실패 조합·구독 소유권을 확인한다.

`native-auth-web.test.tsx`는 실제 App/client/device와 합성 Capacitor envelope를 연결하는 **jsdom 통합 시험**이다. 설치 browser SDK 계약은 실제 SDK 코드+합성 HTTP인 **jsdom 계약 시험**이다. 실제 Android Plugin/Firebase 서비스/실기기를 실행한 결과로 표현하지 않는다.

## 실제 브라우저

Playwright의 Chromium으로 기존 전체 E2E와 `tests/e2e/u1/persistent-login.spec.ts`를 실행한다. 실제 HTTPS·HttpOnly cookie·Web Locks·두 탭·headers/body 실패·초기화 경합·60초 안정 관찰을 확인한다. SDK는 fixture fake이므로 실제 Firebase 서비스 수용과 구분한다. 이전12개11pass/1fail 및 같은5초 제한의 단독pass 이력은 남기고, 새 CI 실행은 별도 결과로 기록한다.

## Android

기존 Android CI에서 schedule-core 및 app JVM,assemble을 확인한다. 순수 lifecycle26개만 성공한 것으로 NativeApi/Plugin 전체 컴파일을 대신하지 않는다. 실제 앱 재실행·OS 보호 저장·실제 Firebase는 해당 기기/출시 검증의 별도 근거가 필요하며 미실행이면 Unverified다.

## 합격과 실패

전체 line≥80%, 명령 성공과 각 수용 기준을 별도로 기록한다. Node/jsdom만 실행한 대상은 실제 브라우저 합격으로 바꾸지 않는다. 실패는 이름·기대값·실제값·환경·원인을 보존하고 [결과](test-results.md)에 기록한다. 보호 자료 노출·계정 혼합·비밀 노출은1건도 허용하지 않는다.

## Assumptions & Open Questions

None.
