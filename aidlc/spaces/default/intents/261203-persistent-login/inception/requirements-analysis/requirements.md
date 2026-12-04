# 개인 기기 로그인 유지·복원 요구사항

- 작업: DS-032 로그인 유지·복원 / `persistent-login`
- 기준 시각: UTC 저장·비교, 문서 표시 Asia/Seoul.
- 문서·테스트 전략: Standard. 이번 단계는 요구사항 정의이며 구현·검증·배포 완료가 아니다.

## Sources

- [desc] Initial description: `../../project-description.json`의 `description`. `aidlc engine workspace project-description`으로 원문을 확인했다.
- [scope] Workflow-selected scope: 승인된 8단계 맞춤 계획 `persistent-login`. DS-033 위젯은 후속 작업이다.
- [decisions] [D-109 개인 기기 최대30일](../../../../../../../docs/decision-register.md#확정된-사용자-결정), D-024 Google/Firebase, D-052 공유 UI·native 경계, D-099 최초 관리자 후보10분, D-070 환경 분리, D-071 테스트 우선.
- [user] [세션 13의 문제·선택](../../../../../../../docs/interviews/2026-12-03-session-13.md). 기간·위젯을 다시 질문하지 않는다.
- [product] [마스터의 F-ACC-002 세션 관리와 NFR-SEC](../../../../../../../docs/00-master-design.md), [제품 수용 기준](../../../../../../../docs/01-product-requirements.md#61-개인-기기-로그인-유지와-복원), [보안의 기존 접근 회수](../../../../../../../docs/07-security-and-privacy.md#22-api와-웹-공격-방어).
- [re] 승인된 [사업 개요](../../../../codekb/toyproj_notify_me/business-overview.md), [아키텍처](../../../../codekb/toyproj_notify_me/architecture.md), [코드 구조](../../../../codekb/toyproj_notify_me/code-structure.md). 서버12시간·웹 메모리 인증·Android 복원 시도는 변경 전 구현이다.
- [backlog] DS-032 원본은 `docs/09-feature-design-coverage-and-backlog.md`. 일반 입력200,000자 제한을 초과해 문서 카탈로그 `01a23b2f-f9a7-7497-afcb-266ebfa4935e`에 최신 사본을 등록·연결했다. 원본 SHA-256 `a6d8f14f66d6bbd25db5dabcad911710d1e4ede6b7b3a38b50be148dc8d1b70b`; 관리 사본 `knowledge/documents/09-feature-design-coverage-and-backlog-2.md`의 DS-032 구간을 보충 확인했다. 이전 카탈로그 사본·부분 추출을 최신 전체 문서로 취급하지 않았다.

## Intent analysis

가족 구성원이 개인 기기에서 재방문할 때마다 Google 로그인을 반복하는 불편을 줄인다. 앱도 주 사용처이므로 재실행 복원을 검증한다. 웹 증상은 사용자 관찰이고 Android 동일 증상은 아직 우려다. 장기 인증을 가구 접근 권한이나 최초 관리자 확정 권한으로 바꾸지 않는다.

웹·서버·Android를 함께 다루는 기존 기능 개선이다. 성공은 아래 수용 기준을 통과한 개인 기기 로그인 복원이며, 새 로그인 제공자·신뢰 기기 관리 UI·공유 모니터 정책을 추가하는 것이 아니다. 제품 원천의 승인은 D-109 등에 이미 있으며 아래 `Status: Approved`는 그 원천에서 직접 또는 필연적으로 도출되는 범위를 뜻한다. 이 문서의 단계 승인이나 코드·검증 완료와는 별개다. FR/NFR 키는 이 intent 안의 영구 추적 키이고 전역 제품 기준은 F/PR-AC/NFR ID를 따른다.

## Functional requirements

### FR1 세션 수명과 기존 세션 호환

| ID | Type | Origin | Status | 근거·필연성 | 제품 연결 |
|---|---|---|---|---|---|
| FR1 | FR | User | Approved | D-109 최대30일의 기능 그룹 | F-ACC-002, PR-AC-073 |
| FR1.1 | FR | User | Approved | D-109 개인 기기의 새 명시적 로그인 세션을 최대30일 유지 | PR-AC-073 |
| FR1.2 | FR | Derived | Approved | 만료 상한이 있으므로 시간 경계와 자동 연장 금지가 필요 | D-109, NFR-TIME-001, PR-AC-073 |
| FR1.3 | FR | Derived | Approved | 기존 유효성·회수 상태 보존은 장기 세션으로 권한을 확대하지 않기 위해 필요 | F-ACC-002, NFR-SEC-001/002 |

- FR1.1: 정상적인 새 명시적 로그인에서 일반 세션은 `expiresAt = issuedAt + 30×24시간`으로 발급한다. 서버 발급 시각과 만료 시각의 차이가 정확히30일이어야 하며, 기존12시간으로 계속 발급해서는 이 기준을 통과할 수 없다. 명시적 로그아웃·권한 회수·저장 삭제·외부 신원 무효화에 따른 조기 종료를 허용한다. 후보·challenge 수명에는 적용하지 않는다.
- FR1.2: 서버 기준 `now < expiresAt`에서만 유효하고 정확히 만료 시각과 그 이후는 거부한다. 새로고침·SDK token refresh·백그라운드 복원은 기존 만료를 연장하거나 새 일반 세션을 몰래 발급하지 않는다. 새 명시적 인증은 기존 nonce/proof 조건을 충족해야 한다.
- FR1.3: 이미 발급된12시간 세션은 저장된 기존 만료를 존중하고 유효 기간 안에서 복원할 수 있다. 만료·종료·회수된 세션을 업그레이드로 되살리지 않는다. schema 변경 필요 여부와 rollback 호환은 후속 설계에서 확인한다.
- 검증: fake server clock으로 정상 발급의 `expiresAt - issuedAt = 30×24×60×60×1000ms`를 직접 검증한다. 기존 세션·만료1ms 전/정확히/후·SDK refresh·조기 종료 우선 순서도 API integration에서 확인한다.

### FR2 웹과 Android 재진입 복원

| ID | Type | Origin | Status | 근거·필연성 | 제품 연결 |
|---|---|---|---|---|---|
| FR2 | FR | User | Approved | 반복 로그인을 줄이는 DS-032 목표 | F-ACC-001/002 |
| FR2.1 | FR | User | Approved | D-109 브라우저 로그인 유지 | PR-AC-071 |
| FR2.2 | FR | User | Approved | D-109 Android 로그인 유지·기존 native 경계 | PR-AC-072, D-052 |
| FR2.3 | FR | Derived | Approved | 저장이 없는 상황에서도 인증을 우회하거나 잘못 유지했다고 표시할 수 없음 | NFR-SEC-002, PR-AC-071/072 |

- FR2.1: 지원되는 일반 개인 브라우저에서 새로고침·새 탭·탭/브라우저 종료 후 같은 출처 재방문 시, 동일 계정의 SDK 상태와 서버 세션이 모두 유효하면 사용자 클릭·새 Google proof 없이 업무 화면을 복원한다. 서버 확인 전에 보호 업무를 표시하지 않는다. `/reminders` 기본 목적지와 허용된 기존 라우팅은 기능 설계에서 정한다.
- FR2.2: Android 앱 재실행에서도 Firebase 사용자·보호된 세션·서버 검증이 일치하면 수동 Google 로그인 없이 기존 공유 UI와 native 동기화에 진입한다. WebView에 bearer·cookie 원문을 노출하지 않는다.
- FR2.3: 저장된 신원이 없거나 SDK/사이트 저장이 제한·삭제됐으면 정상 수동 로그인을 제공하고 장기 복원이 가능하다고 거짓 안내하지 않는다. 시크릿 모드 종료·사이트 데이터 삭제 후 유지나 서로 다른 origin의 인증 공유는 보장하지 않는다. 자동 복원 실패가 자동 Google 팝업 반복으로 이어지지 않는다.
- 검증: SDK/bridge fake의 cold start·동일/상이 계정·없는 저장·만료 cookie, browser fresh context와 일반 저장 context, Android JVM 및 실제 재실행 결과를 분리한다.

### FR3 로그아웃과 접근 회수 우선

| ID | Type | Origin | Status | 근거·필연성 | 제품 연결 |
|---|---|---|---|---|---|
| FR3 | FR | User | Approved | D-109 만료 전 종료·회수 | F-ACC-002, PR-AC-074 |
| FR3.1 | FR | User | Approved | 명시적 로그아웃 뒤 재방문 자동 로그인 금지 | D-109, PR-AC-074 |
| FR3.2 | FR | Derived | Approved | 로컬 종료와 서버 종료의 성공을 구분해야 네트워크 실패에 거짓 성공을 표시하지 않음 | D-109, NFR-SEC-002 |
| FR3.3 | FR | Derived | Approved | 오래된 로그인 정보가 가구 권한을 대신할 수 없음 | D-109, NFR-SEC-001, 보안§2.2 |

- FR3.1: 현재 기기의 로그아웃 선택은 자동 복원을 중단하고 보호 화면·해당 세션의 대기 요청과 계정별 메모리를 정리한다. native의 기존 캐시·예약·geofence 정리도 보존한다. 같은 출처의 다른 탭은 로그아웃/계정 변경을 확인하면 이전 계정 업무 표시·요청을 중단한다. 다른 독립 기기의 유효 세션을 임의로 전체 종료하지 않는다.
- FR3.2: 서버가 현재 세션 종료를 수락하면 이후 해당 자격 요청은 거부되고 cookie는 지워진다. 통신 실패 시에도 이 기기는 자동 복귀하지 않아야 하며 서버 종료가 확인되지 않았음을 구분한다. 오프라인에서 서버 취소 완료나 다른 기기 즉시 종료를 보장하지 않는다. 안전한 후처리 수단은 보안 설계에서 결정한다.
- FR3.3: 서버는 Firebase 회수·사용자 비활성·종료/만료 세션을 보호 API에서 거부한다. Membership 제거는 다음 해당 가구 API부터 거부한다. 클라이언트가 거부 또는 `/me`의 가구 소속 소실을 확인하면 이전 가구 업무·native 자료를 정리한다. FCM 신호와 force-stop 중 원격 기기 즉시 정리는 기존 best-effort 한계를 유지한다.
- FR3.2 실패 경계 명확화: D-111의 위임에 따라 진행자가 Q-085의 A를 선택했다. 통신 단독 실패는 지속적인 기기 종료 표시/제공자 자격 삭제로 자동 복귀를 차단한다. 기기의 모든 지속 저장·삭제와 서버 종료까지 전부 실패하면 현재 화면은 차단하지만 종료 완료로 표시하지 않으며, 복구·수동 정리 전 재시작의 기존 로그인 복원 가능성을 안내한다. 이 불가능한 조합까지 종료 성공으로 간주하지 않는다.
- 검증: 정상/통신 실패 로그아웃→새로고침, 서버 취소 후 token 재사용, inactive user·회수 token·membership 제거, 같은 출처 두 탭·독립 기기를 구분한다.

### FR4 실패·경합·사용자 안내

| ID | Type | Origin | Status | 근거·필연성 | 제품 연결 |
|---|---|---|---|---|---|
| FR4 | FR | Derived | Approved | 유효 세션 복원과 권한 거부를 구별해야 D-109를 지킬 수 있음 | DS-032, PR-AC-075 |
| FR4.1 | FR | Derived | Approved | 503/네트워크 실패는 자격 무효의 증거가 아니며 기존401/503 구분 보존 | NFR-SEC-002, PR-AC-075 |
| FR4.2 | FR | Derived | Approved | 늦은 응답으로 로그아웃이나 다른 계정을 되살리면 D-109·가구 격리 위반 | NFR-SEC-001, PR-AC-075 |

- FR4.1: 복원 중·연결 재시도·로그인 필요 상태를 구분한다. 일시 네트워크/공급자 실패는 무효 인증으로 단정해 저장 자격을 지우지 않으며, 인증되지 않은 업무 접근은 허용하지 않는다. 사용자가 재시도하거나 수동 로그인할 수 있고 무한 자동 재시도·반복 동기화는 하지 않는다. 확정된401 등 무효 자격은 이전 계정 업무를 닫고 재로그인을 안내한다. 브라우저/bridge/provider의 실제 오류 매핑은 보안 설계에서 확인한다.
- FR4.2: 복원 중 로그아웃·계정 전환·중복 시작·언마운트·늦은 성공/실패가 발생해도 현재 선택보다 오래된 응답이 업무·신원을 되살리지 않는다. 이전 사용자의 화면 데이터·대기 중 쓰기는 다음 계정에 넘어가지 않는다. 만료 안내 없이 작성 중 화면을 조용히 완료 처리하거나 저장 성공으로 표시하지 않는다. 로그인 사이의 초안 영속 저장은 이번 범위가 아니다.
- 검증: 지연 promise/fake provider로 순서 역전, 중복 시작,401 대503·오프라인·재시도·상이 계정·만료 중 쓰기를 확인한다. 진행/오류 문구는 기존 ko-KR/en-US와 키보드·터치 접근성을 유지한다.

### FR5 기존 최초 설정·초대 보존

| ID | Type | Origin | Status | 근거·필연성 | 제품 연결 |
|---|---|---|---|---|---|
| FR5 | FR | Derived | Approved | 장기 일반 로그인은 기존 가입 권한을 확대하지 않음 | D-024, D-099 |
| FR5.1 | FR | Derived | Approved | 복원만으로 초대를 소비하거나 최초 관리자를 만들면 명시적 확인을 우회 | PR-AC-028/058 |
| FR5.2 | FR | Derived | Approved | challenge·후보와 일반 세션은 별도 권한·수명 | D-099, PR-AC-058 |

- FR5.1: 초대는 지정 이메일·확인된 Google 계정·일회용 POST·24시간·명시적 가입을 유지한다. 일반 복원은 초대 GET을 소비하거나 다른 계정으로 수락하지 않는다. 최초 관리자는 설명·계정 확인·명시적 확정을 계속 요구한다.
- FR5.2: 후보10분, challenge5분, 재인증·확인/취소·새로고침·경쟁·응답 유실 처리와 설치 권위 검사를 일반30일로 확대하지 않는다. 기존 최초 설정 이후 발급된 일반 세션에는 FR1을 적용한다.
- 검증: 기존 onboarding API/UI·초대·최초 관리자 Chromium 회귀와 일반 로그인 세션 발급을 함께 확인한다. 준비 단계 시간 초과를 사용자 흐름 통과로 바꾸지 않는다.

## Non-functional requirements

| ID | Type | Origin | Status | 내용·수용 기준 | 출처·추적 |
|---|---|---|---|---|---|
| NFR1 | NFR | Derived | Approved | 모든 보호 요청에 검증된 Firebase identity와 유효 opaque 세션의 issuer/subject/authTime 일치·서버 상태·가구/역할 인가를 유지한다. cookie만/SDK만/클라이언트 User ID만으로 접근하면 실패다. | D-024/109, NFR-SEC-001/002, FR1~FR5 |
| NFR2 | NFR | Derived | Approved | 웹은 SDK가 지원하는 인증 저장 경계를 사용하고 임의 bearer/refresh token 저장·URL·로그 노출을 추가하지 않는다. HttpOnly/Secure/SameSite와 CSRF를 보존하고 native는 기존 OS 보호 저장·bridge 비노출을 유지한다. 저장·복호화 실패는 우회 없이 안전하게 실패한다. | NFR-SEC-002/003/004, D-052, FR2/3 |
| NFR3 | NFR | Derived | Approved | typecheck·관련 UI/unit·임시 SQLite API, Kotlin 변경 시 해당 JVM 테스트를 수행한다. 테스트 우선과 전체 line80% 기준을 유지한다. browser·실기기·30일 fake-clock·깨끗한 설치 재현성을 각각 증거로 구분한다. | D-070/071, 테스트 전략, FR1~FR5 |
| NFR4 | NFR | Derived | Approved | build는 DS-030 독립 작업 복사본·예산에서만 수행하고 실제 사용 릴리스/asset/manifest/Caddy/PID/DB 대상의 전후 불변을 대조한다. 서비스 전환은 대상 버전·복구 절차·별도 승인 뒤 수행하며 후보 검증과 실제 적용을 혼동하지 않는다. | DS-030, D-106, AGENT§8, NFR-PERF-002 |
| NFR5 | NFR | Derived | Approved | 제품 수용 기준·세션 보안·설정 소유·테스트·운영/사용자 도움말·추적표를 실제 변경에 맞춰 갱신한다. 새 사용자 설정·유료 인프라·폴링은 추가하지 않으며 기존 데이터·개인 설정·가구 업무와 과거 만료를 보존한다. | D-019/052/109, DS-032, FR1~FR5 |

## Constraints

- 기존 Google/Firebase·내부 User·가구 경계, 공유 React UI와 Kotlin adapter를 유지한다. 새로운 인증 API·저장 형식·의존성은 아직 선택하지 않았다.
- 30일은 개인 기기 일반 로그인 정책이며 사용자별 checkbox나 household 설정값으로 새로 노출하지 않는다. 구현 상수/metadata 소유와 가이드 위치는 후속 설계에서 기존 설정 카탈로그와 대조한다.
- 날짜 경계는 서버 UTC의 경과 시간으로 계산한다. 클라이언트 시계/표시 시간대 변경은 만료를 연장하지 않는다. 외부 SDK의 자체 인증 수명은 서버30일 권한을 대신하지 않는다.
- 운영 데이터·실사용 계정·자격 증명으로 자동 시험하지 않는다. 공유 checkout의 build/verify:u1·서비스 재시작·포트 변경·앱스토어 배포는 이번 요구사항 작성에서 하지 않는다.

## 완전성 및 경계 사례 점검

| 영역·구성요소 | 처리 기준 |
|---|---|
| 기능·사용자 가치 | FR1/2: 개인 기기 재진입과 절대 만료. 브라우저 사용자 제보와 앱 검증 필요를 구분 |
| 비기능·기술 통합 | NFR1/2: SDK·cookie·native 저장·서버 인가를 함께 검증 |
| 시간·값 경계 | FR1.2: UTC·정확한 만료·표시 시간대·기존12시간; NFR2: 없는/손상/금지 저장 |
| 네트워크·외부서비스 | FR3.2/4.1: 지연·401/503·오프라인·재시도·거짓 종료 성공 금지 |
| 동시성·계정 | FR3.1/4.2: 두 탭·다른 기기·중복/늦은 응답·계정 전환·권한 회수 |
| UI·데이터·권한 | FR3~5: 진행/오류 안내·언어·터치/키보드·데이터 정리·명시적 설정/초대 |
| 운영·호환·검증 | FR1.3/NFR3~5: 기존 TTL·사용 경로 분리·버전·복구·증거 구분 |
| 새 업무 입력/목록/검색/금액/AI | 기존 업무는 회귀 대상, 새 도메인·형식·계산·AI 기능은 범위 제외 |

## Verification and downstream traceability

모든 신규 구현/테스트 위치는 **계획**이다. FR1은 `src/server/auth.ts`·세션 HTTP와 기존 `tests/u1/auth-session.test.ts`/`http.test.ts`, FR2/4는 `src/web/client.ts`·`App.tsx`·기존 UI/Chromium, FR2/3은 `NativeApi.kt`·`ProtectedState.kt`·`DeviceSchedule.kt`와 JVM/실기기, FR5는 기존 초대·온보딩 검증에 연결한다. 현재 통과를 주장하지 않는다.

Functional Design에서 복원/수동 로그인/로그아웃/오류 상태와 테스트 사례를 연결하고, NFR Requirements·NFR Design에서 저장·오류 매핑·호환·비밀 보호·만료·회수의 구체 검증을 확정한다. Code Generation은 테스트 실패를 먼저 확인하고, Build and Test는 인증·권한·온보딩 회귀와 실제 수행/미수행을 기록한다. 배포 단계는 DS-030 고정 릴리스 절차와 사용자 확인을 따른다. `traceability.json`은 이 문서의 모든 FR/NFR 키를 열거한다.

기존 DS-031 검증은 typecheck/build·UI27·HTTP5·홈 E2E1개가 분리 실행에서 통과했다. 전체 U1 browser 명령은 온보딩 준비 시간 초과로1/2·실패 상태이며 fresh npm 설치 재현성은 Unverified다. 이는 DS-032의 새 인증 검증 증거가 아니며 후속 테스트 기준을 낮추는 근거도 아니다.

## 배포 후 사용자 확인

일반 개인 브라우저에서 로그인→새로고침→브라우저 종료/재방문→명시적 로그아웃→재방문을 확인한다. Android는 앱 로그인→앱 재실행→로그아웃→재실행을 확인한다. 계정/가구를 잘못 표시하지 않는지, 연결 끊김 안내와 재시도가 맞는지 확인한다. 실제30일 경과와 회수의 자동 시험은 fake-clock/합성 fixture 증거로 구분하고 실제 사용자 계정의 자동 회수 시험은 하지 않는다.

## Out of scope

- DS-033 위젯 구현, 가족 칸반·AI·포인트·테마·액션아이템 용어 변경.
- 공유/상시 모니터·공공 기기·서로 다른 출처의 인증 공유, 무기한/슬라이딩 세션, 전체 기기 세션 관리 UI.
- 새 로그인 제공자·새 비밀번호·계정/가구 삭제 기능, 공개 인터넷 최초 관리자 정책 Q-072.
- 오프라인 업무 편집·새 캐시 열람 보장·계정 간 초안 복구, OS force-stop 중 원격 정리 보장.

## Assumptions & Open Questions

None.

새 제품 가정으로 범위를 넓히지 않았다. SDK 저장 호환·에러 분류·만료 호환·실기기 결과는 설계/검증 과제이며, 사실이 확인되지 않은 실행 결과를 요구사항 승인으로 대체하지 않는다. 실제 새 제품 정책이나 기존 결정 충돌이 드러나면 Q ID를 등록해 사용자에게 확인한다.
