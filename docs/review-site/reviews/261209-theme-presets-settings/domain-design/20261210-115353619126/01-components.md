---
layout: review
title: "계정별 테마의 도메인 경계"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/domain-design/components.md"
permalink: "/reviews/261209-theme-presets-settings/domain-design/20261210-115353619126/01-components/"
---

# 계정별 테마의 도메인 경계

## 범위와 읽는 법

[요구사항](../requirements-analysis/requirements.md), [사용자 이야기](../user-stories/stories.md), [기존 아키텍처](../../../../codekb/toyproj_notify_me/architecture.md), [기존 컴포넌트](../../../../codekb/toyproj_notify_me/component-inventory.md), [개발 실천](../practices-discovery/team-practices.md)을 바탕으로 한다. D-123(네 프리셋)·D-125(USER 저장)·F-SET-008과 PR-AC-076~080의 **설계안**이다. 배포 단위·물리 스키마·API 필드·저장 enum·구체 메서드는 후속 단계에서 정한다. 아래 컴포넌트는 코드의 논리 책임이며 새 서비스가 아니다.

이름은 기존 목록의 Authentication, Household and Settings, Shared Web UI를 기계용 PascalCase 이름으로 대응시켰다. ThemeDefinitions만 이번 변경의 작은 순수 정의 경계로 추가한다. 엔티티는 이 작업에 필요한 식별자·속성 이름·소유·참조만 보이며 전체 제품 모델을 다시 정의하지 않는다. 임시 UI 상태는 DB 엔티티가 아니다.

## 기계용 컴포넌트 카탈로그

```yaml
components:
  - name: Authentication
    summary: 기존 본인 인증과 활성 세션의 신원 수명
    behaviour: >
      기존 Firebase 신원과 서버 세션 및 접근 회수 규칙을 유지한다.
      테마는 인증 자격이나 가구 역할을 만들지 않으며 인증 저장 journal에 저장하지 않는다.
    responsibilities:
      - 인증된 계정과 현재 세션 식별의 제공 및 무효화
      - 기존 로그인 유지와 로그아웃 및 계정 전환 경계의 보존
    depends_on: []
    dependents:
      - component: HouseholdAndSettings
        interaction: 설정 요청에서 인증된 본인 신원을 확인
      - component: SharedWebUi
        interaction: 활성 계정과 세션 수명을 확인
    external_dependencies:
      - name: Firebase Authentication
        kind: third-party-api
        purpose: 기존 Google 신원 증명
      - name: SQLite
        kind: database
        purpose: 기존 계정과 서버 세션의 영속 자료
    entities:
      - name: AuthenticatedAccount
        identifier: userId
        attributes: [userId, sessionIdentity, accessState]
  - name: ThemeDefinitions
    summary: 프리셋 식별과 기본 표시 및 의미별 표현 정의
    behaviour: >
      프리셋의 공통 식별 정의와 읽기 기본 해석을 제공한다.
      누락 또는 미지원 읽기 값은 기존 기본으로 표시하지만 원본을 쓰거나 지우지 않는다.
      서버 쓰기 검증은 허용 여부를 판단하며 잘못된 쓰기를 기본값으로 정규화하지 않는다.
      서버가 사용하는 순수 식별 정의와 UI 전용 표현 자산의 참조 방향을 분리한다.
    responsibilities:
      - 허용 프리셋 식별의 공통 정의와 읽기 표시 해석
      - 프리셋별 의미 있는 색상 역할과 표시 이름 자원 연결
      - UI와 서버 검증 및 카탈로그의 식별 정의 일치
    depends_on: []
    dependents:
      - component: HouseholdAndSettings
        interaction: 순수 식별 정의를 저장 검증과 설정 카탈로그에 사용
      - component: SharedWebUi
        interaction: 읽기 해석과 프리셋 표시 및 의미별 표현을 사용
    external_dependencies: []
    entities:
      - name: ThemePreset
        identifier: presetId
        attributes: [presetId, labelResourceKey, roleBindings]
  - name: HouseholdAndSettings
    summary: 기존 본인 개인 설정의 조회와 원자적 저장
    behaviour: >
      인증된 사용자 소유의 개인 설정에 테마 선호를 연결한다.
      기존 revision과 멱등 처리 및 짧은 transaction을 유지하고 다른 개인 설정을 보존한다.
      가구 설정과 Reminder 및 설치 설정으로 테마 값을 복제하지 않는다.
    responsibilities:
      - 본인 UserSettings 논리 모델과 설정 카탈로그의 소유
      - 테마 입력 거부와 기존 값 보존 및 동시 수정 감지
      - 기존 locale와 표시 시간대 및 사용자 설정 revision의 일관된 읽기와 부분 수정
    depends_on:
      - component: Authentication
        interaction: 기존 요청 진입부에서 본인 신원을 확인
        style: sync
      - component: ThemeDefinitions
        interaction: 순수 프리셋 식별 정의로 validator와 카탈로그를 일치
        style: sync
    dependents:
      - component: SharedWebUi
        interaction: 본인 설정의 조회와 명시적 저장 결과를 제공
    external_dependencies:
      - name: SQLite
        kind: database
        purpose: 기존 사용자 프로필과 개인 설정 및 멱등 결과의 영속 자료
    entities:
      - name: UserSettings
        identifier: userId
        attributes: [userId, schemaVersion, revision, locale, timeZone, themeSelection]
        references:
          - entity: AuthenticatedAccount
            owned_by: Authentication
            relationship: 설정 소유 사용자의 신원을 참조
          - entity: ThemePreset
            owned_by: ThemeDefinitions
            relationship: 저장 선호를 현재 지원하는 프리셋 정의와 대응
  - name: SharedWebUi
    summary: 공유 UI의 확인된 선호와 설정 폼 임시 선택의 분리
    behaviour: >
      본인 로그인 또는 설정 재조회에서 확인한 값만 계정과 세션에 귀속시켜 적용한다.
      임시 선택은 현재 폼의 미리보기에서만 사용하고 유효한 저장 성공 뒤 전역 확인값을 갱신한다.
      이전 계정 또는 이전 폼의 응답이 현재 폼의 임시 선택을 덮지 않도록 수명별 권한을 분리한다.
      상태 배지와 실행 및 위험 버튼의 의미와 기존 업무 조작을 보존한다.
    responsibilities:
      - 계정과 세션에 귀속된 확인 선호 및 전역 테마 적용
      - 폼 인스턴스별 임시 선택과 저장 가능 여부 및 실패 안내
      - 저장 요청의 원래 폼과 신원을 추적하고 늦은 응답 적용을 제한
      - 목록과 상세 및 설정 등 공유 화면의 의미별 표현
    depends_on:
      - component: Authentication
        interaction: 현재 계정과 세션 수명을 확인하고 이전 적용 권한을 폐기
        style: sync
      - component: HouseholdAndSettings
        interaction: 로그인과 설정 재조회 및 명시적 저장
        style: async
      - component: ThemeDefinitions
        interaction: 허용된 선택과 읽기 기본 표시 및 의미별 표현을 사용
        style: sync
    dependents: []
    external_dependencies:
      - name: React and browser DOM
        kind: other
        purpose: 기존 공유 화면의 렌더링과 접근 가능한 조작
    entities:
      - name: ConfirmedPreferences
        identifier: ownerSessionIdentity
        attributes: [ownerSessionIdentity, userId, revision, confirmedValues, readIdentity]
        references:
          - entity: AuthenticatedAccount
            owned_by: Authentication
            relationship: 화면 적용 권한의 현재 신원을 참조
          - entity: UserSettings
            owned_by: HouseholdAndSettings
            relationship: 서버에서 확인된 본인 설정의 화면용 사본
      - name: PreferenceDraft
        identifier: formInstance
        attributes: [formInstance, ownerSessionIdentity, baseRevision, selectedPreset, editIdentity, status]
        references:
          - entity: ThemePreset
            owned_by: ThemeDefinitions
            relationship: 현재 폼의 지역 미리보기 선택을 참조
      - name: PendingPreferenceRequest
        identifier: requestIdentity
        attributes: [requestIdentity, originFormInstance, ownerSessionIdentity, submittedSelection, expectedRevision, outcome]
        references:
          - entity: UserSettings
            owned_by: HouseholdAndSettings
            relationship: 저장 결과를 확인해야 하는 본인 설정을 참조
```

## 컴포넌트 관계도

```mermaid
flowchart TD
  SharedWebUi["공유 웹 UI"]
  HouseholdAndSettings["가구·개인 설정"]
  Authentication["기존 인증"]
  ThemeDefinitions["순수 테마 정의"]
  SharedWebUi -->|"신원·세션 확인"| Authentication
  SharedWebUi -->|"본인 설정 조회·저장"| HouseholdAndSettings
  SharedWebUi -->|"표시 해석·표현"| ThemeDefinitions
  HouseholdAndSettings -->|"요청 신원 확인"| Authentication
  HouseholdAndSettings -->|"순수 식별 정의"| ThemeDefinitions
```

텍스트 대체: 공유 UI는 기존 인증에서 현재 신원을 확인하고 개인 설정 경계에 조회·저장을 요청하며 순수 테마 정의로 표시한다. 설정 경계는 기존 인증과 순수 프리셋 식별 정의를 사용한다. 인증과 테마 정의에서 UI나 설정으로 거꾸로 호출하지 않는다. 다섯 방향 간선에 순환은 없다. Mermaid의 노드 선언·따옴표·간선·fence를 작성 전에 대조했다. 실제 렌더러 실행 검증은 수행하지 않았다.

## 컴포넌트 요약

| 컴포넌트 | 목적 | 호출 대상 | 호출자 | 소유 엔티티 |
|---|---|---|---|---|
| Authentication | 기존 본인·세션 수명 | 없음 | HouseholdAndSettings, SharedWebUi | AuthenticatedAccount |
| ThemeDefinitions | 공통 식별·표시 정의 | 없음 | HouseholdAndSettings, SharedWebUi | ThemePreset |
| HouseholdAndSettings | 본인 설정 읽기·원자적 저장 | Authentication, ThemeDefinitions | SharedWebUi | UserSettings |
| SharedWebUi | 확인값·폼·표현 조정 | Authentication, HouseholdAndSettings, ThemeDefinitions | 없음 | ConfirmedPreferences, PreferenceDraft, PendingPreferenceRequest |

## 엔티티 소유와 모양

| 엔티티 | 소유 컴포넌트 | 식별자 | 속성 | 다른 컴포넌트 참조 |
|---|---|---|---|---|
| AuthenticatedAccount | Authentication | userId | userId, sessionIdentity, accessState | 없음 |
| ThemePreset | ThemeDefinitions | presetId | presetId, labelResourceKey, roleBindings | 없음 |
| UserSettings | HouseholdAndSettings | userId | userId, schemaVersion, revision, locale, timeZone, themeSelection | AuthenticatedAccount, ThemePreset |
| ConfirmedPreferences | SharedWebUi | ownerSessionIdentity | ownerSessionIdentity, userId, revision, confirmedValues, readIdentity | AuthenticatedAccount, UserSettings |
| PreferenceDraft | SharedWebUi | formInstance | formInstance, ownerSessionIdentity, baseRevision, selectedPreset, editIdentity, status | ThemePreset |
| PendingPreferenceRequest | SharedWebUi | requestIdentity | requestIdentity, originFormInstance, ownerSessionIdentity, submittedSelection, expectedRevision, outcome | UserSettings |

이 이름은 내부 논리 모양이며 새 DB 테이블이나 공개 DTO의 선언이 아니다.

## 외부 의존

| 컴포넌트 | 의존 | 종류 | 목적 |
|---|---|---|---|
| Authentication | Firebase Authentication | third-party-api | 기존 Google 본인 증명 |
| Authentication | SQLite | database | 기존 계정과 세션 |
| HouseholdAndSettings | SQLite | database | 기존 설정과 멱등 결과 |
| SharedWebUi | React and browser DOM | other | 기존 공유 UI 렌더링과 조작 |
| ThemeDefinitions | 없음 | 해당 없음 | 순수 정의만 사용 |

## 분리 근거와 대안

| 경계 | 분리하는 이유 |
|---|---|
| Authentication | 인증 자격과 세션 만료는 표시 설정과 수명이 다르다. 기존 소유권을 유지한다. |
| ThemeDefinitions | 고정 프리셋의 식별·표시 정의는 개인 설정의 영속화나 React 수명과 독립적으로 검증할 수 있다. |
| HouseholdAndSettings | 본인 설정의 원본·revision·transaction을 기존 소유자에 모은다. |
| SharedWebUi | 확인값·폼 임시 선택·진행 중 요청은 각각의 화면 수명에 속하며 DB 원본으로 만들지 않는다. |

대안 A는 UI와 서버가 허용 식별자를 각각 정의하고 화면마다 색상을 직접 지정하는 방법이다. 변경량은 적지만 카탈로그·validator·선택 UI의 불일치가 남는다. 대안 B는 기존 설정 소유권을 유지하고 순수 공통 식별 정의와 UI 표현 자산을 같은 책임 안에서 참조 방향으로 분리하는 방법이다. 작은 공통 코드가 필요하지만 정의의 일치를 검증할 수 있다. 대안 C의 독립 테마 서비스는 운영·통신 의존성이 늘어 채택하지 않는다.

추천안은 B다. 현재 단계의 승인 대기 설계안이며 새로운 제품 정책의 확정이 아니다. 자세한 판단은 [결정 색인](decisions.md)에서 단일 원본으로 연결한다. 채택하지 않은 대안은 A의 중복 정의와 C의 독립 서비스다. 기존 배포 구조를 이 단계에서 다시 결정하지 않는다.

## 기존 코드와 대응

| 논리 경계 | 현재 위치와 변경 대상 후보 |
|---|---|
| Authentication | `src/server/auth.ts`와 기존 웹/native 인증 조정. 새 인증 저장이나 로그인 규칙은 추가하지 않는다. |
| HouseholdAndSettings | `src/server/settings.ts`의 catalog/prepareUserSettings와 `households.ts`의 getUserSettings/updateUserSettings. Prisma의 `UserSettings.locale`과 `User.timeZone/settingsRevision` 읽기·쓰기를 함께 다룬다. |
| SharedWebUi | `src/web/App.tsx`의 preferences·session 확인, `Settings.tsx`의 PersonalPreferences, 공유 `styles.css`·locale resource·업무 화면. |
| ThemeDefinitions | 현행에 없는 작은 순수 정의를 추가한다. 물리 파일과 진입점은 계약·기능 설계에서 정한다. |

현행 논리 UserSettings는 여러 물리 행을 함께 다룬다. revision의 실제 위치는 `User.settingsRevision`이며 `UserSettings` 테이블에 revision 열이 있는 것이 아니다. 카탈로그 속성은 새 열을 추가하는 결정이 아니다. 표시 시간대도 기존 `User.timeZone`을 유지한다.

공통 정의의 서버 진입점은 식별·허용 판정·기본 식별 등 순수 데이터에 한정한다. UI 진입점만 역할별 색상·표시 이름 대응을 사용해 CSS/DOM/React에 연결한다. 서버 validator가 UI 렌더링이나 CSS import를 읽는 의존성을 만들지 않는다. 정확한 자료형·값·모듈 경계는 후속 계약에서 정한다.

## 사용자 이야기 실현과 후속

| 이야기 | 주요 실현 책임 | 후속 검증 |
|---|---|---|
| US1.1 / US-007 — 선택·저장·기존 UI | SharedWebUi가 선택과 지역 미리보기, HouseholdAndSettings가 본인 저장, ThemeDefinitions가 기본 표시·표현을 담당한다. | PR-AC-076·077·080의 UI/API/임시 SQLite·네 테마/ko/en·기존 조작 회귀 |
| US1.2 / US-008 — 복원·계정 분리 | SharedWebUi가 로그인/재조회와 적용 권한을 확인하고 Authentication이 본인·세션, HouseholdAndSettings가 원본을 담당한다. | PR-AC-077·078의 두 사용자/두 context/늦은 응답/기존 자료 보존 |
| US1.3 / US-009 — 실패·충돌 복구 | HouseholdAndSettings가 거부·revision·멱등성을, SharedWebUi가 선택 보존·거짓 성공 표시 방지를 담당한다. | PR-AC-078·079의 실제 HTTP·임시 DB·재시도/충돌/잘못된 입력 |

상세 시안의 [검토 기록](../refined-mockups/reviews/review-01.md)의 R-01·R-02는 미해결 후속으로 유지한다. R-01 대응은 확인된 원본의 갱신 권한과 현재 폼 임시 선택의 갱신 권한을 구분하는 것이다. 폼을 이탈한 요청은 새 폼의 임시 선택이나 성공 알림을 갱신하면 안 된다. 새 선택이 있을 때 재조회·저장을 조정하는 방식과 폼·편집·요청 식별 및 기존 revision의 조합은 기능 설계에서 구체화한다. R-02에 대해서는 변경 없음 판정의 소유자를 SharedWebUi로 두고 구현 전에 시안·검증 기대값을 맞춘다. 이 문서만으로 구현·시안 수정이나 실행 검증을 통한 해결을 주장하지 않는다.

NFR-UX-001~003·NFR-I18N-001은 공유 UI 표현과 locale resource로 다루고, NFR-SEC-001의 기존 업무 권한 보존과 본인 설정 접근은 구분한다. NFR-PERF-001·002의 측정 환경·부하·p95 증거는 품질 설계에서 정한다. 새 외부 의존물·백그라운드 동기화·오프라인 쓰기 큐는 추가하지 않는다. Android 실기기 수용 연기를 유지한다.
