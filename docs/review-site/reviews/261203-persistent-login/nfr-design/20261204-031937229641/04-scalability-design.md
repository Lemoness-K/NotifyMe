---
layout: review
title: "단일 Pi의 로그인 복원 부하 설계"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-design/scalability-design.md"
permalink: "/reviews/261203-persistent-login/nfr-design/20261204-031937229641/04-scalability-design/"
---

# 단일 Pi의 로그인 복원 부하 설계

대응: [NFR5.2](../nfr-requirements/scalability-requirements.md).

기존 단일 Node/Nest·SQLite 구조를 유지한다. 복원은 기존 `/me` 조회이고 세션 발급·expiry 갱신을 호출하지 않는다. 서버에 사용자별 인증 이력 테이블·작업 큐·heartbeat를 추가하지 않는다. 기존 만료 세션 정리를 유지하며30일 유지로 커질 수 있는 세션 보관량은 후보 측정에 포함한다.

클라이언트는 복원 single-flight, 변경 작업은 원본별 하나의 lock/journal, 종료 의사는 작은 비밀 없는 key 집합으로 관리한다. 새 명시 로그인 성공 시 시작 때 캡처한 옛 종료 key만 지워 정상 사용에서 누적을 줄인다. 너무 많은 표식으로 quota가 나면 무작정 지우지 않고 안전한 저장 오류로 처리한다. 안정 상태60초 동안 새 인증 반복 timer/request·복원 유래 session insert/update0건을 검증한다. SDK의 기존 refresh와 native의 기존 동기화는 이 수치와 구분한다.

합성 클라이언트1/5개·탭1/2개는 회귀 표본이다. 최대 사용자 수나 실제 처리 용량으로 주장하지 않는다. 지속 메모리 증가·중복 세션·예상 밖 쓰기·응답 목표 위반이 나오면 원인을 확인하고 출시를 보류한다. 수평 확장·가구 전환·새 cache/queue/autoscaling은 후속 별도 범위다.

## Assumptions & Open Questions

None.
