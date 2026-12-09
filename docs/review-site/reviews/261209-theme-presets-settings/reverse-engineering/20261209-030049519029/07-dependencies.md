---
layout: review
title: "의존 관계"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/dependencies.md"
permalink: "/reviews/261209-theme-presets-settings/reverse-engineering/20261209-030049519029/07-dependencies/"
---

# 의존 관계

## 외부 경계

버전 inventory는 [technology-stack.md](technology-stack.md)에 둔다. 앱은 Firebase/Google 신원 검증과 FCM에 의존하지만 household 역할은 로컬 DB가 결정한다. Android는 Google Play Services·OS alarm/geofence/notification/permission, Capacitor bridge에 의존한다. SQLite/Prisma는 서버 영속 계층이고 Caddy/systemd는 호스트 ingress/supervisor 경계다. 새로운 테마 runtime dependency는 현재 없다.

`client.ts`의 Firebase LOCAL 저장 adapter는 SDK 내부 Persistence 메서드에 의존한다. 코드가 unsupported shape를 fail-closed 처리하며 `tests/u1/sdk-auth-contract.test.ts`가 별도로 존재한다. 테마 변경에서 이 인증 경계를 불필요하게 수정하지 않는다.

## 내부 의존 adjacency

| 소비자 | 직접 의존·목적 |
|---|---|
| main | config, storage, createApp, operations runtime/setup authority, invite cleanup |
| http/createApp | SessionService, HouseholdRepository, WorkService, InstallationRepository, validators, query, outbox·maintenance |
| auth | IdentityProvider, Prisma, onboarding, repository prismaCode |
| households | Prisma, requireMember, transaction/idempotency helper, injected HouseholdEffects |
| settings | household types/defaults, revision/input validator, time zone validator |
| WorkService | repository DTO/permission, occurrence policy, recurrence/scheduling, work-storage, DeleteJournal, injected plan port |
| work-effects | WorkService/loadWork, schedule plan port, audit/feed; household removal/radius 변경을 업무에 적용 |
| repository/work-queries | Prisma typed/raw SQL, membership, occurrence actions, effective schedule/DTO |
| installations | Prisma, crypto token, installation-plans, membership/session; plan participant 구현 |
| notification-outbox | Prisma leases, recoverToken, SignalSender/Firebase messaging |
| operations | protected files, authority, activation, DeleteJournal, storage/backup/restore, WorkService |
| App | client/auth coordinator, Settings, work pages/form, locale resource, device port |
| Settings | React/router, client types/error, App type-only Session/PageProps, messages |
| work pages/form | session request, shared Settings hooks, client DTO, locale labels, native capacity UI |
| client | browser/native auth state, provider persistence, device bridge, ApiError |
| NotifyDevice | NativeApi, DeviceSchedule/notifications, credential manager, Capacitor |
| Android schedule | ProtectedState, NativeApi, schedule-core, alarms/geofences/WorkManager/FCM |
| isolated build/release scripts | DS-030 files/systemd/transition/import helpers, explicit manifest inputs |

type-only import는 runtime cycle로 단정하지 않았다. 정적 관계를 읽었지만 전역 cycle detector나 번들 분석은 실행하지 않았다.

## 테마 변경의 잠재 영향면

CSS 의미별 역할과 root 적용 → App 인증/계정·설정 읽기 생명주기 → Settings UI/locale labels가 최소 표현 경계다. 저장 소유를 USER로 선택할 경우에만 Preferences/server settings validator/catalog/HouseholdRepository/Prisma migration 및 관련 tests까지 이어진다. INSTALLATION/HOUSEHOLD를 선택하면 소유·권한·동기화 영향면이 달라진다. 이 분기는 `Q-079`의 미결정이며 조사 결과를 승인된 선택으로 해석하지 않는다.

Native app의 WebView는 공유 CSS를 소비하지만 OS splash·system bars·알림 channel 디자인은 별도다. 테마를 native 예약 데이터, reminder state, auth journal, FCM payload에 섞는 의존은 확인되지 않으며 자동 추가하지 않는다.

`D-118`(삭제 버튼 표현/배치)의 위험 색·focus·아래 확장 확인과 `DS-027`(상태 배지/버튼 구별), `DS-019`(폭별 보기 선택), ko/en 긴 문구의 스타일 회귀를 함께 고려한다. 운영 고정 릴리스 교체는 제품 변경과 다른 승인·검증 경계다.
