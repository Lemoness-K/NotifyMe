---
layout: review
title: "코드 구조 분석"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/code-structure.md"
permalink: "/reviews/261203-persistent-login/reverse-engineering/20261203-084603206783/03-code-structure/"
---

# 코드 구조 분석

2026-12-03T08:43:15Z 새 exact-file snapshot 뒤 인증23파일의 관련 import·호출·모델·검증 구간을 다시 대조했다. 아래 의존 방향과 과거 범위의 분리는 그대로 유지된다.

## 이번에 확인한 인증 구조

| 경로 | 분류 | 역할 |
|---|---|---|
| `src/server/auth.ts` | 인증 서비스 | challenge·proof·opaque 세션 발급/검증/종료 |
| `src/server/provider.ts` | 제공자 adapter | Firebase 회수 확인·Google proof 검증·합성 provider |
| `src/server/http.ts` | HTTP 경계 | bearer/cookie·안전 오류·로그인/setup/me/종료 경로 |
| `src/server/admin-onboarding.ts` | 온보딩 서비스 | 별도 후보·확인·취소·주기 권위·일반 세션 전환 |
| `src/server/config.ts`, `storage.ts` | 구성·저장소 | loopback/HTTPS·test/target 구분·SQLite 생성 |
| `src/web/client.ts`, `device.ts`, `App.tsx` | 클라이언트·bridge·UI | 수동 로그인·native restore·세션과 화면 상태 |
| `android/app/src/main/java/app/notifyme/client/NativeApi.kt` | API adapter | Firebase 사용자·보호 cookie·HTTPS·allowlist |
| `ProtectedState.kt`, `NotifyDevicePlugin.kt` | 저장·bridge | Keystore 암호화·로컬 WebView 제한 |
| `DeviceSchedule.kt`의 인증 관련 구간 | native 조정 | scope·logout·401/회수 후 정리 |
| `prisma/schema.prisma` 인증 관련 모델 | 데이터 모델 | identity·세션·membership·setup 경계 |
| `tests/u1/`, `tests/e2e/u1/`, Android `NativeApiTest.kt` | 테스트 | 인증·온보딩·UI·bridge의 관련 검증 위치 |

## 소스 분류 및 의존성

`App` → `client` → Firebase Web SDK 또는 `device` bridge. Android bridge → `NativeApi` → Firebase Android/HTTPS 및 `ProtectedState`. `NativeApi`는 자격 원문을 공유 UI에 반환하지 않는다. 서버 HTTP → `SessionService` → `IdentityProvider`/Prisma. `FirstAdminOnboarding` ↔ `auth.ts`의 공통 생성 함수 경계는 type-only import와 runtime import가 구분돼 있다. 저장소는 Prisma SQLite adapter를 사용한다.

`Session`은 digest/userId/issuer/subject/authTime/expiresAt/endedAt를 보존한다. `AuthIdentity`는 issuer+subject를 내부 사용자와 연결한다. Membership는 가구와 사용자를 분리하고 active로 접근을 제어한다. 클라이언트의 signedIn 신호나 내부 User ID 자체는 인증 자격이 아니다.

## 이전 구조 분석의 보존 내용

`docs/`는 마스터 설계, 요구사항, 도메인·아키텍처, 설정·알림, 보안·운영, 수용 기준·추적표, ADR·인터뷰를 구분한다.

이전 조사 구조: `bootstrap-admin.ts` → `config.ts` / `storage.ts` / `auth.ts`. `main.ts` → Nest 앱·저장소·관리형 운영. 운영 복원은 `activation.ts`·삭제 원장·백업 및 저장소를 사용한다. `prisma/migrations/`는 로컬·복구 SQL 경로, `deploy/u1/`, `deploy/u5/`, `docs/u1-local-run.md`는 Caddy·systemd·운영/복구 절차를 제공한다. 해당 파일은 이번에 다시 깊게 읽지 않았다.

Identity/Household, Reminder/Occurrence/Recurrence, Settings, Sync/Notification, Persistence, Web UI, Android adapters, Runtime/Operations 구분은 이전 설계에서 가져왔다. Android의 이번 인증 구간 외 알림 도메인 세부 의존성 및 전체 순환 참조는 조사 범위가 아니다.
