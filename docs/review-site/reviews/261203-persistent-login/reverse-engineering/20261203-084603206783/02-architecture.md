---
layout: review
title: "아키텍처 분석"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/architecture.md"
permalink: "/reviews/261203-persistent-login/reverse-engineering/20261203-084603206783/02-architecture/"
---

# 아키텍처 분석

2026-12-03T08:43:15Z 새 exact-file snapshot 뒤 웹 App/client·서버 auth/provider/HTTP·Android API/보호 저장을 다시 읽었다. 아래 상호작용은 같은 현재 소스의 정적 흐름이며 설계 변경은 아니다. Mermaid 선언·참여자·연결과 텍스트 설명도 다시 검토했다.

## 시스템 개요

공유 React SPA와 NestJS API가 SQLite의 내부 사용자·세션·가구 상태를 사용한다. Android는 공유 UI 뒤의 native bridge가 Firebase identity와 보호 cookie를 소유한다. 이번 조사는 로그인 관련 소스에 한정했으며 운영 호스트·프록시·DB에는 접근하지 않았다.

## 아키텍처 스타일

단일 Node 런타임이 API와 작업을 관리한다. Firebase Admin과 Google Auth Library는 서버의 인증 제공자 경계를 구현하고, Prisma adapter는 SQLite에 접근한다. Android 네이티브 어댑터와 알림·동기화 흐름은 이전 설계의 구분을 보존한다.

## 구성요소 관계

```mermaid
flowchart LR
    W["공유 React UI"] --> C["Web client"]
    W --> N["Android bridge"]
    C --> F["Firebase Web SDK"]
    C --> A["NestJS API"]
    N --> K["Firebase Android 및 Keystore"]
    N --> A
    A --> P["IdentityProvider"]
    A --> D[("SQLite")]
```

텍스트 설명: 웹은 Firebase SDK 상태와 HttpOnly cookie를 함께 사용한다. Android에서는 native가 Firebase 상태·보호 cookie를 관리하고 API 요청을 대신 수행한다. 서버는 provider identity와 저장 세션을 모두 검사한다. 다이어그램은 선언된 노드·flowchart 연결과 인용 label 구문을 검토했다.

## 데이터 흐름

- 웹 일반 로그인은 5분 challenge→Google nonce proof→Firebase credential 교환→서버 issue→`GET /me`→활성 세션 순서다. 현재 Web SDK는 `inMemoryPersistence`이며 App은 웹 config 조회 뒤 자동 restore를 하지 않는다.
- Android App은 native signedIn 신호가 있으면 수동 signIn을 생략하고 `/me`로 세션을 활성화한다. native signedIn 자체는 cookie 존재와 currentUser만 확인하므로 서버 검증이 최종 권위다.
- 서버는 nonce/Google subject/최근 authTime과 로그인 proof의 고유성을 검사한다. 이후 매 principal 검증에서 issuer/subject/authTime·세션 만료/종료·사용자 활성 상태를 확인한다. household 권한은 업무 경계와 `/me`의 활성 membership으로 연결된다.
- 최초 관리자 후보는 일반 세션이 아닌 별도 cookie·10분 자격이다. 확인 후 `createSession`을 호출한다. 현재 일반 세션은 12시간이며 D-109의 30일 정책은 아직 구현되지 않았다.

## 문서상 설계 결정

`D-024` Google/Firebase와 내부 사용자 분리, `D-052` 공유 UI와 플랫폼 중립 경계, `D-053` SQLite, `D-054` React Router/Vite, `D-055` NestJS, `D-056` Prisma를 유지한다. 현재 최초 설정은 `D-099`, 이번 범위는 `D-109`를 기준으로 한다. 과거 `D-074` CLI 초기 등록은 이력이며 모바일 setup가 없다는 과거 분석은 갱신했다.

## Interaction Diagrams

### 웹 수동 로그인과 현재 재방문 경계

```mermaid
sequenceDiagram
    participant W as 웹 UI
    participant F as Firebase Web SDK
    participant A as API
    participant D as SQLite
    W->>A: challenge 발급
    A-->>W: nonce 및 challenge cookie
    W->>F: Google proof로 credential 교환
    F-->>W: 사용자 ID token
    W->>A: token 및 Google proof 및 cookie
    A->>D: challenge 소비 및 12시간 session 저장
    A-->>W: 일반 session cookie
    W->>A: token 및 cookie로 me 조회
    Note over W,F: 현재 메모리 상태는 재실행 때 소실되고 웹 restore 호출은 없다
```

텍스트 설명: 앱 cookie가 브라우저에 남아도 Firebase bearer와 자동 활성화 경로가 없어 일반 웹 재방문 복원이 완성되지 않는다. 이는 소스 근거이며 실제 기기 재현 결과가 아니다. sequenceDiagram의 참여자와 메시지·Note 구문을 검토했다.

### Android 재실행과 로그아웃

```mermaid
sequenceDiagram
    participant W as 공유 UI
    participant N as NativeApi 및 ProtectedState
    participant A as API
    W->>N: status 조회
    N-->>W: currentUser와 cookie 존재로 signedIn 응답
    W->>N: me 요청
    N->>A: Firebase ID token 및 보호 cookie
    A-->>N: 검증된 profile 또는 거부
    N-->>W: 응답
    W->>N: 현재 session DELETE
    N->>A: 서버 session 종료 요청
    N->>N: finally에서 schedule signOut 및 보호 자격 정리
```

텍스트 설명: Android는 이미 자동 복원을 시도한다. 서버 검증과 native 정리는 WebView의 localStorage와 분리돼 있다. 이 다이어그램은 사용자 실기기 검증을 뜻하지 않는다. 참여자와 순차 메시지 구문을 검토했다.

## 이전 조사에서 보존한 운영·알림 참고

이전 모바일 접속 가이드의 HTTPS 종단은 Tailscale Serve이며, Caddy는 loopback에서 정적 파일을 제공하고 API를 loopback NestJS로 전달한다. 실제 운영 설정은 이번에 확인하지 않았다.

관리형 운영 기동은 활성화 증거·DB 세대·삭제 원장 확인과 발행을 마친 뒤 HTTP 응답과 작업을 허용한다. 복구는 별도의 후보 DB에서 재연산한 상태로 전환한다. 리마인더와 설정의 기존 데이터 흐름은 활성 가구 멤버십과 대상 가구 경계를 사용한다.

이전 Reminder 상호작용: 서버가 Reminder와 회차를 저장한 뒤 대상 설치에 동기화 신호를 보낸다. 설치는 최신 상태를 다시 가져와 로컬 Trigger를 맞춘다. FCM 자체를 사용자 표시 알림으로 사용하지 않는다.

이전 Android 장소 알림 상호작용: geofence event는 네트워크 응답을 기다리지 않고 로컬 알림으로 이어진다. 실제 OS 감지 시각에 대한 고정 SLA는 문서화되어 있지 않다. 위 운영·업무·geofence 상세는 이번에 재검증하지 않은 보존 내용이다.

## 개선 및 검증 기회

복원되는 SDK 사용자와 서버 cookie의 identity/authTime 일치, 30일 상한과 기존 세션 호환, transient 통신 실패 대 401, logout 실패와 초대·후보 재인증을 기능·보안 설계에서 다룬다. 실제 Android 재실행·OS 알림 동작과 보호 저장 복구는 별도 기기 검증 범위다.
