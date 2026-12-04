---
layout: review
title: "로그인 복원 관측과 문서 인계 설계"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-design/observability-design.md"
permalink: "/reviews/261203-persistent-login/nfr-design/20261204-031937229641/05-observability-design/"
---

# 로그인 복원 관측과 문서 인계 설계

대응: [NFR5.1/5.3](../nfr-requirements/observability-requirements.md).

클라이언트 조정자가 attempt kind·상태 전환·총 소요·안전한 오류 분류를 테스트에 노출한다. 서버의 기존 request ID·HTTP status·duration과 native의 고정 오류 code를 사용한다. bearer/cookie/proof·이메일·계정/가구 식별자·업무 내용·위치는 로그/URL/작업 journal에 넣지 않는다. 원본 예외·header 전체를 출력하지 않는다. 기존 journald/테스트 산출물 안에서 확인하며 새 외부 관측 SDK·사용자 추적 키를 추가하지 않는다.

SLI는 성공/실패/timeout/재인증/저장 차단/서버 종료 미확인 건수와 각 duration이다. 유효 자격·정상 연결의 복원 성공률과 전체 오류 수를 함께 보고해 분모에서 실패를 숨기지 않는다. server p95와 전체 복원 시간을 나눈다. 안전성 실패·계정 혼합·종료 뒤 재활성화·비밀 노출1건은 출시 차단 대상이다. p95>500ms 또는15초 예산 초과는 환경·SDK·외부 지연을 분리해 분석한다.

후속 코드 변경과 함께 PR-AC-071~075, 보안·설정 소유·테스트 전략·운영 가이드·사용자 도움말·DS-032 추적표를 갱신한다. 도움말에는 일반30일/자동 연장 없음, 저장 제한, 서버 종료 미확인, 모든 수단 실패 시 미완료와 복구, 미확인 작업으로 새 로그인 차단 시 분리 profile/검증된 정리 절차를 설명한다. 기술 journal/lock 내부 용어는 사용자 화면에 노출하지 않는다.

후속 인계는 구현 버전·환경·명령·결과·미수행·실기기·실제 적용 여부·복구 근거를 분리한다. DS-033 위젯은 이 검증된 인증 경계를 사용하되 이번 변경에 구현을 섞지 않는다.

## Assumptions & Open Questions

None.
