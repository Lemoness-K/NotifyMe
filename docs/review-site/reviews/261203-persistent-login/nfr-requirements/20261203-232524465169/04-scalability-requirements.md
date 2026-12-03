---
layout: review
title: "로그인 복원 용량과 확장 경계"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-requirements/scalability-requirements.md"
permalink: "/reviews/261203-persistent-login/nfr-requirements/20261203-232524465169/04-scalability-requirements/"
---

# 로그인 복원 용량과 확장 경계

원천은 [NFR5의 폴링·새 인프라 금지와 NFR4의 자원 격리](../../inception/requirements-analysis/requirements.md), 전역 NFR-PERF-002/003 단일 Pi 우선이다. 상세 행은 Type=NFR, Origin=Derived, Status=Approved(원천 상세화)다.

| ID | 요구·측정 기준 | 검증·확장 판단 |
|---|---|---|
| NFR5.2 | 세션 복원 때문에 새 주기 폴링·백그라운드 heartbeat·자동 재발급·인증 이력 DB를 추가하지 않는다. 한 클라이언트 중복 시작은 합치고 자동 복원은 기존 세션에 쓰기를 추가하지 않는다. 기존 SDK token 갱신·기존 native 동기화는 새 폴링과 구분한다. | 안정 상태60초의 synthetic 관찰에서 새 로그인용 반복 timer/request·복원 유래 session insert/update0건. 동시 탭1/2 및 독립 클라이언트5개는 회귀 부하 표본이며 제품 최대 가족 수가 아니다. 오류·성공 요청수/메모리/DB 쓰기 전후를 기록 |

세션 수명을 늘리면 DB에 보관되는 세션 수가 늘 수 있으므로 후보 시험에서 기존 만료 자료와 저장 증가량을 확인한다. 기존 삭제/정리 정책을 임의로 바꾸지 않는다. 시험 표본에서 지속 메모리 증가·중복 세션·불필요 DB 쓰기 또는 p95 목표 위반이 있으면 원인을 확인하고 반영을 보류한다. 수평 확장·다중 가구 UI·새 큐/캐시 서버는 별도 범위다. 실제 용량은 측정 전 미확인이고5개 표본으로 최대 용량을 주장하지 않는다.

## Assumptions & Open Questions

None.
