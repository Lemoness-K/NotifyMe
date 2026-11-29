---
layout: review
title: "DS-030 상태 확인과 운영 기록 기준"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-requirements/observability-requirements.md"
permalink: "/reviews/261127-release-build-isolation/nfr-requirements/20261129-152906786419/05-observability-requirements/"
---

# DS-030 상태 확인과 운영 기록 기준

문서 상태: 상세 운영 기준 제안. 각 행의 Status는 이 단계 승인 전 `Proposed`이며, 상위 결정의 승인 또는 실제 검증 통과와 구분한다. Type은 NFR이고, Derived는 승인된 상위 요구에서 필요한 조건을 도출했다는 뜻이다. 이 문서 작성으로 서비스·설정·데이터·공유 dist를 변경하지 않았다.

## Sources

- [상위 요구사항](../../inception/requirements-analysis/requirements.md): 이 intent의 NFR1~NFR6와 FR1~FR6. 상위 문서의 승인 이력과 현재 결정 등록부를 함께 적용한다.
- `docs/decision-register.md`: D-070(환경 분리·개발 루프), D-071(테스트 우선), D-077(systemd), D-104(DS-027 화면 수용), D-105(릴리스 분리), D-106(자동 복구와 시간 목표).
- `docs/09-feature-design-coverage-and-backlog.md`: DS-030·§8.8·§8.9. `docs/06-deployment-and-operations.md` §7의 현재 배치·제약과 §7.2의 후속 운영 기준.
- [확인된 답변](nfr-requirements-questions.md): 사용자 메시지 82f2c780의 자동 복구 선택과 60ec5e76의 요약 확인. 실제 서비스 전환 승인은 별도다.
- `aidlc/spaces/default/codekb/toyproj_notify_me/technology-stack.md`: 현재 기술 구성 참고. 현재 실행 버전의 확정 증거로 단독 사용하지 않는다.

## 관측 범위

새 외부 대시보드·사업자·수신 채널은 추가하지 않는다. 기존 systemd·journald와 로컬 명령으로 전환·복구의 실제 상태를 확인할 수 있게 한다. 정상 기동·잘못된 버전·복구 성공·복구 실패·시간 초과·미수행을 구분한다.

## 상세 기준

| ID | Type | Origin | Status | 기준·도출 근거 | 판정·검증 |
|---|---|---|---|---|---|
| NFR6.1 | NFR | Derived | Proposed | 작업 식별·기준/후보/복구 릴리스·안전한 경로/해시·현재 단계·UTC 시각·단조 경과 시간·결과를 연결한다. 상위 NFR6·FR6와 D-106의 시간 판정에 필요하다. | 정상·실패 리허설 기록에서 어느 버전을 시도했고 현재 무엇이 실행되는지, 시작/종료/총 시간과 실패 단계가 재구성돼야 한다. 누락·오래된 기록을 새 작업의 성공 증거로 쓰지 않는다. |
| NFR6.2 | NFR | Derived | Proposed | 자동 확인은 프로세스 존재뿐 아니라 로컬 준비 상태·웹/API의 동일 릴리스·영속 대상 연결을 안전한 방법으로 확인한다. 상위 FR4.2·FR5.2 및 NFR6의 실제 상태 판정에 필요하다. | 잘못된 root·다른 API 버전·200 응답만 가능한 잘못된 페이지·DB 연결 불가·확인 timeout 사례를 성공으로 분류하지 않는다. 로컬 헬스체크를 외부 공개하거나 업무 데이터를 자동 조작하지 않는다. |
| NFR6.3 | NFR | User | Proposed | 자동 복구 실패·시간 초과에는 운영자가 확인할 오류·현재 상태·수동 복구 안내를 남기고, 완료 시 실제 적용/미적용·사용자 확인·잔여 작업을 반환한다. D-106 및 상위 FR6를 적용한다. | 실패/불일치/미수행이 로컬 명령과 기록에서 구분되고 수동 복구 안내가 실제 보존 경로·버전을 가리켜야 한다. 릴리스 준비 완료를 사용 서비스 적용 완료로 표현하지 않는다. 민감값은 [보안 기준](security-requirements.md)의 NFR3.3을 적용한다. |

## 검증·운영 인계

다음 설계에서 안전한 상태 확인 명령·기록 형식·로그 확인 명령·수동 복구 안내를 정한다. 300초의 성공 판정은 [복구 기준](reliability-requirements.md)의 NFR4.3에 일치시킨다. 기록만 남기고 준비 상태를 확인하지 않은 경우는 성공이 아니다. 현재 자동 관측·실제 전환·운영 기록 검증은 미수행이다.

## Assumptions & Open Questions

사용자에게 상시 외부 알림을 보내는 새 요구는 없다. D-098(로컬 운영 보고/장애 기록)의 기존 범위와 구분한다.
