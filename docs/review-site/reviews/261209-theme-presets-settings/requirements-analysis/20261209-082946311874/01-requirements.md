---
layout: review
title: "네 가지 테마와 계정별 설정의 요구사항"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/requirements-analysis/requirements.md"
permalink: "/reviews/261209-theme-presets-settings/requirements-analysis/20261209-082946311874/01-requirements/"
---

# 네 가지 테마와 계정별 설정의 요구사항

## Intent Analysis

가족의 할 일을 읽고 처리하는 기존 UI의 담백함을 유지하면서 단조로움을 줄이고, 사용자가 선호하는 화면을 앱과 웹에서 일관되게 사용할 수 있게 한다. 현재 초록색 기본 테마를 보존하고 A 아이보리/벽돌색·B 흰색/잉크 블루·C 크림색/골든 옐로를 선택 가능한 프리셋으로 추가한다. 테마 설정의 소유는 USER이며, 사용자는 로그인·설정 재조회 때 같은 계정의 저장값을 적용하는 안을 선택했다.

원 요청은 `aidlc engine workspace project-description`의 `project-description.json` 결과다.

> Abc 모두 사용할 수 있게 테마 설정도 추가하고 테마에 이 세가지 + 현재 기본 테마까지 넣어보고 싶어. Aidlc로 작업하고 너가 주도적으로 작업하되 서브에이전트로 aidlc를 동작시키고 너가 판단해서 중요한 판단만 나한테 선택을 하게 하고, 나머지는 너가 위임받아서 자율적으로 진행해줘

원천 정책과 수용 기준의 유일한 기준 문서는 기존 제품 문서다. 여기서는 그 ID를 사용해 **이번 작업에 적용하는 범위와 검증 연결**을 정리한다. 같은 정의를 별도 ID로 복제하지 않는다. `Approved`는 명시적 사용자 결정이나 이미 승인된 기준에서의 요구사항 lifecycle 상태이며, 이번 단계 승인·구현·테스트·출시 완료를 뜻하지 않는다. 새 AI 선택 제안은 정식 요구사항에 섞지 않는다.

## Sources and Current Implementation

- [결정 등록부](../../../../../../../docs/decision-register.md#확정된-사용자-결정): D-123(4프리셋·선택 설정), D-124(별도 작업), D-125(계정 저장·적용), D-019(설정 소유), D-121(필요한 공통 표현 기반), D-118(관리 마지막 위험 삭제 버튼).
- [마스터 기능·품질 기준](../../../../../../../docs/00-master-design.md): F-SET-008, F-SET-005, 기존 개인 설정 F-SET-003 및 NFR 기준.
- [제품 수용 기준](../../../../../../../docs/01-product-requirements.md#62-네-프리셋-테마와-계정별-저장): PR-AC-076~080의 원본.
- [설정 카탈로그와 소유](../../../../../../../docs/05-settings-and-feature-configuration.md): USER/HOUSEHOLD/INSTALLATION/REMINDER 경계를 유지한다.
- [business-overview.md](../../../../codekb/toyproj_notify_me/business-overview.md), [architecture.md](../../../../codekb/toyproj_notify_me/architecture.md), [code-structure.md](../../../../codekb/toyproj_notify_me/code-structure.md): 당시 CSS 직접 지정·테마 필드 부재·공유 웹/Android 경계를 확인한 정적 분석이다. 분석 당시 Q-079 열림은 이번 사용자 답변과 D-125로 현 프리셋 범위만 해소했다.
- [team-practices.md](../practices-discovery/team-practices.md), [테스트 전략](../../../../../../../docs/08-test-strategy.md): 테스트 우선, 임시 SQLite·synthetic fixture, 격리 build, 기존 80% line coverage 기준.
- [질문과 실제 답변](requirements-analysis-questions.md), [전체 ID 추적표](../../../../../../../docs/09-feature-design-coverage-and-backlog.md#7-전체-id-추적표-ds-001).

현재 제품에는 테마 registry·선택기·USER 저장 필드가 없다. `src/web/styles.css`의 색상 대부분은 literal이며 danger에 일부 변수 fallback이 있다. `Settings.tsx`/`client.ts`, `server/settings.ts`/`households.ts`와 Prisma의 개인 설정은 locale/timeZone·revision 경로를 제공한다. 같은 구조의 확장은 후보이며 실제 field/DB/API 계약은 후속 설계에서 확정한다.

`ui-20261208`은 마지막 확인된 운영 이력이며 D-118의 후속 삭제 UI는 소스·미리보기에 있다. 이번 분석은 현재 호스트의 실시간 점검이 아니고, 제품 코드·운영을 바꾸거나 실행 검증하지 않았다.

## Functional Requirements

### F-SET-008 — 네 가지 테마 선택과 계정별 저장

- **Type:** FR
- **Origin:** User
- **Status:** Approved
- **Source:** D-123과 D-125, 사용자 요청 996e8dd8 및 실제 선택 88dc913c.
- **이번 적용 범위:** 기존 기본과 A/B/C를 선택하고 USER 계정에 저장한다. 같은 계정의 앱·웹에서 로그인하거나 설정을 다시 읽을 때 적용하며 다른 가족에게 영향을 주지 않는다. 이미 열린 다른 기기 화면의 실시간 동시 변경은 포함하지 않는다.
- **상위·연결:** G-001(모바일 입력), D-100(누가 무엇을 할지 파악), F-SET-003(개인 표시), DS-017(UI 기반), DS-020(테마).
- **수용·검증:** 아래 PR-AC-076~080. UI·API·DB 통합과 Chromium, 공유 WebView 경계를 구분해 검증한다.
- **후속:** 프리셋 token/명칭, selector 형태, API·물리 저장·migration·캐시 경계는 설계·계약·구현 단위에서 구체화한다.

### F-SET-005 — 테마를 기존 설정 카탈로그에 연결

- **Type:** FR
- **Origin:** Derived
- **Status:** Approved
- **Source / 도출:** D-019와 설정 전문 설계는 조정 가능한 설정을 중앙 카탈로그에 등록하도록 이미 정했다. D-123·D-125의 테마도 조정 가능한 USER 설정이므로 같은 소유·기본값·검증·변경 수명주기 metadata가 필요하다.
- **이번 적용 범위:** 네 허용값, 기존 기본 fallback, USER 소유·계정 조회, 표시 위치·변경/복구 처리를 카탈로그와 소유 validator에 연결한다. 카탈로그를 live value 저장소로 사용하지 않는다.
- **수용·검증:** API catalog와 validator·저장 DTO의 허용값이 일치하고 임의 key/value·다른 scope 값은 거부한다. 테마를 바꿔도 개인 locale/timeZone과 가구·Reminder 설정이 바뀌지 않는다.
- **상위·후속:** F-SET-008, PR-AC-076~079, 설정 전문 설계 §4·§7 → Contract Design과 관련 UI/API tests.

### PR-AC-076 — 네 프리셋 선택과 기존 기본 유지

- **Type:** FR
- **Origin:** Derived
- **Status:** Approved
- **Source / 도출:** D-123의 네 가지 선택과 D-121의 기존 표현 보존, F-SET-008. 새 기본값 변경 승인이 없으므로 기존 기본을 유지한다.
- **수용:** Given 저장된 테마가 없는 기존/신규 계정, When 화면을 연다, Then 현재 기본 초록색으로 읽고 조작할 수 있다. Given 선택 설정, When 각 프리셋을 선택해 저장한다, Then 현재 기본·A·B·C 각각을 구별하고 저장 성공 후 현재 공유 UI에 적용할 수 있다. 선택값이 보이지 않는 상태나 한 시안만 사용할 수 있는 구현은 불합격이다.
- **검증·후속:** registry/default unit, 네 선택 UI 및 실제 CSS browser 검증 → Refined Mockups·Contract Design·Build and Test. `of: F-SET-008`.

### PR-AC-077 — USER 저장과 같은 계정의 재조회 적용

- **Type:** FR
- **Origin:** User
- **Status:** Approved
- **Source:** D-125와 실제 답변 88dc913c, F-SET-008.
- **수용:** Given 사용자 A가 테마를 저장, When A로 재로그인하거나 다른 앱·웹에서 설정을 읽는다, Then 서버의 A 저장값이 적용된다. Given 별도 사용자 B, When A의 설정을 바꾸거나 B로 전환한다, Then B의 값은 변경되지 않고 A의 늦은 응답이 B의 화면에 적용되지 않는다. 다른 기기에 이미 열린 화면의 즉시 변경은 성공 조건에 넣지 않는다.
- **검증·후속:** synthetic 두 사용자/API 소유 검사, 재로그인·다중 context 설정 조회, stale 응답 회귀 → Domain/Contract Design. `of: F-SET-008`.

### PR-AC-078 — 기본 fallback·입력 검증·업그레이드 보존

- **Type:** FR
- **Origin:** Derived
- **Status:** Approved
- **Source / 도출:** D-019의 catalog 기본값·서버 검증, D-121의 기존 표현 보존, D-125의 계정 소유. 기존 계정에 저장 필드가 없거나 읽은 값이 지원되지 않아도 기존 업무를 사용할 수 있어야 하며, 쓰기는 허용된 네 값으로 제한해야 한다.
- **수용:** Given 없거나 알 수 없는 읽기 값, When 테마를 해석한다, Then 기존 기본으로 안전하게 표시한다. Given 임의 문자열·다른 형식의 쓰기, When 저장 요청, Then 실패를 알리고 기존 저장값과 업무 자료를 보존한다. Given 기존 locale/timeZone·Reminder 자료, When 업그레이드, Then 기존 자료가 보존되고 테마 미설정은 기존 기본으로 해석한다.
- **검증·후속:** validator 경계·읽기 fallback unit, 임시 SQLite migration/기존 계정 fixture, 이전 API와 값이 맞지 않을 때 실패 표시 → Contract/NFR/Infrastructure Design. 실제 rollback 방법은 migration 설계 뒤 운영 문서에 연결한다. `of: F-SET-008`.

### PR-AC-079 — 저장 실패·충돌·재시도

- **Type:** FR
- **Origin:** Derived
- **Status:** Approved
- **Source / 도출:** 설정 전문 설계 §6의 revision·서버 검증, 현행 개인 설정 API의 멱등/409 처리와 D-125. 기존 저장 안전성을 테마 때문에 약화하지 않는다.
- **수용:** Given 저장 실패·통신 단절·이전 서버의 미지원, When 요청이 실패, Then 완료로 표시하지 않고 선택과 기존 유효 설정을 구분해 재시도할 수 있다. Given 두 context의 같은 revision, When 한쪽 저장 뒤 다른 쪽 저장, Then 기존 충돌 처리로 감지하며 조용히 덮어쓰지 않는다. 동일 멱등 요청을 다시 보내도 중복 부작용이 없고 기존 locale/timeZone을 덮어쓰지 않는다.
- **검증·후속:** fake 실패 UI, 실제 HTTP/임시 SQLite revision·idempotency·부분 수정 회귀, double-submit → Functional/Contract Design. `of: F-SET-008`.

### PR-AC-080 — 표현 전반과 기존 조작 보존

- **Type:** FR
- **Origin:** Derived
- **Status:** Approved
- **Source / 도출:** D-123의 테마 기능, D-120의 담백함, D-118과 기존 상태/버튼 구분 및 NFR-UX·I18N. 테마는 업무 상태나 action을 바꾸는 기능이 아니므로 표시와 조작 의미를 보존해야 한다.
- **수용:** Given 네 프리셋, When 목록·상세·설정·인증 상태 화면을 표시, Then 표면·본문·보조 정보·입력·상태·주요/일반/위험 버튼·focus가 함께 읽히고 조작된다. 상태는 색만으로 구별하지 않는다. 상세의 영구 삭제는 관리의 마지막 버튼과 기존 아래 확장 확인을 유지한다. ko/en과 좁고 넓은 화면에서 기존 등록·완료·설정 저장의 키보드·터치 동작을 보존한다.
- **검증·후속:** 화면/상태 matrix, token 적용·실제 browser style/overflow/focus/기존 삭제 흐름 회귀. 스크린샷만으로 DOM·쓰기 안전성 통과를 대신하지 않는다 → Refined Mockups·NFR Design·Build and Test. `of: F-SET-008`.

## Non-functional Requirements

아래 ID의 원본 정의는 [마스터 §11](../../../../../../../docs/00-master-design.md#11-비기능-요구사항-초안)이다. 모두 기존 승인 기준을 이번 변경에 적용하며 수치를 새로 확정하지 않는다.

| ID·이번 적용 | Type | Origin | Status | 원천·도출 및 검증 |
|---|---|---|---|---|
| NFR-UX-001 — 화면 크기·방향에 맞춘 표현 | NFR | Derived | Approved | 기존 반응형·가로 넘침 방지 기준을 네 테마/선택기에 적용. 대표 viewport는 설계·검증 계획에서 정하며 최소 지원 기기라고 확대하지 않는다. 긴 ko/en 문구와 zoom·방향 변경을 검사한다. |
| NFR-UX-002 — 기존 키보드·터치 조작 | NFR | Derived | Approved | 기존 등록·완료 흐름과 selector/저장 조작의 접근 가능성을 보존. 실제 focus 이동·키보드 활성화·touch target의 기존 기준을 검증한다. |
| NFR-UX-003 — 색상 이외 상태 표현 | NFR | Derived | Approved | 상태 배지의 문구·SVG와 버튼 affordance를 유지. 네 테마에서 상태·선택·위험을 색만으로 설명하지 않는지 DOM/화면을 검증한다. |
| NFR-I18N-001 — locale resource 유지 | NFR | Derived | Approved | 기존 ko-KR/en-US와 locale precedence를 유지하고 테마 이름·설명·오류를 resource로 분리. 언어 변경 시 테마·선택 저장이 바뀌지 않는지 검증한다. |
| NFR-SEC-001 — 기존 가구 접근 검사 보존 | NFR | Derived | Approved | 원본의 모든 Reminder 접근 시 가구 소속 확인을 보존한다. 테마는 새로운 가구 권한을 만들지 않는다. USER 값의 본인 접근은 D-019·PR-AC-077의 검사로 별도 검증한다. |
| NFR-PERF-001 — 기존 응답 목표 유지 | NFR | Derived | Approved | 기존 주요 서버 응답 p95 500ms 목표를 유지. 측정 workload·환경은 NFR 설계에서 명시하며 이번 정적 분석으로 통과를 주장하지 않는다. UI token 변경만으로 반복 API 요청이 생기는 회귀도 확인한다. |
| NFR-PERF-002 — RPi 자원 고려 | NFR | Derived | Approved | 기존 제한된 메모리·저장 쓰기 고려. 프리셋 표현 때문에 외부 font/icon/runtime 테마 서비스를 추가하거나 렌더링마다 저장하지 않는다. 저장 빈도·build 결과·운영 여유 공간을 후속 설계/배포 준비에서 확인한다. |

각 NFR은 F-SET-008·PR-AC-076~080을 지원한다. 구체 token 대비·측정 조건·실행 명령·합격 증거는 후속 NFR Design과 테스트 문서에 연결한다. 지원되지 않은 수치나 장치 검증을 이미 승인·성공한 사실로 만들지 않는다.

## Constraints

- 모듈형 NestJS/Prisma SQLite 서버, 공유 React/Vite UI, Capacitor Android 경계를 유지한다. 새 라이브러리·외부 font·유료 서비스·공개 네트워크 노출은 이번 요청에서 승인되지 않았다.
- 설정의 소유는 USER 한 곳이며 서버의 인증된 계정 값을 기준으로 한다. 가구 기본값·기기별 override를 동시에 추가하지 않는다. 캐시를 도입하면 계정 격리·삭제·유효성·서버 우선순위를 설계하고 두 번째 권위 저장소로 만들지 않는다.
- 기존 기본 테마를 보존하고 새 프리셋의 역할별 색을 중앙에서 관리하는 기반을 만든다. C의 밝은 주요 버튼에 흰 글자를 무조건 쓰는 식으로 시안의 대비를 파괴하지 않는다. 실제 token과 대비 검증은 시각/NFR 설계에서 확인한다.
- 테스트는 synthetic 계정·임시 SQLite만 사용한다. 공유 root의 build/verify:u1을 실행하지 않는다. 다른 세션·이전 로그인 작업·고정 운영 릴리스·기존 D-118을 보존한다.
- Android 실제 앱 사용·실기기 수용은 연기 상태다. 공유 UI 자동 검증과 실제 native 배포·실기기 확인을 구별한다.

## Corner Sweep

배치 형태는 단일 RPi 서버·가구 내 다중 사용자·네트워크 앱/웹이다. 범용 파일 importer·결제·새 알림 job을 추가하는 작업이 아니다.

| 표면·조건 | 이번 처리 |
|---|---|
| 입력·값: missing/unknown/type/임의 markup | PR-AC-078의 fallback·허용 enum 검증. 임의 CSS·HTML·원격 자산 입력은 제외. |
| 저장·원자성·동시 편집·재시도 | PR-AC-079, 기존 transaction/revision/idempotency 재사용. 저장 성공과 선택 중 상태를 구분. |
| 느린/실패/끊긴 네트워크·API 버전 불일치 | PR-AC-079. 새 offline write queue는 제외. 유효 설정/오류를 구분하고 인증을 지우거나 실패를 성공으로 표시하지 않음. |
| 로그인 전·만료·계정 전환·늦은 응답 | PR-AC-077~078. 새 인증 정책 없이 기존 auth 경계를 유지. 이전 계정 결과를 새 계정에 적용하지 않음. |
| 여러 탭/앱·캐시와 원본 | D-125/PR-AC-077의 읽기 시 적용, PR-AC-079 충돌. 실시간 강제 변경은 제외. 캐시 전략은 기술 설계 대상. |
| migration·rollback·부분 적용 | PR-AC-078. 기존 계정/업무 보존, 구체 DB 변경과 복구는 후속 설계. 구 서버의 저장 거절은 PR-AC-079로 처리. |
| 좁은/넓은 화면·긴 문구·focus·상태·위험 버튼 | PR-AC-080과 NFR-UX/I18N. 네 값 각각의 화면·조작을 검증. |
| 인증·권한·가구/계정 경계 | PR-AC-077 및 기존 NFR-SEC-001 보존. 다른 사용자 ID로 개인 설정을 바꾸는 표면을 추가하지 않음. |
| 자원·빌드·운영 대상 | NFR-PERF, 격리 build·실제 사용 경로 불변성. 프리셋 때문에 반복 저장/요청이 발생하지 않음. |
| 장소·시간·반복·업무 수명주기 | 표현만 바꾸며 계산·UTC/IANA·알림 계획·상태 전이는 변경하지 않는 제외/보존 경계. |

## Assumptions

- **기술 선택 후보:** 기존 개인 설정 화면·저장 안전성·USER API를 확장하는 것을 우선 검토한다. 구체 selector 형태·키 이름·DB column·migration SQL은 확정하지 않았으며 Contract/Functional Design에서 검증한다. 사용자 정책의 미정 상태를 가정으로 덮은 것이 아니다.
- **초기 표시:** 저장값을 모르는 최초 상태에서 기존 기본을 사용할 수 있어야 한다(PR-AC-078). cache·초기 paint·동일 사용자 재시도 시 적용 방식은 계정 격리와 실패 조건을 만족하는 구체 설계로 정한다.
- **검증 환경:** ko/en 및 대표 좁은/넓은 viewport를 사용하되 실제 너비·대비 조합·측정 workload는 후속 검증 계획에서 지정한다. 현재 자동 통과나 Android 수용을 가정하지 않는다.

## Out of Scope

- 개인 DIY/임의 색·CSS 편집, 시스템 다크모드, 자동 보색, 테마 공유/가져오기, 가구 강제 테마, 기기별 override.
- 이미 열린 다른 기기 화면의 실시간 theme push·polling 서비스와 새 offline write queue.
- Android OS 알림 채널·splash·system bar의 테마 연동, 앱 스토어 배포·실기기 수용.
- DS-018(상세 진입 없이 완료), 칸반·용어 전환·AI 참여자·포인트·위젯·MCP·캘린더·지도 선택.
- AI-DLC 위임 승인 기능의 프레임워크 수정. 이는 읽기 전용 별도 조사이며 테마 구현 요구사항에 포함하지 않는다.
- 이번 stage에서 제품 구현·운영 전환·저장소 전체 정리·기존 릴리스 제거.

## Open Questions and Next Work

현재 네 프리셋의 저장 소유에 관한 제품 차단 질문은 D-125로 해결했다. Q-079의 DIY 후속 범위를 승인하지 않았으며 DS-021은 미선택이다. 이후 추가 제품 정책이 필요하면 기존 등록부에 연결하고 질문한다.

남은 것은 시각 설계, 계약의 정확한 key/enum, migration·복구, 계정 캐시/적용 생명주기와 실제 검증 조건이다. 해당 내용을 User Stories·Refined Mockups·Domain/Contract/NFR Design·Delivery Planning에서 구체화한다. 기능을 독립적으로 사용·검증할 수 있는 작은 단위로 나누고 마지막 결과에는 배포 후 사용자가 네 프리셋·저장 복원·다른 계정 비영향을 확인할 절차를 포함한다.

## Traceability

[traceability.json](traceability.json)은 위에서 정의한 14개 기능·품질 ID만 포함한다. D/Q/DS/G와 기존 F-SET-003은 출처·연결이며 새 요구사항으로 재정의하지 않는다. 원본 정의와 구현·검증 후속 위치는 [canonical 추적표](../../../../../../../docs/09-feature-design-coverage-and-backlog.md#7-전체-id-추적표-ds-001)에서 관리한다. 현재 구현·테스트는 미착수다.
