---
layout: review
title: "DS-030 전환 기록의 연결 방법"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/observability-setup/tracing-config.md"
permalink: "/reviews/261127-release-build-isolation/observability-setup/20261202-074608591203/06-tracing-config/"
---

# DS-030 전환 기록의 연결 방법

## Sources

- [성능 설계](../../construction/nfr-design/performance-design.md), [보안 설계](../../construction/nfr-design/security-design.md), [복구 설계](../../construction/nfr-design/reliability-design.md), [운영 관측 명세](../../construction/infrastructure-design/monitoring-design.md), [인프라 명세](../../construction/infrastructure-design/infrastructure-specification.md).
- [사용자가 확인한 범위](observability-setup-questions.md), [실제 전환 기록](../deployment-execution/deployment-log.md), [최종 인계](roadmap-handoff.md). DS-030(사용 릴리스와 개발 build 분리), D-104(DS-027 화면 수용)·D-105(작업 선택)·D-106(자동 복구와 시간 목표), NFR6.1~NFR6.3(상태·정합·인계)를 적용한다.

## 적용 구성

분산 추적 SDK·collector·X-Ray·새 외부 전송을 설치하지 않았다. 기존 단일 호스트의 전환 기록을 작업/릴리스/제어 ID·manifest·generation·시간으로 연결한다. 사용자 요청 추적이나 사용자 식별자 수집을 새로 하지 않는다.

| 연결 항목 | 근거·현재 값 |
|---|---|
| 대상 작업 | initial-b-20261201. 동일 작업의 계획·보호 journal·관리자 unit과 연결 |
| 실제 승인 | ds030-initial-20261201, 사용자3b040084. 결과 승인19931db9와 구분 |
| 적용·복구 | isolated-b-20261201 / legacy-a-20261201. 정확한 manifest는 최종 인계 참조 |
| 설치된 제어 | control-readable-20261201. 원래 control-73e7d2c 보존 |
| 완료 | 2026-12-01T10:00:31.477Z, applied, elapsedMs2310, pending=false, verified=true |
| 현재 재확인 | 2026-12-02T07:42:28.920Z. 이때 실제 실행·선택·응답을 별도 대조 |
| 소스 검증 | e35b638 및 원격 검사46757228348. 실제 앱 버전의 Git 커밋을 의미하지 않음 |

status의 과거 작업 결과·현재 selected와 verify의 현재 정합을 구분한다. public 완료 결과 파일이 오래됐으면 현재 정합을 새로 확인한다. 이전 작업의 시간/manifest를 다른 작업의 증거로 사용하지 않는다. generation은 보호된 계획/active 기록의 일치로 판정하며 공개 문서에서 관측하지 않은 숫자를 만들어내지 않는다.

## 기록과 재개 경계

UTC로 사건을 연결하고 boot ID·단조 T0로 같은 부팅 내 경과를 계산한다. 재개가 원래 마감/시도 횟수를 초기화하지 않으며 자동 후보/복구 반복을 추가하지 않는다. 보호 기록 누락·손상·외부 변경은 수동 대응 상태다. 대화 기록 자체를 운영 추적으로 공개하거나 토큰·전체 환경·원본 요청/응답을 수집하지 않는다.

## Assumptions & Open Questions

애플리케이션 요청 단위의 상관 ID 전파·지연 구간 분석·외부 사업자 tracing은 이번 작업에 해당하지 않는다. 다른 미래 작업의 필요성을 이 문서만으로 승인하지 않는다.
