---
layout: review
title: "DS-030 오류 판정과 운영자 대응"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/observability-setup/alarms.md"
permalink: "/reviews/261127-release-build-isolation/observability-setup/20261202-074608591203/03-alarms/"
---

# DS-030 오류 판정과 운영자 대응

## Sources

- [성능 설계](../../construction/nfr-design/performance-design.md), [보안 설계](../../construction/nfr-design/security-design.md), [복구 설계](../../construction/nfr-design/reliability-design.md), [운영 관측 명세](../../construction/infrastructure-design/monitoring-design.md), [인프라 명세](../../construction/infrastructure-design/infrastructure-specification.md).
- [사용자가 확인한 범위](observability-setup-questions.md), [실제 전환 기록](../deployment-execution/deployment-log.md), [최종 인계](roadmap-handoff.md). DS-030(사용 릴리스와 개발 build 분리), D-104(DS-027 화면 수용)·D-105(작업 선택)·D-106(자동 복구와 시간 목표), NFR6.1~NFR6.3(상태·정합·인계)를 적용한다.

## 전달 방식

알림 수신 서비스나 새 timer를 설치하지 않았다. 전환 제어가 로컬 결과·종료 상태·journald·보호 journal에 기록하고 운영자가 상태 명령으로 확인한다. 사람이 실제로 통보받았다고 표시하지 않는다. 서비스의 기존 Restart 정책과 승인된 전환 내 자동 복구만 유지하며 새 자동 재시작·복구 반복을 추가하지 않는다.

## 판정과 대응표

| 관측 조건 | 분류 | 대응과 중단 기준 |
|---|---|---|
| 사전 검사 거부·공간/해시/권한 부족 | 경고 | 새 작업을 시작하지 않고 현재 서비스 유지. 예상 증가분과 복구본부터 확인한다. |
| running·감독 작업 active | 진행 중 | 원래 작업의 단계·경과를 조회한다. begin 중복 실행이나 시간 예산 초기화 금지. |
| rolled-back·A 복합 확인 성공 | 후보 실패·복구 완료 | B 성공으로 보고하지 않는다. 실패 원인을 검토하고 A의 최신 자료 보존 근거를 인계한다. |
| manual-required·300초 초과·A 미확인 | 오류·수동 대응 필요 | 현재 상태/작업/선택/로그·A/B를 보존한다. 자동 감독자 종료부터 확인하고 별도 수동 복구 승인을 받는다. |
| applied-cleanup-required 또는 cleanupRequired=true | 정리 경고 | 정상 B를 불필요하게 종료하지 않는다. 현재 정합과 자기 임시 설정의 해시를 확인한 뒤 별도 정리 절차를 준비한다. |
| applied인데 현재 verify 실패·외부 변경/기록 손상 | 오류·상태 불확실 | 과거 성공을 현재 성공으로 재사용하지 않는다. 덮어쓰기·재전환을 중단하고 실제 PID/경로·설정·선택을 대조한다. |
| 평상시 NRestarts 증가·로컬 health 실패 | 조사 필요 | 기존 systemd 상태와 제한된 로그를 확인한다. 이 표 자체가 새 자동 재시작 승인은 아니다. |

전환 시작부터 후보90초·복구180초·마무리30초, 전체300초의 기존 마감을 유지한다. 후보 실패는 조기에 A 복구로 이동하며 후보1회·복구1회 제한을 유지한다. 현재 관측은 applied·2,310ms·pending=false·정리 완료다. 이번 실제 후보는 성공했으므로 운영 자동 복구의 성공 기록으로 분류하지 않는다.

## 수동 대응과 복구

운영자는 이 작업을 실행한 사용자다. 기존 사용자와 같은 이 작업 대화로 안전한 결과·오류 분류·기대/실제 릴리스·시간을 전달한다. 연락처·외부 채널·메일 전송을 새로 만들지 않았다. 비밀번호·토큰·전체 환경·업무 자료를 전달하지 않는다.

수동 복구의 전제는 자동 감독 작업 종료, 실제 상태 대조, root 소유 manual-recovery 승인, 동일 대상 잠금이다. A와 현재 자료를 유지하며 DB 초기화/복원·계정/키 재생성을 포함하지 않는다. 구체 명령은 [실제 전환·복구 기록](../deployment-execution/deployment-log.md#복구-경계와-결과-판정)을 따른다. 지금 정상인 B에 복구 명령을 시험 삼아 실행하지 않는다.

## 검증과 한계

기존 51개 도구 시험은 후보/복구/시간/잠금/거짓 정상/권한 경계를 검증한다. [원격 검사](https://github.com/Lemoness-K/NotifyMe/actions/runs/46757228348)는 e35b638의 도구51·제품244·E2E5 및 lines86.89%로 성공했다. 실제 B 성공 및 읽기 전용 재확인은 별도 근거다. 외부 알림 전달·운영 실패 강제·실제 수동 복구는 시험하지 않았다.

## Assumptions & Open Questions

상시 감시·담당자 호출·응답시간 약속은 새로 추가하지 않는다. 수동 대응이 필요한 상태에서 자료를 삭제하거나 제어 기록을 초기화해 경고를 없애지 않는다.
