---
layout: review
title: "로그인 유지 빌드·테스트 현황"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/build-and-test/build-and-test-summary.md"
permalink: "/reviews/261203-persistent-login/build-and-test/20261206-144911754534/02-build-and-test-summary/"
---

# 로그인 유지 빌드·테스트 현황

## Sources

[구현 계획과 Testing Contract](../code-generation/code-generation-plan.md), [구성요소 명령](../code-generation/unit-test-instructions.md), [검토된 구현 요약](../code-generation/code-summary.md),[NFR 요구](../nfr-requirements/security-requirements.md)와 [성능](../nfr-requirements/performance-requirements.md)·[신뢰성](../nfr-requirements/reliability-requirements.md)·[용량](../nfr-requirements/scalability-requirements.md)·[관측](../nfr-requirements/observability-requirements.md),NFR Design의 security/performance/reliability/scalability/observability/logical-components를 모두 대조했다. 상세 결과는 [test-results.md](test-results.md)에 둔다.

## 현재 상태

현재 검증 commit은 `aa90bffbb153459c47bae313514ab200c4d7c7fd`다. fixture 보완과 독립 검토 후 exact commit의 application CI47662043616에서 typecheck/build·43파일370/370·전체line88.25%·실제 Chromium18/18이 통과했다. Android SDK/app JVM/assemble도 동일 앱 입력의 CI47659541668에서 성공했다. 이전 실패·중단 이력은 실행 기록에 보존했다.

**자동 검증은 통과했으나 미확인 목표가 남는다.** 실제 Android/Firebase의 지속 종료·재실행과 고정 후보 전환·복구 검증이 남아 NFR2.2/NFR4.2는 Unverified다. 사용자900e9ca1은 Accept failure를 선택해 이 상태를 보존하고 다음 단계의 후보·복구 절차 준비로 진행하도록 했다. 이를 시험 합격이나 배포 완료·운영 전환 승인으로 바꾸지 않는다.

Standard에 auth/성능의 명시 NFR을 적용해 [build](build-instructions.md)·[integration](integration-test-instructions.md)·[performance](performance-test-instructions.md)·[security](security-test-instructions.md) 검증 안내를 준비했다. 새 도구/의존성/서비스는 추가하지 않았다.

## Target Verification Matrix

각 요구 ID는 이 intent의 기존 상세 ID다. 수치 없는 설명은 원본을 대체하는 새 요구가 아니다. 이 표가 현재 판정의 기준이며 다른 파일은 증거만 연결한다.

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| NFR1.1 | nfr-requirements/security-requirements.md | bearer/cookie·신원·가구/역할 조합의 부정 접근0 | 합성 API 신원·인가 시험 포함 전체370개 통과 | [실행 결과](test-results.md) | build-and-test | Met |
| NFR1.2 | 같은 원본 | 새 수명2,592,000,000ms,만료 경계·기존 값 보존,자동 발급/갱신0 | 전체370개에 정확한30일·기존 만료·자동 쓰기0 경계 포함 | [실행 결과](test-results.md) | build-and-test | Met |
| NFR2.1 | 같은 원본 | SDK/native 저장·cookie/CSRF·bridge 비노출 보존 | SDK/jsdom·HTTP 경계 통과,Android SDK compile/app JVM 성공; 실제 기기 자격 검사는 미수행 | [실행 결과](test-results.md) | build-and-test | Met |
| NFR2.2 | 같은 원본·D-111 | 저장 실패 fail-closed,지속 종료 확인 후 재시작 노출0,전부 실패는 미완료 | 실패 주입·종료 상태 시험 통과; 실제 기기 강제종료/재실행 확인 미수행 | [실행 결과](test-results.md) | build-and-test / 기기 검증 | Unverified |
| NFR2.3 | 같은 원본 | 이전 신원·미확인 변경의 추가 발급/새 자료 변경0,실제 cookie 두 탭 순서 | 실제 Chromium 로그인 유지12개 및 기존 흐름 통과; 합성 SDK와 실제 cookie/Web Locks | [실행 결과](test-results.md) | build-and-test | Met |
| NFR3.1 | nfr-requirements/reliability-requirements.md·Testing Contract | TDD·TS/API/UI·Kotlin·전체 line≥80%,fresh 설치와 복사 구분 | 현재CI43파일370/370·전체line88.25%·Chromium18/18;동일Android입력의SDK/JVM/assemble성공 | [실행 결과](test-results.md) | build-and-test | Met |
| NFR3.2 | nfr-requirements/performance-requirements.md | ARM64 synthetic100건×client1/5,server p95≤500ms,오류/외부 경계 명시 | 각100/100성공,server p95 3ms/8ms; client p95 4.28ms/18.28ms | [실행 결과](test-results.md) | build-and-test | Met |
| NFR3.3 | 같은 원본 | 복원15초 전체 예산·resume,늦은 반영0,실제 OS 지연 구분 | 15초 deadline·늦은 응답 상태 시험 통과; 실제 OS 지연 미수행 | [실행 결과](test-results.md) | build-and-test | Met |
| NFR3.4 | nfr-requirements/reliability-requirements.md | 401/503 분리·명시 재시도1회·자동 무한 재시도0 | 401/503·재시도 경계 포함 전체370개 통과 | [실행 결과](test-results.md) | build-and-test | Met |
| NFR4.1 | 같은 원본 | synthetic/임시 DB·독립 build·고정 운영 지문 불변 | 196입력 일치,독립 CI/임시 DB;운영 지문 전후 불변 | [실행 결과](test-results.md) | build-and-test | Met |
| NFR4.2 | 같은 원본 | old/new 만료·종료 상태의 합성 재시작/복구,실제 전환은 별도 승인 | 합성 old/new 회귀 통과; 실제 고정 릴리스 전환/복구 미수행 | [실행 결과](test-results.md) | build-and-test / deployment-execution | Unverified |
| NFR5.1 | nfr-requirements/observability-requirements.md | 수용 기준·보안/운영/도움말/백로그 정합,기기/배포 상태 분리 | 수용 기준·도움말·운영·백로그·추적표에 실제 상태 분리;제품문서1686개 링크 오류0·이번 단계 링크 검사 오류0 | [실행 결과](test-results.md) | build-and-test | Met |
| NFR5.2 | nfr-requirements/scalability-requirements.md | 안정60초 새 auth polling·복원 session 쓰기0,표본1/2탭·5clients 범위 명시 | 60,003ms 관찰 추가요청0·세션0·만료변경0;Chromium 로그인 유지 시험 통과 | [실행 결과](test-results.md) | build-and-test | Met |
| NFR5.3 | nfr-requirements/observability-requirements.md | 결과/소요·분모·안전 오류 분류,자격/개인정보 로그 노출0 | CI/성능 결과에 분모·시간·오류분류 기록;검토 로그에 원문 자격 없음 | [실행 결과](test-results.md) | build-and-test | Met |
| Testing Contract: CI-before-merge | code-generation-plan.md#testing-contract | CI Pipeline 실행 시의 조건부 의무 | 이 계획은 CI Pipeline을 실행하지 않음. 기존 CI 검증은 별도 수행 | aidlc-state의 ci-pipeline=SKIP | ci-pipeline | N/A |

## 검증 범위와 준비 상태

Node/jsdom·실제 Chromium·순수 JVM·Android 앱 JVM/assemble·실기기/Firebase 서비스는 서로 다른 증거다. 배포/실기기 대상의 미확인은 성공으로 바꾸지 않는다. 불충족/미확인이 남으면 결과 행을 최종화하고 원인·영향을 평가해 해당 실패 절차를 따른다. threshold·timeout·대상 파일을 줄여 성공시키지 않는다.

## 남은 확인과 다음 판단

현재 자동 시험의 새 실패는 없다. 남은 항목은 실제 기기/인증 서비스 및 고정 후보 검증 환경의 부재이며,이를 해소하는 소스·라이브러리·이미지·플래그 교체 수정은 식별되지 않았다. [실행 결과의 원인 분류와 영향](test-results.md#남은-검증과-원인-분류)에 근거를 기록했다. 사용자는 미확인을 유지해 다음 단계 준비로 진행하는 선택을 했다. 이 문서를 모든 목표의 합격으로 간주하지 않으며 이전 Loop-back1 로그를 보존했다.

## Assumptions & Open Questions

None.
