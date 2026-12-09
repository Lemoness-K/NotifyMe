---
layout: review
title: "기술 스택"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/technology-stack.md"
permalink: "/reviews/261209-theme-presets-settings/reverse-engineering/20261209-030049519029/06-technology-stack/"
---

# 기술 스택

## JavaScript·TypeScript

루트 manifest와 lockfile를 정적으로 대조했다. 아래 resolved는 `package-lock.json` 기록이며 이 호스트 설치 버전이나 최신 공개 버전을 조회한 결과가 아니다.

| 기술 | manifest / 확인한 resolved | 용도 |
|---|---|---|
| Node.js | engines >=24.0.0 | ESM API·운영 CLI, node:sqlite |
| TypeScript | ~5.9.3 /5.9.3 | strict NodeNext·ES2023 |
| React / React DOM | ^19.0.0 /19.3.1 | 공유 SPA |
| React Router |7.18.5 | BrowserRouter/Routes/Link |
| Vite |^8.0.0 /8.3.8 | dist/web build |
| NestJS common/core/platform-express |11.2.10 | Node HTTP API |
| Prisma/client/adapter-better-sqlite3 |7.10.1 | SQLite ORM/adapter |
| Temporal polyfill |^0.5.1 | IANA/DST·반복 계산 |
| Firebase JS |^12.0.0 /12.19.0 | Google 신원·LOCAL persistence |
| firebase-admin |^13.0.0 /13.10.0 | token 검증·FCM |
| google-auth-library |^10.0.0 /10.9.1 | Google proof 검증 |
| Capacitor core/android/CLI |8.6.2 | native shell/bridge |
| reflect-metadata / rxjs |^0.2.2 / ^7.8.0 | NestJS runtime 기반 |
| Vitest / coverage-v8 |4.1.12 | unit/integration/UI/coverage |
| jsdom |^31.0.1 | 웹 component 환경 |
| Playwright test |^1.60.0 | Chromium E2E |

## Android

Gradle Android plugin8.13.0, Kotlin2.2.20, Google Services plugin4.4.4를 선언한다. app compile/target SDK36·min24, Java/JVM toolchain21과 core library desugaring2.1.5를 사용한다. included `notify-schedule-core:1.0`은 Kotlin JVM target17의 순수 규칙 모듈이다.

주요 app 의존물은 Firebase BoM34.7.0/auth/messaging, Play Services Location21.3.0, AndroidX Credentials1.3.0, googleid1.1.1, WorkManager2.10.1, OkHttp4.12.0, AppCompat1.7.1/WebKit1.14.0이다. JUnit4.13.2·AndroidX JUnit1.3.0·Espresso3.7.0을 선언한다. 실제 SDK/장치/Play Services 동작은 이번 조사에서 검증하지 않았다.

## 운영·표현

RPi ARM64의 Caddy HTTPS/정적 asset/reverse proxy, systemd·journald, SQLite WAL 및 보호 영속 경로를 사용한다. 운영 toolchain의 실제 hash/버전은 설치된 보호 프로파일이 기준이며 이 정적 manifest 목록으로 대체하지 않는다. Python 표준 라이브러리와 git/gh가 review 게시 script의 보조 도구다.

웹은 system-ui/sans-serif와 CSS를 쓰고 UI framework·외부 font/icon 패키지를 사용하지 않는다. WorkBadge는 inline SVG다. 시안 A/B/C 역시 self-contained HTML/CSS/JS이며 서버 연결이나 테마 라이브러리가 없다.
