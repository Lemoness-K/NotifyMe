---
layout: review
title: "API·내부 계약"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/api-documentation.md"
permalink: "/reviews/261209-theme-presets-settings/reverse-engineering/20261209-030049519029/04-api-documentation/"
---

# API·내부 계약

## HTTP 공통 계약

`src/server/http.ts`에서 명시한 업무 endpoint는 35개이며 prefix는 `/api/v1`이다. 아래 `H=/households/:householdId`, `I=/households/:home/installations/:device`, `R=H/reminders`로 축약한다. 별도로 내부 `/internal/health`와 API catch-all 404, 정적 SPA fallback이 있다. health는 Caddy 공개 경로에서 차단하도록 예시가 구성되어 있다.

인증 예외를 표시한 경로 외에는 Firebase bearer와 서버 session cookie를 함께 확인한다. 가구/설치 접근 권한은 repository에서 검사한다. 변경 API는 동일 origin을 요구하고 JSON body 최대32kb다. 멱등 변경은 `Idempotency-Key`, 삭제 등은 `If-Match` revision을 사용한다. 오류 body는 `{code,requestId,details?}`이고 401 인증 실패, 403 접근/원본 거부, 404 없음, 409 revision/멱등·상태 충돌, 422 입력 오류, 429 제한, 503 일시 실패를 구분한다. 429/503은 Retry-After를 제공한다. 일반 응답은 GET/PATCH/PUT 200, POST 기본201이며 아래에 별도 200/204를 표시했다.

## Endpoint Inventory

| Method·path | 입력·응답 | 인증·인가/특이점 |
|---|---|---|
| GET `/client-config` | synthetic 또는 google 공개 클라이언트 구성 | 세션 전 접근; 비밀 자격 증명 제외 |
| POST `/sessions/challenges` | nonce, issuedAt; challenge cookie | 세션 전 |
| POST `/sessions/local-proof` | nonce, optional account → 합성 proof | 명시 local synthetic 모드만 존재 |
| POST `/sessions` | googleToken, optional setup + challenge → expiresAt 또는 setup 후보 | Firebase bearer/Google proof 검증, session 또는 setup cookie 발급 |
| GET `/setup/candidate` | 표시 계정·만료 | 후보 cookie+Firebase bearer, onboarding enabled |
| POST `/setup/confirm` | 후보 확정 → expiresAt | 설정 주기 authority 검증, session cookie 발급 |
| DELETE `/setup/candidate` | 취소, 204 | 후보 자격 |
| DELETE `/sessions/current` | 204 | 현재 session 종료+설치 정리, 멱등 키 형식 검사 |
| PUT `/installations` | installationId/appVersion/platform/pushToken/capabilities → 설치 scope | 해당 사용자, 멱등 키 |
| GET `I/sync` | afterEpoch/afterRevision → full 또는 delta 계획 | 설치 소유+가구 접근 |
| GET `I/location-exclusions` | limit/cursor → 목록 | 설치 소유+가구 접근 |
| PUT `I/location-exclusions/:reminder` | epoch/revision/excluded, 204 | 소유·revision·멱등 키 |
| POST `I/events` | epoch/eventId/occurrenceId/triggerVersion/condition/detectedAt, 204 | 소유·현재 계획·멱등 키 |
| GET `/me` | userId/displayName?, householdId/defaultTimeZone/householdRole? | 현재 principal |
| GET `/settings/catalog` | scope별 typed metadata 배열 | 로그인 사용자 |
| GET `/me/settings` | `{revision,locale?,timeZone?}` | 현재 사용자만 |
| PATCH `/me/settings` | revision, locale/timeZone 선택 → 저장 DTO | 현재 사용자, 멱등 키; 미등록 필드 거부 |
| GET `H/settings` | 가구 설정/revision | 활성 구성원 |
| PATCH `H/settings` | revision/defaultTimeZone/radiusM/duration/calendar → 저장 DTO | Admin, 멱등 키 |
| GET `H/invitations` | limit/cursor → 상태 metadata page | Admin |
| POST `H/invitations` | email → invitationId/inviteUrl/expiresAt | Admin, 멱등 키, 관리 제한 |
| DELETE `H/invitations/:invitationId` | 204 | Admin, 멱등 키, 관리 제한 |
| POST `/invitations/accept` | code → membership DTO, 200 | 검증된 Firebase identity·대상 email; IP/identity 제한 |
| GET `H/members` | userId/role/revision/displayName 배열 | 구성원 |
| PATCH `H/members/:userId` | revision/role/successorAdminId? → 구성원 | Admin, 최소 Admin 보존, 멱등 키 |
| DELETE `H/members/:userId` | If-Match, successorAdminId?; 204 | Admin, 같은 transaction의 권한/담당 해제 |
| GET `R` | view/bucket/limit/cursor → items/sections?/nextCursor? | 구성원, 사용자·가구·필터에 bound cursor |
| GET `R/:reminderId` | Reminder DTO | 구성원; advance 뒤 조회 |
| POST `R` | 제목/요청자/담당자/trigger/recurrence/verification → Reminder DTO | 구성원, 멱등 키 |
| PATCH `R/:reminderId` | revision, patch, scope/occurrenceId? → DTO | 구성원, 반복 수정 scope·멱등 키 |
| POST `R/:reminderId/lifecycle` | revision, ARCHIVE/RESTORE → DTO, 200 | 구성원, 멱등 키 |
| DELETE `R/:reminderId` | If-Match; 204 | 구성원, 멱등 키, 삭제 증거 |
| GET `R/:reminderId/occurrences` | state/limit/cursor → 회차 page | 구성원 |
| POST `H/occurrences/:occurrenceId/actions` | revision, action → 회차 DTO, 200 | 구성원 및 allowedActions 정책, 멱등 키 |
| GET `H/history` | view/reminderId/limit/cursor → 이력 page | 구성원 |

기본 rate limit은 초대 수락 IP30/분·identity10/분, 관리20/분(`household-runtime.ts`)이며 runtime bounded config로 조정된다. 모든 endpoint에 동일 rate limit이 있다고 주장하지 않는다.

## 설정과 UI 계약

현재 `Preferences`와 서버 UserSettings는 revision/locale/timeZone만 정의한다. theme를 보내면 `prepareUserSettings`의 allowlist에서 거부한다. catalog에도 theme가 없다. 사용자 저장 경로는 `getUserSettings/updateUserSettings`와 User.settingsRevision/UserSettings.locale다. 같은 계정의 다른 설치는 API를 다시 읽어 저장값을 얻을 수 있지만 현재 실시간 설정 broadcast 계약은 없다. `Q-079`(테마 소유·동기화)를 해결한 뒤 필요한 변경만 정한다.

목록 view는 `MINE|REQUESTED|HOUSEHOLD`, bucket은 `OVERDUE|TODAY|UPCOMING|ARCHIVED`다. occurrence에는 state/revision/allowedActions가 있으며 UI가 임의의 새 action을 만들지 않는다. 현재 six action은 COMPLETE/UNDO_COMPLETE/SKIP/APPROVE/REJECT/WITHDRAW_VERIFICATION이다.

## Native·운영 내부 API

`src/web/device.ts`의 NotifyDevice port는 status/authSnapshot/bind/signIn/completeSession/clearSession/endSession/takeReminder/request/openSettings/locale와 capability/reminder/auth event를 제공한다. native request는 authRef와 epoch/generation/revision을 검증하며 WebView에 cookie/token 저장 책임을 넘기지 않는다. theme 전용 port는 없다.

`operations/socket.ts`는 보호된 Unix socket의 `/status`, `/backup`을 제공한다. release-control CLI는 plan/stage/publish/begin/resume/status/verify/cleanup/recover 및 seal 준비를 처리한다. 이것은 공개 HTTP API와 다른 운영 경계이며 이번에 실행하지 않았다. 세부 구조는 [component-inventory.md](component-inventory.md)를 따른다.
