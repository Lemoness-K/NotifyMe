---
layout: review
title: "DS-030 이상 징후의 로컬 판정"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/observability-setup/anomaly-config.md"
permalink: "/reviews/261127-release-build-isolation/observability-setup/20261202-074608591203/07-anomaly-config/"
---

# DS-030 이상 징후의 로컬 판정

## Sources

- [성능 설계](../../construction/nfr-design/performance-design.md), [보안 설계](../../construction/nfr-design/security-design.md), [복구 설계](../../construction/nfr-design/reliability-design.md), [운영 관측 명세](../../construction/infrastructure-design/monitoring-design.md), [인프라 명세](../../construction/infrastructure-design/infrastructure-specification.md).
- [사용자가 확인한 범위](observability-setup-questions.md), [실제 전환 기록](../deployment-execution/deployment-log.md), [최종 인계](roadmap-handoff.md). DS-030(사용 릴리스와 개발 build 분리), D-104(DS-027 화면 수용)·D-105(작업 선택)·D-106(자동 복구와 시간 목표), NFR6.1~NFR6.3(상태·정합·인계)를 적용한다.

## 구성

기계학습 기반 탐지·새 수집기·상시 실행 timer를 추가하지 않았다. 전환 도구의 기존 사전 검사와 복합 검증, 운영자의 로컬 조회로 다음 불일치를 판정한다. 절차가 존재하는 것과 자동 통보가 동작하는 것은 구분한다.

| 이상 징후 | 기준·판정 | 조치 |
|---|---|---|
| 경로·해시·소유권·설정 불일치 | manifest/실제 PID/cwd/exe/응답/영속 참조 중 필수 항목 불일치 | 정상으로 분류하지 않고 새 작업 중단. 선택·원래 설정·증거 보존 |
| 시간 초과·진행 기록 불확실 | 원래90/180/30 및 전체300초 기준, boot/generation 불일치 | 무한 대기·시간 초기화·동일 후보 반복 없이 수동 안내 |
| 공간 부족 | 예상 추가 최대 증가량을 빼고1GiB 미만 또는 계산 불가 | 새 build/복사/게시 거부. 보존본·타 세션 자료 삭제 금지 |
| 재시작 증가·health 실패 | 같은 관측 구간에서 NRestarts 증가 또는 기존 health 실패 | 실제 경로·상태·최소 로그 확인. 새 자동 재시작 추가 없음 |
| 정리 필요 | 정상 선택 뒤 자기 임시 설정 제거 미완료 | 경고로 보존. 건강한 서비스를 죽여 정리하지 않음 |

## 현재 관측과 시험 근거

현재 B 정합은 통과했고 두 서비스의 NRestarts=0이다. 현재 공간은 약1.76GiB로 남았으나 새 작업의 최대 동시 증가량을 아직 산정하지 않았으므로 새 build 입장 판정은 내리지 않는다. 이 문서를 위해 부하·디스크 가득 참·서비스 실패·재부팅을 운영에 유도하지 않았다.

도구51개 시험의 시간/오류/불일치/잠금/권한 경계와 기존 격리 복구 검증을 재사용한다. 이번에는 읽기 전용 현재 정합 및 로그 속성 조회·문서 명령의 소스 계약 대조를 했다. 미측정 HTTP 오류율·지연 분포에 통계 이상 탐지를 적용했다고 표시하지 않는다.

## Assumptions & Open Questions

별도 외부 알림·상시 수집·통계 모델·기준선 학습은 이번 승인 범위에 없다. 실제 장애가 생기면 [오류 판정과 대응](alarms.md) 및 보존된 A 복구 절차를 사용한다.
