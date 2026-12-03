---
layout: review
title: "의존성 분석"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/dependencies.md"
permalink: "/reviews/261203-persistent-login/reverse-engineering/20261203-084603206783/07-dependencies/"
---

# 의존성 분석

2026-12-03T08:43:15Z 새 exact-file snapshot 뒤 SDK·서버 provider·native 보호 저장 의존과 setup의 공통 createSession 호출을 다시 확인했다. 수명 변경이 loginProof 보존과 최초 확정 세션에 미치는 연결은 그대로다.

## 외부 패키지 의존성

버전 및 역할은 [기술 스택](technology-stack.md)에 정리했다.

- `src/web/client.ts`는 Google Identity Services로 Google credential을 받고 Firebase Web SDK로 교환한다. 현재 `setPersistence(inMemoryPersistence)`를 명시한다. `App.tsx`의 웹 config 로딩은 자동 인증 복원으로 이어지지 않는다.
- `src/server/provider.ts`는 Firebase Admin의 `verifyIdToken(token, true)`로 회수까지 확인하고, Google Auth Library로 audience·subject·nonce·만료를 검증한다. provider 실패는 401/503으로 분리되며 검증 시간·재시도 예산을 갖는다.
- `src/server/storage.ts`는 Prisma와 better-sqlite3 기반 adapter를 사용한다. 테스트 migration 적용은 Node `node:sqlite` 경로다.
- Android `NativeApi`는 FirebaseAuth·OkHttp, `ProtectedState`는 AndroidKeyStore AES/GCM을 사용한다. Capacitor plugin은 로컬 HTTPS WebView와 API allowlist를 적용한다.
- `src/server/config.ts`는 인증 설정을 분리한다. target API는 loopback과 단일 HTTPS origin을 요구하고 synthetic/emulator 인증을 금지한다. 이번 조사에서 운영 환경 변수나 key를 열지 않았다.

## 내부 의존 방향

Web App → client SDK/bridge → 서버 세션 → 프로필·가구 업무. Android는 native API → 보호 저장 + Firebase 사용자 → 서버 검증 순서다. 수동 로그인과 restore는 identity 상태와 서버 세션이 함께 유효해야 한다.

서버 HTTP → SessionService → provider/Prisma. 온보딩은 FirstAdminOnboarding → setup authority 및 auth 공통 createSession을 사용한다. createSession의 수명을 바꾸면 일반 로그인뿐 아니라 최초 관리자 확정 뒤 발급 세션도 영향을 받는다. loginProof 보존 계산 역시 현재 sessionLifetimeMs를 쓴다.

## 이전 조사에서 보존한 경계

부트스트랩·일반 로그인 → 인증 제공자와 Prisma 저장소. 보호된 API → 활성 사용자·세션 → 가구 역할·소속. 초대 → 검증된 이메일·가구 멤버십 결과 → 일반 로그인. 관리형 기동 → 활성화 파일·DB 세대·권위 원장 검사 → API와 작업 기동.

Caddy 예제는 내부 API 프록시와 정적 웹 배포를 제공한다. 모바일 가이드는 동일 tailnet의 Serve를 앞에 둔다. 운영 경로는 이번에 재검증하지 않았다.

Android SDK/Kotlin은 알람·권한·지오펜스를, FCM은 변경 신호를 담당한다. 인증 관련 native 경계 외의 전이 의존성이나 OS 런타임 검증은 이번 조사 범위가 아니다.
