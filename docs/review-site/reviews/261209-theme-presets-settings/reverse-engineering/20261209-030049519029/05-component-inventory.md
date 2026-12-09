---
layout: review
title: "컴포넌트 목록"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/component-inventory.md"
permalink: "/reviews/261209-theme-presets-settings/reverse-engineering/20261209-030049519029/05-component-inventory/"
---

# 컴포넌트 목록

각 H2 이름은 Scope of Analysis의 component 식별자로 사용한다. 신규 테마 컴포넌트는 아직 없다.

## Shared Web UI

`src/web/App.tsx`는 인증 복원/종료·프로필·선호·라우팅·목록/생성을 조정한다. `Settings.tsx`는 개인/가구/초대/구성원 UI와 useRead/useWrite, `InstallationSettings.tsx`는 OS capability와 위치 용량 조정 UI를 맡는다. `work-pages.tsx`는 상세/편집/회차/이력, `work-form.tsx`는 입력 옵션과 WorkBadge를 제공한다. React Router, client transport, locale resource, 단일 `styles.css`에 의존한다. semantic 상태 배지와 관리 마지막 danger 버튼 및 아래 alertdialog를 보존한다.

## Authentication

서버 `auth.ts`/`provider.ts`/`admin-onboarding.ts`와 웹 인증 조정 파일, Android NativeApi/NativeAuthLifecycle/ProtectedState의 조합이다. Firebase/Google proof와 cookie 세션을 결합한다. 브라우저 LOCAL persistence, logout intent/operation 기록·lock, SDK 저장 gate, native epoch/generation/revision의 참조 검사를 분리한다. theme 저장에 인증 저장 journal을 재활용하는 구현은 없다.

## Household and Settings

`households.ts`, `household-rules.ts`, `settings.ts`, `household-runtime.ts`가 구성원/초대/설정·관리 제한·정리를 제공한다. User/Household의 별도 settingsRevision, UserSettings.locale, User.timeZone과 HouseholdSettings의 typed 필드를 소유한다. catalog는 11개 metadata 선언이며 theme는 없다. prisma/IdentityProvider/WorkEffects를 소비한다. `Q-079`의 테마 소유·동기화를 결정하지 않는다.

## Reminder Work

WorkService와 work-input/storage/queries/effects/scheduling, repository, recurrence, occurrence-actions, time/reminders가 요청자·담당자·트리거·반복·완료·검증·보관·삭제를 제공한다. Household membership, revision/idempotency, SQLite transaction, InstallationPlanParticipant와 DeleteJournal에 의존한다. Reminder lifecycle과 occurrence state, UTC와 IANA zone을 분리한다.

## Installation and Notifications

InstallationRepository와 installation-input/plans, notification-outbox가 사용자 소유 설치, 가구별 scope/epoch/revision, 계획 full/delta, 위치 exclusion/event, 암호화 push token, FCM outbox claim/retry/expiry를 제공한다. 업무 transaction의 plan participant로 동작한다. Android가 받는 FCM payload는 신호이며 재조회가 기준이다. UI theme preference를 동기화하는 채널은 현재 없다.

## Android Platform

Capacitor MainActivity/NotifyDevice bridge, NativeApi/보호 저장, DeviceSchedule/DeviceNotifications/receiver/work manager/FCM service가 native 인증·시간 알람·위치 지오펜스·OS 권한/설정·재부팅 복구를 제공한다. 순수 Kotlin schedule-core는 시간 만료·중복·scope 교체·장소 전이·강제 종료/권한 증거 규칙을 제공한다. shared web CSS, native AppTheme/splash, OS notification channel은 서로 다른 표현 경계다. 실제 기기 검증은 이번 조사에서 수행하지 않았다.

## Persistence and Recovery

Prisma schema/migrations·storage와 DeleteJournal, operations/activation/authority/archive/backup/deletion-proof/files/reporting/restore/runtime/settings/setup-authority/socket 및 operations-cli가 SQLite WAL, 삭제 증거·권위 경계, AES-GCM backup, 만료 정리, 복구 활성화와 Unix socket 운영을 제공한다. 환경·키·DB는 코드 사본 밖에 두며 이번 조사는 실제 값을 열지 않았다.

## Release Tooling

`deploy/ds030/release-control.mjs`와 lib/files/import/systemd/transition/preparation-health/rehearsal, templates, 독립 검증/리허설 scripts가 입력 hash·manifest·보호 staging·고정 publish·단조 시간 후보/복구를 처리한다. deploy/u1/u5는 Caddy/systemd와 백업/관측 예시다. `scripts/publish_aidlc_review.py`와 review-site/workflows는 공개 검토 산출물 게시 경계이며 제품 runtime이 아니다. 설치 도구와 저장소 소스는 구분한다.

## Verification Harness

Vitest u1~u5의 규칙/HTTP/Prisma/웹 tests, Playwright u1~u4의 합성 브라우저 흐름, Node test DS-030, Android app 및 schedule-core의 JVM tests와 GitHub application/Android workflow다. synthetic fixture·임시 SQLite·fake provider/clock를 사용하고 운영 DB를 대상으로 하지 않는 구조를 확인했다. 설정 validator·개인 설정 UI·D-118 배치 assertions를 대표적으로 읽었으며 현재 통과율/coverage를 재측정하지 않았다.
