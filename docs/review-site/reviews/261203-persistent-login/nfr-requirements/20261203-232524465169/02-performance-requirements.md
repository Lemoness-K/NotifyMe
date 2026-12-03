---
layout: review
title: "로그인 복원 성능과 시간 예산"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-requirements/performance-requirements.md"
permalink: "/reviews/261203-persistent-login/nfr-requirements/20261203-232524465169/02-performance-requirements/"
---

# 로그인 복원 성능과 시간 예산

원천: [NFR3 검증·NFR4 환경 제약](../../inception/requirements-analysis/requirements.md), 전역 NFR-PERF-001 주요 서버 응답 p95≤500ms, NFR-PERF-002 Pi 자원 제약. 모든 하위 행은 Type=NFR, Origin=Derived, Status=Approved(원천의 기술 상세화)다. 숫자는 합격 목표이며 측정 결과가 아니다.

| ID | 목표·측정 경계 | 검증 |
|---|---|---|
| NFR3.2 | 기존 주요 화면 서버 응답 p95≤500ms 목표를 유지한다. 복원용 프로필 검증은 보호 API 측정에 포함한다. 같은 계정의 동시 시작 호출은 한 클라이언트의 하나의 복원 주기로 합치며 자동 Google proof/일반 세션 발급은0건이다. | 격리 Pi/동급 ARM64의 synthetic 요청100건, 활성 클라이언트1개 및5개에서 server elapsed와 성공률·오류를 기록. 외부 Firebase 대기·cold/warm을 따로 표시하고 측정에서 조용히 제외하지 않는다. API 시간과 SDK/전체 UI 시간을 혼합하지 않는다. |
| NFR3.3 | 초기 제공자 준비부터 서버 프로필 검증까지 복원 시도1회의 클라이언트 대기 예산은15초다. 가상 시계에서15초 경계에 RETRYABLE 또는 안전한 오류 상태로 전환하고 무한 spinner를 남기지 않는다. 숨김/정지된 탭은 실행 재개 시 deadline 경과를 확인한다. | provider never-ready·지연 profile·native timeout·resume을 fake timer로 검증; 실제 기기에서는 event-loop/OS 지연을 별도 기록한다. 보호 자료 노출·늦은 응답 반영은0건이어야 한다. |

15초는 사용자 정책이 아닌 D-108 범위의 기술 예산이다. 실제 외부 인증 지연이 있으면 사용자 재시도를 제공한다. 이 예산은 새 세션의30일 수명이나 인증 변경의 안전한 종료 확인 시간을 뜻하지 않는다. 이미 발급 요청의 부작용이 불명확하면 오류 안내 뒤에도 새 발급을 차단한다.

Throughput·메모리·SQLite 쓰기량은 기존 단일 Pi의 전후 비교로 기록한다. 새 SLA나 무근거 RSS 상한을 만들지 않는다. DS-031의 온보딩 준비 timeout은 복원15초와 다른 시험 경계이며 그 실패를 숨기거나 기존 timeout을 늘리는 근거가 아니다.

## Assumptions & Open Questions

None.
