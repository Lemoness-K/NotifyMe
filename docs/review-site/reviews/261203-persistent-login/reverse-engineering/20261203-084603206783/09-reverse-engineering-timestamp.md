---
layout: review
title: "Reverse Engineering Timestamp"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/reverse-engineering-timestamp.md"
permalink: "/reviews/261203-persistent-login/reverse-engineering/20261203-084603206783/09-reverse-engineering-timestamp/"
---

# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-03T08:43:15Z
- Commit: 63acbc1ebd82a58862fefd55f28f7005def0409d
- 표시 시간대: Asia/Seoul. 날짜·서버 저장 기준: UTC.
- 새 exact-file23경로 snapshot 이후 해당 인증 관련 구간을 다시 읽고 후보9개를 갱신했다. source snapshot은 `git:7747074fe416785435456258e1d8b43d81e34646`, store generation은 `sha256:f2cc819eddca31ee0c1fafb5fbd43ab792f8ac51c74f53e42a03073ba4924899`다.
- STALE 기존 저장소를 로그인 관련 집중 조사로 병합했다. 이전의 운영·기동·알림 영역 서술은 재검증되지 않은 참고로 보존했다.
- source 파일의 인증 관련 구간을 읽은 범위이며 파일 전체의 모든 동작을 실행 검증한 뜻이 아니다. 자세한 읽기 범위는 현재 작업 `inception/reverse-engineering/developer-scan.md`에 기록했다.
- 테스트·build·운영 호스트 접근은 수행하지 않았다. D-109의 최대30일 정책은 승인된 목표이며 현재 코드는12시간이다.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: persistent-login
fingerprint: 7747074fe416785435456258e1d8b43d81e34646
analyzed:
  paths:
    - src/server/auth.ts
    - src/server/http.ts
    - src/server/provider.ts
    - src/server/config.ts
    - src/server/admin-onboarding.ts
    - src/server/storage.ts
    - src/web/client.ts
    - src/web/device.ts
    - src/web/App.tsx
    - android/app/src/main/java/app/notifyme/client/NativeApi.kt
    - android/app/src/main/java/app/notifyme/client/ProtectedState.kt
    - android/app/src/main/java/app/notifyme/client/NotifyDevicePlugin.kt
    - android/app/src/main/java/app/notifyme/client/DeviceSchedule.kt
    - android/app/src/main/AndroidManifest.xml
    - android/app/src/test/java/app/notifyme/client/NativeApiTest.kt
    - prisma/schema.prisma
    - tests/u1/auth-session.test.ts
    - tests/u1/fixtures.ts
    - tests/u1/web.test.ts
    - package.json
    - package-lock.json
    - vitest.config.ts
    - playwright.config.ts
  components:
    - 공유 Web UI
    - 서버 인증과 최초 설정
    - Android 인증과 보호 저장
    - 인증 저장과 HTTP 경계
    - 인증 검증 수단
    - Prisma 저장소 및 SQLite
shallow:
  paths:
    - AGENT.md
    - src/server/bootstrap-admin.ts
    - src/server/main.ts
    - src/server/operations/activation.ts
    - src/server/operations/restore.ts
    - src/server/operations/runtime.ts
    - src/server/households.ts
    - src/server/operations-cli.ts
    - src/web/messages.ts
    - prisma/migrations/202611180001_u1/migration.sql
    - deploy/u1/Caddyfile.example
    - deploy/u5/README.md
    - docs/u1-local-run.md
    - docs/00-master-design.md
    - docs/01-product-requirements.md
    - docs/02-domain-and-data-design.md
    - docs/03-system-architecture.md
    - docs/04-notification-and-scheduling.md
    - docs/05-settings-and-feature-configuration.md
    - docs/06-deployment-and-operations.md
    - docs/07-security-and-privacy.md
    - docs/08-test-strategy.md
    - docs/09-feature-design-coverage-and-backlog.md
    - docs/decision-register.md
    - docs/designs/task-history-and-archive-screens.md
    - docs/interviews/2026-11-16-session-08.md
    - docs/decisions/ADR-022-react-router-vite-spa.md
    - docs/decisions/ADR-023-nestjs-api-framework.md
    - docs/decisions/ADR-024-prisma-orm-sqlite-access.md
    - docs/decisions/ADR-025-caddy-ddns-https-ingress.md
    - docs/decisions/ADR-036-account-and-household-closure.md
    - docs/decisions/ADR-038-systemd-rpi-service-management.md
    - docs/decisions/
    - docs/interviews/
    - tests/e2e/u1/core-flow.spec.ts
    - tests/u1/http.test.ts
    - tests/u1/provider.test.ts
    - tests/u1/web-interactions.test.tsx
    - tests/u1/mobile-admin-onboarding.test.ts
    - tests/u1/mobile-admin-onboarding-web.test.tsx
    - tests/u2/http.test.ts
    - tests/u2/repository.test.ts
    - tests/u5/backup.test.ts
    - tests/u5/runtime.test.ts
```
