---
layout: review
title: "기술 스택"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/technology-stack.md"
permalink: "/reviews/261203-persistent-login/reverse-engineering/20261203-084603206783/06-technology-stack/"
---

# 기술 스택

2026-12-03T08:43:15Z 새 exact-file snapshot 뒤 package manifest와 lock의 직접 의존 항목, Vitest/Playwright 설정을 다시 대조했다. 선언·고정 버전과 실제 설치/실행 결과를 구분하며 버전 표의 결론은 같다.

## 현재 선언·잠금 파일에서 확인한 항목

| 영역 | 선언 | lock 확인 | 역할 |
|---|---|---|---|
| 런타임·언어 | Node `>=24.0.0`, TS `~5.9.3` | TS `5.9.3` | TypeScript ESM·SQLite |
| 공유 UI | React `^19.0.0`, Router `7.18.5`, Vite `^8.0.0` | React `19.3.1`, Vite `8.3.8` | 브라우저/앱 공유 SPA |
| API | NestJS `11.2.10` | `11.2.10` | Express adapter 기반 API |
| 저장 | Prisma/SQLite adapter `7.10.1` | Prisma client `7.10.1` | SQLite 접근 |
| 인증 | Firebase Web `^12.0.0` | `12.19.0` | 웹 identity 상태 |
| 서버 인증 | Firebase Admin `^13.0.0`, Google Auth `^10.0.0` | `13.10.0`, `10.9.1` | 서버 proof·회수 검증 |
| 앱 bridge | Capacitor `8.6.2` | `8.6.2` | native 경계 |
| 테스트 | Vitest `4.1.12`, Playwright `^1.60.0` | Vitest 고정 | unit/API/UI·Chromium |

이 표는 패키지 메타데이터이지 새 설치·실제 서비스 바이너리 검증 결과가 아니다. Android 소스에서 FirebaseAuth, AndroidKeyStore AES/GCM, OkHttp, CredentialManager, Kotlin coroutine 의존을 확인했으나 Gradle의 고정 버전은 snapshot 밖이어서 재확인하지 않았다. 새로운 패키지를 설치하거나 버전을 추천하지 않았다.

## 런타임 경계

Pi에서는 Node가 Nest API와 작업을 실행하고 SQLite를 사용한다. Android 인증 요청은 native OkHttp가 HTTPS로 수행하며 WebView의 프로세스 cookie 저장소를 사용하지 않는다. 브라우저는 같은 출처 cookie와 Firebase bearer를 함께 사용한다.

## 이전 조사에서 보존한 운영 스택

systemd/journald, Caddy, Tailscale Serve가 프로세스와 모바일 HTTPS 경계를 담당한다는 기존 조사 내용은 유지한다. Caddy는 정적 SPA와 API 프록시를 제공한다. FCM은 변경 동기화 신호에 사용한다는 이전 설계도 보존한다. 실제 운영 설치와 Android OS 기능 검증은 이번 조사에 포함하지 않았다.
