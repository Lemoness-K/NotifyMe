---
layout: review
title: "코드 품질 평가"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/code-quality-assessment.md"
permalink: "/reviews/261203-persistent-login/reverse-engineering/20261203-084603206783/08-code-quality-assessment/"
---

# 코드 품질 평가

2026-12-03T08:43:15Z 새 exact-file snapshot 뒤 기존 session6사례·UI3사례·native bridge2사례와 fixture·검증 설정의 내용을 다시 대조했다. 테스트를 실행하지 않았으며 30일 복원 검증의 미입증 상태와 logout 오류 분기 위험은 유지된다.

## 평가 범위

로그인 유지·복원과 기존 온보딩·로그아웃·회수의 인증 관련 구간을 정적으로 확인했다. 테스트 실행·coverage 측정·운영 접근은 하지 않았다. 자세한 범위는 timestamp와 이번 developer-scan을 따른다.

| 항목 | 관찰 |
|---|---|
| 이름과 책임 | auth/provider/HTTP/SQLite 경계와 native 자격 저장이 분리돼 있다. App은 인증·setup·업무 상태를 함께 관리해 복원 변경 때 영향 범위 검토가 필요하다. |
| 오류 경계 | 서버는 자격 거부401과 provider 장애503을 구분한다. native Firebase Task 예외는 일반 bridge DEVICE_UNAVAILABLE로 전달돼 복원 상태와 오류 구분을 검토해야 한다. |
| 테스트 | nonce·subject·challenge/proof 재사용·현재 세션 종료 테스트가 존재한다. 30일 상한·웹 SDK 저장 복원·native 재실행의 자동 검증은 아직 입증되지 않았다. |
| 접근 경계 | Firebase bearer+opaque cookie의 identity/authTime 일치·세션 만료/종료·사용자 활성 검사를 보존한다. signedIn UI 신호는 서버 인가를 대신하지 않는다. |

## 빌드·품질 자동화

`verify:u1`은 타입 검사, Prisma/TypeScript/Vite 빌드, V8 커버리지와 Playwright를 실행하는 기존 명령이다. `vitest.config.ts`는 라인80% 기준, hook90초·test60초를 설정한다. Playwright는 Chromium·한국어 locale·worker1을 사용한다. Kotlin 변경 시 해당 JVM 테스트도 필요하다.

이번 단계에서는 어떤 앱 검증도 실행하지 않았다. 공유 checkout의 build/verify:u1 금지를 유지하고, 후속 검증은 독립 복사본의 synthetic fixture·임시 SQLite로 실행해야 한다. 설치 성공·실기기·운영 전환을 정적 분석으로 대체하지 않는다.

## 문서 품질과 추적성

`D-109` 개인 기기 최대30일은 승인됐지만 `auth.ts`의 현재 구현은12시간이다. `Q-083`은 해결 상태다. `docs/08-test-strategy.md`의 “앱 코드나 runner 없음”은 현재 package scripts·테스트와 충돌하는 과거 문구다. 기존 ID는 유지하면서 요구사항 단계에서 현재 동작·후속 수용 기준을 연결해야 한다.

기존 CodeKB의 CLI-only 최초 관리자 서술은 현재 `D-099`·`FirstAdminOnboarding`·setup HTTP·확인/취소 UI로 갱신했다. 후보 자격10분과 일반 세션 수명을 분리해 다룬다.

## 주요 기술 부채·위험 신호

- 웹 메모리 자격 상태와 웹 restore 부재가 재방문 불편을 설명한다. 실제 브라우저별 상태 보존·사이트 데이터 제한은 실행 검증으로 확인해야 한다.
- 로그인 수명 상수는 session 발급과 loginProof 보존, setup 확정 뒤 createSession에 연결된다. 최대30일 상한·기존 세션 호환·서버 만료와 SDK 자동 갱신 관계가 설계 대상이다.
- 웹 logout 요청 실패 때 현재 세션을 유지하는 반면 native 요청 finally는 schedule.signOut을 호출한다. 명시적 logout의 의미와 네트워크 장애를 구분해 검증해야 한다.
- Android hasSession은 cookie 존재·currentUser만 본다. 서버 거부·회수와 로컬 데이터/알림 정리, native Firebase 실패 분류를 함께 검토해야 한다.
- 초기 관리자·초대의 계정 전환, 취소, 새로고침 뒤 재인증을 일반 로그인 복원에 섞지 않는다. 자동 복원만으로 새 최초 관리자 확정을 수행해서는 안 된다.

## 이전 조사 결과의 보존·한계

완료된 기존 구현 기록에는 Vitest214건, Chromium4건, 라인87.16%가 기록돼 있었다. 이는 과거 기록이며 이번 로그인 변경의 실행 결과로 사용하지 않는다. Pi ARM64 기록의 부하 시험은 외부 인증, TLS와 Android 실제 동작을 검증하지 않았다.

기존 가구·초대 흐름과 운영 복구의 보호 경계에서 회귀를 확인해야 한다. Android 모바일 데이터 경유의 실제 첫 로그인·확정·저장은 별도 기기 검증 범위라는 이전 위험 분리는 유지한다. 운영·알림 영역의 이전 분석은 이번에 깊게 재검증하지 않았다.
