---
layout: review
title: "로그인 복원 실패·검증·복구 설계"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-design/reliability-design.md"
permalink: "/reviews/261203-persistent-login/nfr-design/20261204-031937229641/03-reliability-design/"
---

# 로그인 복원 실패·검증·복구 설계

대응: [NFR3.1/3.4·NFR4.1/4.2](../nfr-requirements/reliability-requirements.md). 동시 실패 경계는 [Q-085 답변](nfr-design-questions.md)을 따른다.

## 오류 분류와 복구

기존 API의 확정 UNAUTHENTICATED/401과 Firebase의 user-token-expired/user-disabled/invalid-user-token은 현재 시도에 한해 재인증으로 분류한다. 가구 Membership 거부/소실은 가구 자료와 native scope만 정리한다. 서버503·공급자 일시 실패·네트워크 실패는 자격을 무조건 삭제하지 않는다. 분류할 수 없는 오류도 보호 접근을 열지 않으며 안전한 재시도 안내로 남긴다. 실제 SDK/bridge 오류 목록은 코드 계획에서 설치 버전과 대조한다.

명시적 사용자 재시도 한 번은 새 검증 한 번이다. 자동 무한 재시도·자동 Google popup·세션 재발급·새 회로 차단 서비스는 만들지 않는다. 이미 검증된 업무 중503과 시작 복원 실패는 구분한다. 인증 변경이 진행 중인 다른 탭은 중간 신원/cookie 조합으로401 정리를 하지 않고 대기하다 완료 뒤 새로 검증한다. 오래된 시도의 오류로 새 계정 자료를 닫지 않는다.

## 출시 전 검증 표

| 시나리오 | 기대·검증 경계 |
|---|---|
| 새 발급·기존 자격 | 정확30일, 만료±1ms, 기존12시간·endedAt·후보10분·challenge5분; fake clock API |
| 재진입·저장 | 정상 SDK 복원→서버 확인, 없는/차단/손상 저장, 일반·시크릿·새 profile, Android process 재실행 |
| 두 탭·cookie | challenge/발급/종료·최초 확정 응답 역전, 실제 HttpOnly cookie, 한 작업 대기, headers 수신 전 실패·body 손상 |
| 작업 소유자 소실 | 탭 종료 후 lock 해제에도 journal 남음→새 발급 차단; timeout으로 journal 제거0건 |
| 종료 의사 경합 | 로그인 중 새 logout key, 캡처한 옛 key만 삭제, 새 종료 의사 보존·계정 데이터 혼합0건 |
| 종료 실패 조합 | 표식 성공/제공자 삭제 성공/서버 성공 각각과 모두 실패. 지속 종료 확인 뒤 재시작 노출0건; 모두 실패면 완료 아님·복구 안내, 재시작 차단 보장하지 않음 |
| Android | KeyStore·commit 실패에도 다른 정리 시도, 늦은 cookie 보호 저장 차단, bridge 비노출·기존 schedule 정리 |
| 기존 기능 | 초대·최초 관리자 명시 확정·취소·응답 유실·locale·키보드/터치·홈 이동 회귀 |

## 검증과 운영 격리

실패하는 회귀 테스트를 먼저 검토하고 구현 후 typecheck·UI/unit·임시 SQLite integration, Kotlin 변경 시 JVM을 실행한다. 전체 line≥80%를 유지한다. 브라우저/Android 실기기·fresh npm 설치·fake clock·성능 측정은 별도 결과다. DS-031의 전체U1 준비 timeout과 fresh 설치 미확인을 통과로 바꾸지 않는다.

build·verify:u1은 DS-030 독립 작업 복사본에서만 실행한다. 고정 운영 selected 대상·manifest/asset hash·PID/실행 경로·DB 대상을 전후 대조하며 환경 파일/DB 내용을 출력하지 않는다. 자원 예산과 timeout을 기록하고 반복 무제한 실행은 하지 않는다.

후속 배포는 검증된 고정 후보의 웹/API를 함께 전환·복구하는 기존 절차를 쓴다. 현재 스키마는 그대로 두고 기존 expiry를 재작성하지 않으므로 old/new 합성 세션의 시작·종료·복구를 대조한다. 실제 스키마 차이가 생기면 마이그레이션·rollback 검증을 추가한다. 실제 서비스 전환은 구체 대상·근거·복구 준비 후 사용자 승인 대상이다. 사용자 확인은 웹/앱 재방문과 로그아웃이며 브라우저는 옛 탭을 모두 닫고 새 버전으로 시작한다.

## Assumptions & Open Questions

None.
