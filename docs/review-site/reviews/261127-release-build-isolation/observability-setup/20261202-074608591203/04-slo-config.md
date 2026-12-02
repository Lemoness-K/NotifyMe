---
layout: review
title: "DS-030 상태 지표와 판정 기준"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/observability-setup/slo-config.md"
permalink: "/reviews/261127-release-build-isolation/observability-setup/20261202-074608591203/04-slo-config/"
---

# DS-030 상태 지표와 판정 기준

## Sources

- [성능 설계](../../construction/nfr-design/performance-design.md), [보안 설계](../../construction/nfr-design/security-design.md), [복구 설계](../../construction/nfr-design/reliability-design.md), [운영 관측 명세](../../construction/infrastructure-design/monitoring-design.md), [인프라 명세](../../construction/infrastructure-design/infrastructure-specification.md).
- [사용자가 확인한 범위](observability-setup-questions.md), [실제 전환 기록](../deployment-execution/deployment-log.md), [최종 인계](roadmap-handoff.md). DS-030(사용 릴리스와 개발 build 분리), D-104(DS-027 화면 수용)·D-105(작업 선택)·D-106(자동 복구와 시간 목표), NFR6.1~NFR6.3(상태·정합·인계)를 적용한다.

## 적용 기준

월간 가용성·새 오류 예산 정책을 추가하지 않는다. 승인된 전환별 시간·정합·분리 기준을 측정 창과 함께 사용한다.

| 지표 | 기존 목표 | 측정 창·분모 | 현재 결과 |
|---|---|---|---|
| 전환 경과 | B 또는 복구 A 정상 확인까지300초 이내 | 승인된 개별 전환 T0→finished. 준비/복사 제외, boot ID·단조 시계 사용 | initial-b 2,310ms, 이번 실제 전환1회 충족 |
| 단계 예산 | 후보90초·복구180초·마무리30초 | 동일 작업·같은 원래 마감. 재개가 초기화하지 않음 | 이번 B 성공. 실제 운영 복구 단계는 미사용 |
| 릴리스 정합 | 확인한 필수 항목 불일치0건 | 확정/복구 판정과 명시적 현재 verify 시점의 전체 필수 항목 | B manifest·실행/웹·영속 참조·설정 일치 |
| 개발 작업 영향 | 전후 사용 항목 변경/미확인0건 | 개별 분리 build/검증 전후 같은 fingerprint | 이전 독립 ARM64 검증 근거 유지. 이번 문서 작업에 새 build 없음 |
| 자원 입장 | 최대 동시 추가 증가량+1GiB 이상 가용 | 각 대상 파일시스템에서 작업 직전 | 현재 약1.76GiB. 새 작업 증가량 산정 없이 시작 허용하지 않음 |
| 응답 성능 | 기존 p95 500ms 이하 | 격리 synthetic 자료·동일 부하/표본 조건의 비교 | 이번 운영 부하 시험 미수행. health 응답을 p95로 변환하지 않음 |
| 사용자 수용 | 기존 로그인·자료·DS-027 보존 확인 | 실제 전환 뒤 사용자의 평소 주소/기기 확인 | 전환 결과 승인과 구분해 미수행 유지 |

시간 기준에서 300초는 이내 합격이고 초과·미확인은 실패다. 이번1/1 성공을 장기 가용성100% 또는 모든 실패 유형의 복구 보장으로 확대하지 않는다. health204 하나, unit active 하나로 정합을 판정하지 않는다.

## 집계 규칙

현재 status는 저장된 결과의 finished−t0를 제공한다. 같은 boot ID의 단조 시간만 차이를 계산한다. UTC는 작업·로그 연결에 쓰며 서로 다른 부팅의 단조 시계를 빼지 않는다. 종료 기록·정합·pending/정리 상태를 함께 확인한다. 실패·수동 필요·미수행을 분모에서 지워 성공률을 높이지 않는다.

지속 HTTP 요청 수/실패 수·지연 표본을 수집하는 새 계측은 없다. 로그 우선순위 개수로 HTTP 오류율이나 월간 가용성을 계산하지 않는다. 월간 SLO·burn rate·error budget은 이번 설정에 해당하지 않는다.

## Assumptions & Open Questions

이 문서는 승인된 기준과 관측값의 대응이다. 새로운 계약 수준의 가용성 목표나 상시 측정 체계를 도입하지 않는다. 필요한 원자료가 없으면 미측정으로 표기한다.
