---
layout: review
title: "DS-030 성능과 자원 안전 기준"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-requirements/performance-requirements.md"
permalink: "/reviews/261127-release-build-isolation/nfr-requirements/20261129-152906786419/01-performance-requirements/"
---

# DS-030 성능과 자원 안전 기준

문서 상태: 상세 운영 기준 제안. 각 행의 Status는 이 단계 승인 전 `Proposed`이며, 상위 결정의 승인 또는 실제 검증 통과와 구분한다. Type은 NFR이고, Derived는 승인된 상위 요구에서 필요한 조건을 도출했다는 뜻이다. 이 문서 작성으로 서비스·설정·데이터·공유 dist를 변경하지 않았다.

## Sources

- [상위 요구사항](../../inception/requirements-analysis/requirements.md): 이 intent의 NFR1~NFR6와 FR1~FR6. 상위 문서의 승인 이력과 현재 결정 등록부를 함께 적용한다.
- `docs/decision-register.md`: D-070(환경 분리·개발 루프), D-071(테스트 우선), D-077(systemd), D-104(DS-027 화면 수용), D-105(릴리스 분리), D-106(자동 복구와 시간 목표).
- `docs/09-feature-design-coverage-and-backlog.md`: DS-030·§8.8·§8.9. `docs/06-deployment-and-operations.md` §7의 현재 배치·제약과 §7.2의 후속 운영 기준.
- [확인된 답변](nfr-requirements-questions.md): 사용자 메시지 82f2c780의 자동 복구 선택과 60ec5e76의 요약 확인. 실제 서비스 전환 승인은 별도다.
- `aidlc/spaces/default/codekb/toyproj_notify_me/technology-stack.md`: 현재 기술 구성 참고. 현재 실행 버전의 확정 증거로 단독 사용하지 않는다.

## 적용 범위

개발 build의 사용 서비스 영향과 전환 경로 변경의 성능 회귀를 확인한다. 새 성능·트래픽 목표나 별도 서버를 추가하지 않는다. 제품의 기존 NFR-PERF-001(p95 500ms 이하, 마스터 §11.3)을 유지하며, 이미 정한 조건으로 비교 가능한 synthetic 부하에서 측정한다. 이 단계에서 부하량·기기 측정 결과를 만들어내지 않는다.

## 상세 기준

| ID | Type | Origin | Status | 기준·도출 근거 | 판정·검증 |
|---|---|---|---|---|---|
| NFR5.2 | NFR | Derived | Proposed | 기존 성능 목표를 보존하고 릴리스 경로 변경 전후를 같은 호스트·요청 구성·synthetic DB 규모·반복 조건으로 비교한다. 상위 NFR5(검증 품질), FR2.2(전후 불변) 및 기존 NFR-PERF-001을 확인하는 조건이다. | 조건을 고정한 격리 기준/후보의 p95를 기록한다. 기존 500ms 기준 미달·측정 누락은 통과로 숨기지 않는다. 이미 기준선이 미달이면 알려진 한계와 원인을 기록하고 실제 전환 준비 완료 판정 전에 처리한다. 실사용 계정·업무 데이터를 부하 fixture로 쓰지 않는다. |
| NFR5.3 | NFR | Derived | Proposed | 후보 준비·검증 전에 CPU/메모리/디스크의 현재 여유와 예상 산출물·이전 릴리스 보존 공간을 대조한다. 단일 Pi 자원과 기존 릴리스·데이터 보존을 위해 자원이 부족한 작업을 사용 경로에 먼저 적용할 수 없다. | 후보·복구 자료를 함께 보관할 공간이 입증되지 않거나 읽기/쓰기 권한이 없으면 준비를 거부하고 기존 사용 파일·설정을 유지한다. 임의로 과거 릴리스·백업·타 작업을 지우지 않는다. 별도 복사본 build 중 사용 경로·asset hash·DB 대상의 불변성 및 서비스 생존 상태를 확인한다. |

## 검증 계획과 후속 설계

비교용 요청 구성·표본 수·자원 기록 방법·파일 크기 산정은 다음 설계에서 고정한다. 수치·환경·명령·실패·미수행을 결과와 함께 남긴다. 이 기준은 사용 서비스에 부하 테스트를 실행할 권한이 아니며, synthetic 대체 서비스와 별도 작업 복사본으로 먼저 검증한다. 기존 접근 경계의 읽기 전용 상태 확인도 허용된 범위만 사용한다.

## Assumptions & Open Questions

새 사용자 결정은 없다. 측정 방법의 구체값은 다음 설계 산출물이며 승인된 목표를 완화하지 않는다. 현재 성능·자원 검증은 미수행이다.
