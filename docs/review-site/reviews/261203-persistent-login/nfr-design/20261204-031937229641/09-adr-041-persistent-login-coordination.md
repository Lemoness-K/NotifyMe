---
layout: review
title: "ADR-041 개인 기기 로그인 복원과 인증 변경 조정"
source_path: "docs/decisions/ADR-041-persistent-login-coordination.md"
permalink: "/reviews/261203-persistent-login/nfr-design/20261204-031937229641/09-adr-041-persistent-login-coordination/"
---

# ADR-041 개인 기기 로그인 복원과 인증 변경 조정

## Status: Proposed

## Context

D-109 개인 기기30일과 D-111 자율 판단, DS-032·F-ACC-002·PR-AC-071~075가 원천이다. Firebase 신원과 서버 HttpOnly session cookie를 함께 검증하는 기존 구조에서 웹은 inMemory 인증이라 재진입 복원이 없었다. cookie를 바꾸는 늦은 응답은 UI generation 검사만으로 제어되지 않는다.

## Decision

기존 SDK 지원 LOCAL persistence와 초기 authStateReady 뒤 `/me` 검증으로 복원한다. 정상 일반 세션만 정확30일로 발급하고 복원·SDK refresh는 만료를 연장하지 않는다. 웹 인증 변경은 Web Locks와 비밀 없는 지속 작업 기록으로 조정한다. 소유자 소실·headers 미확인 작업은 자동 재발급/시간 경과로 해제하지 않는다. 종료 의사는 고유 append-only key로 먼저 기록하고 새 수동 로그인은 캡처한 이전 key만 정리한다. native 원문 자격은 기존 OS 보호 경계에 유지한다.

## Consequences

보호 UI 활성화는 서버 검증 이후다. 불확실한 cookie 작업은 같은 profile의 새 로그인까지 차단할 수 있어 분리 profile 또는 검증된 완전 종료·사이트 자료 정리 절차가 필요하다. 기존/신규 웹 탭 혼재는 배포 절차에서 제거해야 한다. 전체 지속 종료 수단과 서버 종료가 실패하면 완료 아님·복구 안내로 처리하고 재시작 보장을 주장하지 않는다(Q-085의 위임에 따른 A 선택).

## Alternatives Considered

cookie만 확인하는 복원은 제공자/인가 검증을 생략한다. 임의 JS token 저장은 기존 비밀 경계를 바꾼다. 탭 메모리 mutex·잠금만 사용·timeout 후 무조건 해제는 늦은 cookie 부작용을 다루지 못한다. 새로운 인증 서버/제공자·세션 모델 전면 교체는 이번 범위에 필요하지 않다.

## Verification

원본 상세 설계와 구현·검증 추적은 [NFR Design](../../aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-design/security-design.md), [검증 matrix](../../aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-design/reliability-design.md), [DS-032](../09-feature-design-coverage-and-backlog.md#ds-032)를 따른다. 현재는 설계이며 브라우저/기기 성공이나 실제 운영 적용을 주장하지 않는다.
