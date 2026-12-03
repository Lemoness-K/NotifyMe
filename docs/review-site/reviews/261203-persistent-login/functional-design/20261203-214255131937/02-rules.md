---
layout: review
title: "로그인 유지 규칙"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/functional-design/rules.md"
permalink: "/reviews/261203-persistent-login/functional-design/20261203-214255131937/02-rules/"
---

# 로그인 유지 규칙

출처: [승인 요구사항](../../inception/requirements-analysis/requirements.md). YAML이 규칙 원본이며 요약 표와 functional-spec의 순서는 파생/사용 관점이다.

```yaml
rules:
  - id: BR1.1
    statement: 정상 새 일반 세션 수명은 정확히30일이다
    category: calculation
    applies_to: GeneralSession
    trigger: 명시적 로그인 증명 검증 성공 또는 최초 관리자 확정 뒤 일반 세션 생성
    logic: IF 새 일반 세션을 발급하면 THEN 서버 발급 시각에30배24시간을 더해 expiresAt을 저장하고 같은 만료를 전송한다
    violation: 발급을 성공으로 반환하지 않는다
    source: [FR1.1]
  - id: BR1.2
    statement: 만료는 절대 경계이며 복원으로 연장하지 않는다
    category: authorization
    applies_to: GeneralSession
    trigger: 보호 요청 또는 복원
    logic: IF 현재 서버 시각이 expiresAt 이상이거나 endedAt이 있으면 THEN 거부하며 자동 복원은 새 세션을 발급하지 않는다
    violation: 보호 자료를 반환하지 않고 재로그인이 필요하다
    source: [FR1.2]
  - id: BR1.3
    statement: 이전 세션의 저장 만료와 종료는 유지한다
    category: policy
    applies_to: GeneralSession
    trigger: 개선 버전 시작 또는 기존 세션 복원
    logic: IF 기존 세션이면 THEN 저장된 expiresAt과 endedAt을 그대로 검증한다
    violation: 종료된 자격을 업그레이드하거나 재활성화하지 않는다
    source: [FR1.3]
  - id: BR2.1
    statement: 웹 복원은 현재 신원과 서버 검증 뒤에만 활성화한다
    category: authorization
    applies_to: ClientAuthState
    trigger: 웹 시작 또는 같은 출처에서 신원 변경 감지
    logic: IF 종료 barrier가 없고 제공자 준비 뒤 사용자 신원이 있으면 THEN 현재 시도로 서버 프로필을 검증하고 여전히 같은 시도일 때만 활성화한다
    violation: cookie 또는 SDK 존재만으로 업무를 표시하지 않는다
    source: [FR2.1]
  - id: BR2.2
    statement: Android 복원도 서버 검증을 통과한다
    category: authorization
    applies_to: ClientAuthState
    trigger: Android 앱 재실행
    logic: IF native 자격 상태가 존재하고 종료가 차단하지 않으면 THEN native가 자격을 소유한 채 서버 프로필을 검증한다
    violation: native signedIn 신호를 서버 권한으로 사용하지 않는다
    source: [FR2.2]
  - id: BR2.3
    statement: 없는 저장과 저장 장애를 정상 장기 복원으로 표시하지 않는다
    category: validation
    applies_to: ClientAuthState
    trigger: 제공자 또는 내부 종료 상태 읽기 실패나 저장 제한 확인
    logic: IF 저장이 없으면 THEN 수동 로그인으로 가며 IF 상태가 불명확하거나 종료 상태를 읽지 못하면 THEN 자동 복원을 차단한다
    violation: 저장 제한을 안내하고 인증 검증을 우회하지 않는다
    source: [FR2.3]
  - id: BR3.1
    statement: 명시적 로그아웃과 계정 변경은 이전 시도보다 우선한다
    category: policy
    applies_to: ClientAuthState
    trigger: 사용자 로그아웃 또는 같은 출처의 종료와 신원 변경 확인
    logic: IF 종료가 시작되면 THEN generation을 무효화하고 업무 노출과 대기 쓰기를 닫으며 자동 복원 차단과 기기별 정리를 수행한다
    violation: 이전 계정의 늦은 응답을 폐기한다
    source: [FR3.1]
  - id: BR3.2
    statement: 로컬 종료와 서버 종료 수락을 구분한다
    category: policy
    applies_to: ClientAuthState
    trigger: 현재 세션 종료 요청의 결과
    logic: IF 서버가 종료를 수락하면 THEN CONFIRMED이며 ELSE UNCONFIRMED로 안내하고 로컬 복귀 차단을 유지한다
    violation: 통신 장애나 전체 저장 장애를 서버 종료 완료로 표시하지 않는다
    source: [FR3.2]
  - id: BR3.3
    statement: 회수와 가구 소속 소실은 기존 자료보다 우선한다
    category: authorization
    applies_to: VerifiedPrincipal
    trigger: 보호 API 거부 또는 갱신 프로필에서 가구 소속 소실 확인
    logic: IF 사용자와 세션이 무효면 THEN 재로그인으로 가며 IF 가구 소속만 없으면 THEN 해당 가구 자료를 정리하고 기존 소속 없음 상태로 간다
    violation: stale 가구와 설치 자료로 접근하지 않는다
    source: [FR3.3]
  - id: BR4.1
    statement: 일시 실패는 자격 무효와 구분한다
    category: validation
    applies_to: ClientAuthState
    trigger: 복원 또는 검증 실패
    logic: IF 서버나 제공자가 자격 무효를 확정하면 THEN 재로그인이 필요하며 ELSE 일시 실패는 자격을 보존하고 사용자 재시도를 제공한다
    violation: 보호 접근을 우회하거나 무한 자동 재시도를 하지 않는다
    source: [FR4.1]
  - id: BR4.2
    statement: 현재 시도와 신원에 속한 응답만 반영한다
    category: constraint
    applies_to: ClientAuthState
    trigger: 모든 인증과 프로필 비동기 응답
    logic: IF 캡처한 generation과 신원 참조가 현재와 같을 때만 THEN 결과를 적용하며 ELSE 성공과 오류를 폐기한다. cookie를 바꾸는 인증 작업은 같은 출처에서 직렬화하고 이전 작업의 부작용이 불명확하면 새 발급을 막는다
    violation: 이전 계정 자료와 대기 쓰기를 다음 계정에 넘기지 않는다
    source: [FR4.2]
  - id: BR5.1
    statement: 일반 복원은 초대 수락과 최초 설정을 실행하지 않는다
    category: authorization
    applies_to: existing_onboarding
    trigger: 초대 경로 진입 또는 최초 설정 필요 응답
    logic: IF 초대나 최초 설정 흐름이면 THEN 기존 계정 확인과 명시적 행동을 요구하고 일반 자동 활성화와 분리한다
    violation: GET이나 저장된 SDK 사용자만으로 가구 권한을 만들지 않는다
    source: [FR5.1]
  - id: BR5.2
    statement: 후보와 challenge의 수명은 일반 세션과 별도다
    category: constraint
    applies_to: existing_onboarding
    trigger: 로그인 증명과 후보 확인과 일반 세션 전환
    logic: IF challenge나 후보이면 THEN 기존5분과10분 및 재인증을 유지하며 일반 세션으로 확정된 뒤에만 BR1.1을 쓴다
    violation: 명시적 확정과 주기 권위를 생략하지 않는다
    source: [FR5.2]
```

| 규칙 | 요약 |
|---|---|
| BR1.1~BR1.3 | 정확한30일 발급·절대 만료·이전 자격 호환 |
| BR2.1~BR2.3 | 서버 검증 뒤 복원·native 소유·저장 제한 |
| BR3.1~BR3.3 | 종료 우선·서버 미확인 안내·권한 회수 정리 |
| BR4.1~BR4.2 | 무효와 일시 오류 구분·늦은 응답 차단 |
| BR5.1~BR5.2 | 초대·최초 설정의 명시적 확인과 짧은 수명 |

규칙 우선순위는 종료/신원 변경→응답 세대 검증→서버 신원/소속/만료 검증→화면 활성화다. 일시 실패 처리로 권한 검사를 대신하지 않는다. 동시 관측에서 우선순위가 높은 이벤트가 이전 결과를 무효화한다.
