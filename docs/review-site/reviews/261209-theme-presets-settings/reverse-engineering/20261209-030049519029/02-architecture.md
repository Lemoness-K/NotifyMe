---
layout: review
title: "Architecture"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/architecture.md"
permalink: "/reviews/261209-theme-presets-settings/reverse-engineering/20261209-030049519029/02-architecture/"
---

## Architecture Analysis

### System Overview

하나의 npm 프로젝트에 React SPA와 NestJS API가 있고, Android Capacitor shell이 같은 `dist/web` 산출물을 포함한다. API는 Prisma/SQLite의 가구 경계를 검사하는 모듈형 모놀리스다. Worker는 현재 `createApp()`에서 시작하는 프로세스 내 maintenance/outbox timer이며 별도 마이크로서비스가 아니다. Caddy와 systemd 고정 릴리스 제어가 운영 경계를 이룬다.

### Architectural Style

`src/server/http.ts`의 단일 `AppModule`/`CoreController`가 SessionService, HouseholdRepository, WorkService, InstallationRepository를 조립한다. 기능은 파일 단위 모듈로 나뉘지만 각 기능별 Nest module로 분리된 구현은 아니다. 설계 문서의 React Router framework mode/SPA mode 설명과 달리 실제 진입은 `src/web/main.tsx`의 `BrowserRouter`, 일반 `vite.config.ts`다. 이번 조사에서 이 차이를 변경하지 않았다.

### Component Relationships

```mermaid
flowchart LR
  Browser[Browser] --> Edge[Caddy]
  Edge --> Web[React SPA]
  Edge --> Api[NestJS API]
  Android[Capacitor Android] --> Web
  Web --> Client[Client transport]
  Client --> Api
  Client --> Native[NotifyDevice bridge]
  Native --> Api
  Native --> OS[Android OS capabilities]
  Api --> Auth[Identity and sessions]
  Api --> Home[Household and settings]
  Api --> Work[Reminder and occurrence]
  Api --> Plans[Installation and outbox]
  Auth --> DB[(SQLite)]
  Home --> DB
  Work --> DB
  Plans --> DB
  Plans --> FCM[FCM change signal]
  FCM --> Native
  Ops[Backup and recovery] --> DB
```

텍스트 대체: 브라우저는 Caddy가 제공하는 SPA에서 API를 호출한다. Android는 내장 SPA와 native transport/OS adapter를 사용한다. 서버의 인증·가구·업무·설치 모듈은 같은 SQLite에 접근하고, FCM은 변경 신호만 전달한다. 백업·복구는 별도 보호 저장소와 활성화 경계를 사용한다.

### Data Flow

`main.ts` → runtime config/operations → `openStore` → `createApp` → HTTP controller → 입력 validator → 기능 service/repository → 짧은 SQLite transaction → DTO. Prisma schema의 User/Household/Membership, Reminder/Trigger/RecurrenceRule/Occurrence/Completion, 설치 계획/outbox를 구분한다. 변경 작업은 revision과 idempotency key를 사용하며 영구 삭제는 DeleteJournal/DeletionCommit 증거와 함께 처리한다.

### Key Design Decisions

- 인증: Firebase ID token과 서버 session cookie를 함께 검증하고 provider 신원이 가구 권한을 결정하지 않는다. 30일 session 발급 기간과 15초 복원 예산은 서로 다른 상수다.
- 설정: 카탈로그는 metadata이고 실제 값은 scope 소유 모듈이 저장한다. 개인 locale은 UserSettings, 표시 timeZone/revision은 User에 있다.
- UI: App이 세션·선호·라우팅을 관리하고 Settings의 조회/쓰기 hook 및 WorkBadge/WorkSchedule을 재사용한다. 업무 상태·허용 action은 API 결과를 따르고 배지는 문구+SVG로 구분한다.
- 운영: 공유 checkout `dist`에 build하지 않는다. 저장소 도구 사본, 설치된 제어 도구, 보호된 사용 릴리스는 별도이며 소스 변경만으로 운영에 반영되지 않는다.

### Improvement Opportunities

현재 `styles.css`는 대부분 직접 지정 색이며 위험 버튼만 `var(..., fallback)`을 사용한다. 4프리셋에 필요한 page/surface/text/muted/border/primary/hover/focus/badge/danger 역할을 일관되게 표현할 기반은 아직 없다. 값의 의미별 중앙화는 `D-121`(필요한 테마 기반 보완)의 조사 근거다. 구체 token 계약·테마 선택 적용 범위는 후속 설계이며 여기서 정책을 확정하지 않는다.

App의 설정 fetch는 로그인 뒤 `/me/settings`를 읽고 오류를 무시한다. 상시 push 또는 계정 설정의 기기 간 실시간 구독은 확인되지 않는다. 이를 ‘즉시 동기화’ 구현으로 설명하면 안 된다. Android OS notification channel, splash/native AppTheme는 CSS와 별개다.

## Interaction Diagrams

### 현재 개인 설정 저장

```mermaid
sequenceDiagram
  participant UI as PersonalPreferences
  participant Transport as Session request
  participant API as CoreController
  participant Settings as HouseholdRepository
  participant DB as SQLite
  UI->>Transport: PATCH me/settings with revision and key
  Transport->>API: Firebase bearer and session cookie
  API->>API: Authenticate and prepareUserSettings
  API->>Settings: updateUserSettings for principal user
  Settings->>DB: Transaction and idempotency lookup
  Settings->>DB: Compare revision and update locale or timeZone
  DB-->>Settings: Saved values and incremented revision
  Settings-->>UI: Preferences DTO
  UI->>UI: Update App preferences
```

텍스트 대체: 개인 설정 폼은 인증된 요청에 revision과 멱등 키를 붙인다. 서버는 현재 사용자만 수정하고 transaction에서 revision을 비교한다. 응답으로 App의 locale/timeZone을 갱신하며 409일 때 다시 읽는다. 현재 요청에 theme 필드는 없다.

### 업무 변경과 Android 예약

```mermaid
sequenceDiagram
  participant UI as Shared UI
  participant Work as WorkService
  participant DB as SQLite
  participant Outbox as Signal delivery
  participant Device as Android
  participant API as NestJS API
  UI->>Work: Occurrence action with revision and key
  Work->>DB: Verify membership and allowed action
  Work->>DB: Update occurrence, audit and installation plans
  DB-->>Work: Commit
  Outbox->>DB: Claim pending signal
  Outbox->>Device: FCM change signal
  Device->>API: Authenticated plan sync
  API->>DB: Check ownership and read plans
  DB-->>API: Published plans and revision
  API-->>Device: Authorized sync response
  Device->>Device: Reconcile alarms and geofences
```

텍스트 대체: 업무 transaction은 회차·이력·설치 계획을 함께 갱신한다. outbox가 FCM 신호를 보내면 Android가 API를 통해 승인된 계획을 다시 읽어 OS 예약을 맞춘다. 테마 선택을 이 업무 신호에 자동 편입하는 구현은 없다.

Mermaid 검증: 허용된 `flowchart`/`sequenceDiagram` 문법, 선언된 노드·participant와 edge, fence 짝을 수동 대조했다. renderer 실행이나 외부 의존물 설치는 하지 않았다.
