---
layout: review
title: "코드 구조"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/code-structure.md"
permalink: "/reviews/261209-theme-presets-settings/reverse-engineering/20261209-030049519029/03-code-structure/"
---

# 코드 구조

## 패키지와 빌드

루트 `package.json`의 private ESM `notify-me@0.1.0`이 TypeScript 서버·웹·테스트를 소유한다. `tsconfig.json`은 strict NodeNext/ES2023/React JSX와 decorator metadata를 사용한다. 서버는 `tsconfig.build.json`으로 `dist/server`, Vite는 `dist/web`을 만든다. Prisma generate는 `src/server/generated`를 생성하므로 조사에서 제외했다.

Android Gradle app과 included Kotlin JVM `android/schedule-core`가 별도 native build 경계다. Gradle wrapper/Capacitor 생성 glue는 제품 도메인으로 해석하지 않는다.

## 소스 분류

| 영역 | 분류·역할 | 주요 파일 |
|---|---|---|
| 서버 진입·구성 | Configuration/Controller/Middleware | `main.ts`, `config.ts`, `http.ts`, `errors.ts` |
| 신원·온보딩 | Service/Adapter | `auth.ts`, `provider.ts`, `admin-onboarding.ts`, `bootstrap-admin.ts` |
| 가구·설정 | Repository/Validator | `households.ts`, `household-rules.ts`, `settings.ts`, `household-runtime.ts` |
| 업무 | Service/Model/Validator | `work-service.ts`, `work-input.ts`, `occurrence-actions.ts`, `recurrence.ts`, `reminders.ts`, `time.ts` |
| 업무 조회·저장 | Repository/Query | `repository.ts`, `work-queries.ts`, `work-storage.ts`, `work-effects.ts`, `work-scheduling.ts` |
| 설치·전달 | Repository/Service/Adapter | `installations.ts`, `installation-input.ts`, `installation-plans.ts`, `notification-outbox.ts` |
| 영속·운영 | Repository/Utility/CLI | `storage.ts`, `delete-journal.ts`, `operations-cli.ts`, `operations/` |
| 웹 | UI/Presentation/Transport | `App.tsx`, `Settings.tsx`, `InstallationSettings.tsx`, `work-pages.tsx`, `work-form.tsx`, `client.ts`, `device.ts` |
| 웹 공통 | Static/Utility | `styles.css`, `messages.ts`, `work-messages.ts`, `api-error.ts`, `main.tsx` |
| 인증 조정 | Service/Adapter | `auth-coordinator.ts`, `browser-auth-state.ts`, `sdk-auth-storage.ts`, `persistent-auth-client.ts`, `native-auth-state.ts` |
| Android | Adapter/Service/Model | `NotifyDevicePlugin.kt`, `NativeApi.kt`, `NativeAuthLifecycle.kt`, `ProtectedState.kt`, `DeviceSchedule.kt`, `DeviceNotifications.kt`, `ScheduleReceiver.kt`, `LaunchEvidence.kt`, `MainActivity.java` |
| Native 순수 규칙 | Model/Service | `ScheduleRules.kt`, `ScheduleState.kt`, `ScheduleSafety.kt` |
| DB | Model/Migration | `prisma/schema.prisma`, 6개 migration 디렉터리 |
| 운영 도구 | CLI/Utility/Configuration | `deploy/ds030/`, `deploy/u1/`, `deploy/u5/`, `scripts/` |
| 검증 | Test | `tests/u1`~`u5`, `tests/ds030`, `tests/e2e`, Android JVM 테스트 |

서버·웹 표의 파일은 각각 `src/server/`, `src/web/` 기준이다. 전체 컴포넌트의 책임·의존성은 [component-inventory.md](component-inventory.md)에 한 번만 관리한다.

## 코드 관례와 중요한 연결

- TypeScript ESM import는 로컬 `.js` 확장자, API DTO는 구조화된 code와 UTC instant/IANA zone을 사용한다.
- Controller가 인증·파싱을 맡고 transaction/revision/idempotency는 소유 repository/service가 처리한다.
- UI는 locale resource와 semantic HTML을 사용한다. 상태 SVG는 `currentColor`를 사용하므로 프리셋별 상태 표현은 배지의 색뿐 아니라 라벨/모양도 보존해야 한다.
- `Settings.tsx`는 App의 type을 type-only import한다. `client.ts`↔persistent client의 type 참조도 runtime cycle로 단정하지 않는다. `work-effects`는 WorkService를 소비하지만 조립은 HTTP 경계다. 전체 cycle 분석 도구를 실행하지 않았다.
- `App.tsx` 764줄, `http.ts` 504줄은 조정 책임이 큰 파일이다. 테마 작업을 이유로 인증/업무 전체 재구성을 포함하지 않는다.

## 제외와 분석 한계

빌드·의존물·live DB·credentials·AI-DLC install/workspace는 앱 코드 inventory에 포함하지 않았다. 역사 문서/이미지와 반복되는 테스트의 모든 본문을 줄 단위로 검토하지 않았으며 실제 읽기 깊이는 durable `developer-scan.md`에 기록한다. 이는 정적 구조 분석이고 코드 실행·정확성 증명이 아니다.
