---
layout: review
title: "Review 01"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/infrastructure-design/reviews/review-01.md"
permalink: "/reviews/261127-release-build-isolation/infrastructure-design/20261130-023325091854/05-review-01/"
---

## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-11-30T02:28:01Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Critical | aidlc/spaces/default/intents/261127-release-build-isolation/construction/infrastructure-design/infrastructure-specification.md > 서비스 설정과 부팅 계약 > 감독 행; aidlc/spaces/default/intents/261127-release-build-isolation/construction/infrastructure-design/cicd-pipeline.md > 한 번의 전환 순서 및 자동 복구와 재개 | 임시 StartLimitIntervalSec=300s·StartLimitBurst=2는 정상적인 복구 기동까지 차단한다. 프록시를 maintenance로 한 번, B로 한 번 시작하면 이미 두 번을 소비한다. 그 뒤 B의 최종 정합 검사 실패로 A 프록시를 시작하는 세 번째 요청은 같은 300초 안에서 거부된다. 이 제한은 자동 재시작뿐 아니라 수동 재시작에도 적용된다. 앱 B의 자동 재시작이 횟수를 소비한 경우에도 A 기동이 막힐 수 있다. 현재 절차에는 단계별 카운터 처리나 reset-failed가 없어 검증된 A가 정상이어도 자동 복구·300초 목표를 충족하지 못하는 경로가 존재한다. | 대상 잠금과 기존 작업/자동 재시작의 종료 확인 뒤, 후보·복구 단계별 유한한 기동 횟수를 보장하도록 카운터 처리 순서와 명령을 명시한다. 예를 들어 A 설정을 고정한 후 대상 unit에만 한정된 reset-failed를 한 번 수행하고 복구를 시작하는 방식을 사용할 수 있다. 원래 마감·후보 1회·복구 1회 제한은 유지하고, maintenance→B→검사 실패→A 및 B 자동 재시작으로 제한을 소모한 사례를 300초 이내 복구 검증 목록에 추가한다. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| sensor-traceability | PASS; gaps·orphans·누락·invalid 항목 없음 | 상세 기준 19개의 설계 연결은 존재한다. 연결 존재가 기동 제한과 복구 순서의 실행 가능성을 보장하지는 않는다. |
| sensor-required-sections | PASS; cicd-pipeline의 H2 11개 확인 | 핵심 검토 문서의 제목 구조는 정상이다. 별도 검사로 문서 3개 모두 Sources와 Assumptions & Open Questions를 확인했다. |
| sensor-upstream-coverage | PASS이나 consumes·scanned_files 비어 있음, no upstream | 실제 상위 연결 검증 증거로 사용하지 않았다. 상위 설계 6개를 읽고 상대 링크와 상세 기준을 직접 대조했다. |
| 읽기 전용 문서·추적 검사 | PASS; 문서 3개, 상대 링크 21개, 고유 상세 기준/대상 제목 19개 | 파일 누락·중복 기준·깨진 target anchor를 확인하지 못했다. |
| 설치된 systemd.unit 매뉴얼 | /usr/share/man/man5/systemd.unit.5.gz의 StartLimitIntervalSec/StartLimitBurst 설명 확인 | 기동 제한이 manual start를 포함한 모든 기동에 적용되고 reset-failed로 카운터를 비운다는 명시적 근거다. 운영 unit 재시작으로 재현하지 않았다. |
| 실제 코드 근거 | main.ts의 cwd 기준 dist/web와 SIGTERM 종료 처리, http.ts의 DB 접근 후 health 204 확인 | cwd·의존물 분리 및 복합 정상 판정이 필요한 이유와 맞는다. 4초 종료의 정합성과 실제 시간은 후속 격리 검증 대상으로 남는다. |
| linter·type-check·제품 시험 | 실행 코드 산출물 없음; 공유 build/typecheck/verify:u1 미실행 | 이번은 설계 검토다. 미구현·운영 시험 미수행 자체를 결함으로 판정하지 않았다. |

### Summary

개발 복사본·관리자 소유 릴리스·기존 영속 자료의 경계와 최초 이관의 복구본 전제는 명확하다. 다만 전환용 기동 제한이 정상 복구 요청까지 막는 구체적인 실패 경로가 있어, 제한된 카운터 처리와 복구 순서를 정합화해야 한다.
