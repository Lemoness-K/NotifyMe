---
layout: review
title: "API 문서"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/api-documentation.md"
permalink: "/reviews/261203-persistent-login/reverse-engineering/20261203-084603206783/04-api-documentation/"
---

# API 문서

2026-12-03T08:43:15Z 새 exact-file snapshot 뒤 HTTP의 challenge/session/setup/me/logout, native bridge 요청/오류 전달을 다시 대조했다. cookie의 속성과 만료·identity/authTime 확인은 현재 코드 근거이며 별도 복원 API는 여전히 없다.

## 현재 로그인·복원·최초 관리자 경로

`src/server/http.ts`의 `/api/v1` 경로를 정적으로 확인했다. cookie는 `Secure`, `HttpOnly`, `SameSite=Strict`, `Path=/`이며 만료 시각을 명시한다. 복원 전용 신규 HTTP API는 현재 없다.

| 경로 | 입력·인증 | 결과·경계 |
|---|---|---|
| `GET /client-config` | 로그인 전 조회 | 합성 모드 또는 공개 Google/Firebase SDK 설정 |
| `POST /sessions/challenges` | 동일 출처 요청 | nonce·issuedAt, 5분 챌린지 cookie |
| `POST /sessions` | Firebase Bearer, Google token, 챌린지 cookie, 선택 `setup: true` | 일반 opaque 세션 cookie+expiresAt 또는 별도 setup cookie+표시 계정/만료 |
| `GET /me` | Firebase Bearer+일반 세션 cookie | 내부 사용자 ID와 활성 가구 소속·역할·시간대, 소속 없으면 가구 필드 생략 |
| `GET /setup/candidate` | Firebase Bearer+setup cookie | 해당 후보의 계정·만료 |
| `POST /setup/confirm` | Firebase Bearer+setup cookie | 명시적 최초 가구/ADMIN 확정 후 일반 세션 cookie |
| `DELETE /setup/candidate` | Firebase Bearer+setup cookie | 후보 취소, setup cookie 삭제, 204 |
| `DELETE /sessions/current` | Firebase Bearer+일반 세션 cookie+멱등 키 | 현재 세션과 연결 installation 종료, cookie 삭제, 204 |

앱 세션은 issuer/subject/authTime·유효 사용자·만료·endedAt를 다시 확인한다. 자격 거부는 401, 공급자 일시 장애는 503이다. setup 후보 예약 수명은 10분이며 D-109의 일반 로그인 30일과 구분한다.

## 초대·가구 API의 기존 경계

| 경로 | 입력·인증 | 결과·접근 경계 |
|---|---|---|
| `POST /invitations/accept` | 코드, 검증된 Google/Firebase 이메일, 멱등 키 | 가입 가능 여부 검증 및 구성원 등록. 로그인 전 호출하며 이후 일반 세션을 발급 |
| `GET/POST /households/:householdId/invitations` 및 `DELETE /households/:householdId/invitations/:invitationId` | 세션, 가구·역할 확인 | 초대 조회·발행·회수 |
| `GET/POST /households/:householdId/reminders` | 세션, 가구 소속, POST 멱등 키 | 목록 또는 생성 결과 |

위 표의 가구 업무 구현은 이전 조사 경계를 보존한 참고다. `/me`와 인증 연결 외의 모든 업무 API를 이번에 재조사하지 않았다.

## Android 내부 API

`status()`의 signedIn은 Firebase currentUser와 보호 cookie 존재 신호다. `request()`는 allowlist의 상대 API 경로·동사만 받고 native가 bearer+cookie를 붙인다. WebView에는 `/sessions` 직접 발급·native sync/events 등 내부 경로를 허용하지 않는다. 인증 실패와 일반 예외는 `ApiFailure` 및 bridge 안전 오류로 전달된다.

## 이전 설계의 다른 API 경계

회차 처리·이력, 설정, 기기 등록·동기화, outbox 및 작업 임대·재시도를 기존 문서에서 정의한다. `GET /internal/health`는 직접 접속용 내부 경로이며 Caddy 예제에서 404로 차단한다는 이전 조사 내용은 보존하지만 실제 프록시를 이번에 검증하지 않았다.

상태 변경은 정확한 요청 출처와 크기 제한을 적용한다. 오류는 코드와 요청 ID를 반환한다. 초대와 관리 작업에는 별도 요청 제한이 적용된다는 기존 분석은 후속 구현·배포 확인의 참고다.

## 외부 서비스 경계

Google Identity Services, Firebase Authentication과 서버 SDK가 로그인 증명을 제공·검증한다. FCM은 Android 변경 동기화의 기존 외부 경계다.
