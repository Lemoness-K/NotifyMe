---
layout: review
title: "로그인 유지의 논리 데이터 모델"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/functional-design/entities.md"
permalink: "/reviews/261203-persistent-login/functional-design/20261203-214255131937/01-entities/"
---

# 로그인 유지의 논리 데이터 모델

출처: [승인 요구사항](../../inception/requirements-analysis/requirements.md). 아래 YAML이 이 단계의 데이터 모델 원본이다. 기존 모델의 인증 관련 속성과 새 클라이언트 제어 상태만 다루며 물리 schema·새 저장 테이블을 지시하지 않는다.

```yaml
entities:
  - name: GeneralSession
    description: 서버가 소유하는 기존 일반 로그인 세션
    owner: server_authentication
    attributes:
      - {name: digest, type: opaque_digest, required: true, unique: true}
      - {name: userId, type: opaque_id, required: true, references: existing_User}
      - {name: issuer, type: string, required: true}
      - {name: subject, type: opaque_id, required: true}
      - {name: authTime, type: instant_seconds, required: true}
      - {name: expiresAt, type: utc_instant, required: true}
      - {name: endedAt, type: utc_instant, required: false}
    constraints:
      - 새 모델을 만들지 않고 기존 모델을 사용한다
      - 정상 새 발급의 expiresAt은 서버 발급 시각에서 정확히30일 후다
      - 기존 저장 만료는 재계산하지 않는다
      - 원문 secret은 digest 대신 DB 식별자로 보관하지 않는다
  - name: VerifiedPrincipal
    description: 제공자와 일반 세션을 서버가 확인한 현재 요청의 신원
    owner: server_authorization
    attributes:
      - {name: userId, type: opaque_id, required: true, references: existing_User}
      - {name: sessionDigest, type: opaque_digest, required: true, references: GeneralSession}
      - {name: householdId, type: opaque_id, required: false, references: existing_Household}
      - {name: role, type: enum, required: false, allowed_values: [ADMIN, MEMBER]}
    constraints:
      - householdId와 role은 현재 활성 소속에서만 제공한다
      - SDK 사용자나 클라이언트 내부 ID만으로 만들지 않는다
  - name: ClientAuthState
    description: 설치 또는 탭의 현재 인증 시도와 화면 노출 제어
    owner: client_authentication_coordinator
    attributes:
      - {name: phase, type: enum, required: true, default: STARTING, allowed_values: [STARTING, SIGNED_OUT, RESTORING, SIGNING_IN, ACTIVE, RETRYABLE, REAUTH_REQUIRED, SIGNING_OUT, LOCAL_SIGNED_OUT, STORAGE_BLOCKED, SETUP_PENDING]}
      - {name: generation, type: integer, required: true, min: 0}
      - {name: attemptKind, type: enum, required: false, allowed_values: [RESTORE, MANUAL_LOGIN]}
      - {name: mutationState, type: enum, required: true, default: IDLE, allowed_values: [IDLE, IN_FLIGHT, UNCERTAIN]}
      - {name: identityReference, type: opaque_reference, required: false}
      - {name: principal, type: reference, required: false, references: VerifiedPrincipal}
      - {name: persistenceCapability, type: enum, required: true, default: UNKNOWN, allowed_values: [UNKNOWN, AVAILABLE, LIMITED, FAILED]}
      - {name: serverLogout, type: enum, required: true, default: NOT_REQUESTED, allowed_values: [NOT_REQUESTED, CONFIRMED, UNCONFIRMED]}
    constraints:
      - principal 노출은 현재 generation에서 서버 검증을 마친 ACTIVE에 한한다
      - identityReference는 비교용이며 인증 원문이나 권한 근거가 아니다
      - 같은 시도의 중복 시작은 하나로 합치며 종료와 계정 변경은 generation을 무효화한다
  - name: LogoutBarrier
    description: 명시적 로그아웃 뒤 같은 기기에서 자동 복귀하지 못하게 하는 비밀 없는 종료 의사
    owner: client_credential_adapter
    attributes:
      - {name: blocked, type: boolean, required: true, default: false}
      - {name: changeReference, type: opaque_reference, required: true}
    constraints:
      - 서버 세션 secret과 제공자 token을 포함하지 않는다
      - 일반 복원이나 늦은 성공은 barrier를 해제할 수 없다
      - 현재 사용자의 새 명시적 로그인 성공 후에만 해제한다
      - 저장 실패와 종료 보장의 대안은 functional-spec의 종료 흐름을 따른다
relationships:
  - {from: GeneralSession, to: VerifiedPrincipal, cardinality: one_to_many, direction: validates}
  - {from: VerifiedPrincipal, to: ClientAuthState, cardinality: optional_one_to_many, direction: activates}
  - {from: LogoutBarrier, to: ClientAuthState, cardinality: optional_one_to_many, direction: blocks_restore}
issuance_context:
  issuedAt: 서버가 발급 때 캡처하는 UTC 시각이며 새 영속 컬럼을 요구하지 않음
  duration: 30일은30배24시간이며 달력 월이나 표시 시간대와 무관
external_existing_models:
  - User와 Membership의 활성 상태 및 가구 인가
  - 5분 LoginChallenge와 검증된 로그인 proof
  - 10분 SetupCandidate와 명시적 확정 권위
  - 지정 이메일과24시간 유효기간을 가진 Invitation
```

GeneralSession과 소속 데이터의 권위는 서버에 둔다. 클라이언트는 검증된 결과를 현재 시도에만 연결한다. LogoutBarrier는 새 제품 설정이 아닌 종료 처리의 내부 상태다. 기존 프로필·업무·개인 설정을 복제하는 새 저장소는 만들지 않는다. 보호 저장 기술과 변경 수명주기는 NFR Design에서 결정한다.
