---
layout: review
title: "구성요소 목록"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/component-inventory.md"
permalink: "/reviews/261203-persistent-login/reverse-engineering/20261203-084603206783/05-component-inventory/"
---

# 구성요소 목록

2026-12-03T08:43:15Z 새 exact-file snapshot 뒤 Web·서버·Android 인증과 Prisma 모델·관련 테스트 구성요소를 다시 읽었다. 직접 분석한6구성요소와 이전 조사만 남은 운영·업무 영역을 구분한다.

## 공유 Web UI

`src/web/client.ts`가 Google proof와 Firebase Web SDK 로그인, 동일 출처 bearer+cookie API를 연결한다. `App.tsx`는 client config·수동 로그인·native 복원·setup 확인/취소·프로필·세션 종료를 관리한다. 웹 SDK는 메모리 지속성이며 웹 자동 복원은 아직 없다. 인증 실패 401은 화면 데이터·대기 중 쓰기·요청 controller를 정리한다.

## 서버 인증과 최초 설정

`SessionService`는 5분 챌린지, nonce·Google subject·최근 authTime 대조, proof 재사용 방지와 현재 12시간 opaque 세션을 담당한다. `realProvider`는 회수 확인을 켠 Firebase ID token 검증과 Google audience/nonce 검증을 제공하고 오류를 401/503으로 나눈다. `FirstAdminOnboarding`은 별도 setup 자격·10분 예약·주기 권위 확인·최초 가구/ADMIN 생성과 일반 세션 발급을 연결한다.

## Android 인증과 보호 저장

`NativeApi`는 Firebase currentUser, Keystore 보호 cookie, HTTPS 요청, bridge 허용 경로를 연결한다. `ProtectedState`는 AndroidKeyStore AES-256-GCM과 이름 AAD로 SharedPreferences 값을 암호화한다. `NotifyDevicePlugin`은 로컬 HTTPS WebView만 허용하고 자격 원문을 UI에 노출하지 않는다. `DeviceSchedule`의 identity·scope·logout·401/회수 처리 구간을 조사했다. 나머지 스케줄러 세부 구현은 이전 참고 범위다.

## 인증 저장과 HTTP 경계

`auth.ts`·`http.ts`·`config.ts`·`storage.ts`, Prisma의 User/AuthIdentity/Membership/Session/LoginChallenge/LoginProof 및 setup 모델이 인증 저장·전송 경계다. 세션 cookie만으로 보호 API를 호출할 수 없고 Firebase identity와 issuer/subject/authTime이 맞아야 한다. `/me`는 활성 membership이 없으면 가구 정보를 생략한다.

## 인증 검증 수단

`tests/u1/auth-session.test.ts`, 임시 SQLite fixture, HTTP·UI·온보딩·Chromium 테스트와 `NativeApiTest.kt`가 있다. 테스트의 존재는 현재 실행 통과 증거가 아니다. 설정의 라인 기준은 80%다.

## 설계 문서 저장소

제품 기준, 안정 ID, ADR과 운영 안내가 있다. 제품 추적표는 이번 후속 작업에서 실제 구현·테스트를 연결할 대상이다.

## NestJS API 및 업무 모듈

인증·setup 경계는 이번에 갱신했다. 나머지 가구/업무 모듈은 이전 조사 참고이며 새로 검증한 것으로 표시하지 않는다.

## 단일 Worker 및 동기화 경계

이전 설계에서 반복 회차, 작업 점유, 변경 revision과 전달 재시도를 담당한다. 관리형 앱 시작에서 작업은 서빙 상태 발행 이후 기동한다.

## Prisma 저장소 및 SQLite

`storage.ts`, Prisma schema와 SQL migration이 저장 경계다. 최초 가구의 `singleton` 값 제약과 고유 인덱스, 사용자·가구 조합의 멤버십 기본 키를 사용한다. 인증 모델과 openStore를 이번에 대조했고 migration SQL 전체는 재검증하지 않았다.

## Caddy ingress

이전 조사: `deploy/u1/Caddyfile.example`은 같은 출처의 정적 SPA·API를 제공하고 내부 경로를 차단한다. Tailscale 가이드는 Serve가 이 Caddy 앞에서 TLS를 종료하는 구성을 설명한다. 실제 운영 설정은 이번에 열지 않았다.

## Raspberry Pi 운영 환경

이전 조사: U5 운영 예제는 systemd, 로컬 소켓, 별도 권위 원장, 백업과 복구를 설명한다. 현재 분석은 설정·예제·운영 코드에 한정하며 운영 환경의 설정 및 계정은 열지 않았다.

## 관리형 활성화와 복구

이전 조사: `src/server/operations/activation.ts`, `runtime.ts`, `restore.ts`가 상태 파일과 SQLite 세대, 검증된 후보 DB, 권위 원장 조건을 연결한다. 복구 중 API와 작업 기동이 보류된다. 이 부분은 이번에 다시 열지 않았다.
