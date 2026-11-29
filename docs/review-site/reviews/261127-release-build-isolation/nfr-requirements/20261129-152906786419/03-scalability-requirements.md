---
layout: review
title: "DS-030 운영 규모와 동시 작업 경계"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-requirements/scalability-requirements.md"
permalink: "/reviews/261127-release-build-isolation/nfr-requirements/20261129-152906786419/03-scalability-requirements/"
---

# DS-030 운영 규모와 동시 작업 경계

문서 상태: 상세 운영 기준 제안. 각 행의 Status는 이 단계 승인 전 `Proposed`이며, 상위 결정의 승인 또는 실제 검증 통과와 구분한다. Type은 NFR이고, Derived는 승인된 상위 요구에서 필요한 조건을 도출했다는 뜻이다. 이 문서 작성으로 서비스·설정·데이터·공유 dist를 변경하지 않았다.

## Sources

- [상위 요구사항](../../inception/requirements-analysis/requirements.md): 이 intent의 NFR1~NFR6와 FR1~FR6. 상위 문서의 승인 이력과 현재 결정 등록부를 함께 적용한다.
- `docs/decision-register.md`: D-070(환경 분리·개발 루프), D-071(테스트 우선), D-077(systemd), D-104(DS-027 화면 수용), D-105(릴리스 분리), D-106(자동 복구와 시간 목표).
- `docs/09-feature-design-coverage-and-backlog.md`: DS-030·§8.8·§8.9. `docs/06-deployment-and-operations.md` §7의 현재 배치·제약과 §7.2의 후속 운영 기준.
- [확인된 답변](nfr-requirements-questions.md): 사용자 메시지 82f2c780의 자동 복구 선택과 60ec5e76의 요약 확인. 실제 서비스 전환 승인은 별도다.
- `aidlc/spaces/default/codekb/toyproj_notify_me/technology-stack.md`: 현재 기술 구성 참고. 현재 실행 버전의 확정 증거로 단독 사용하지 않는다.

## 적용 규모

현재 단일 Raspberry Pi·단일 SQLite·systemd 프로세스 감독 구성을 유지한다. 자동 확장·다중 서버·새 컨테이너나 분산 배포를 이번 작업에 추가하지 않는다. 개발 복사본·릴리스가 늘어나도 현재 서비스와 이전 복구용 릴리스를 덮어쓰거나 정리하지 않는다. 공간 부족 시의 처리는 [자원 기준](performance-requirements.md)의 NFR5.3을 따른다.

## 상세 기준

| ID | Type | Origin | Status | 기준·도출 근거 | 판정·검증 |
|---|---|---|---|---|---|
| NFR1.4 | NFR | Derived | Proposed | 동일 사용 대상의 릴리스 선택·서비스/프록시 전환·복구를 동시에 수행하는 작성자는 최대 하나다. 다른 세션의 변경이 감지되면 덮어쓰지 않는다. 상위 FR4.3(겹치는 전환 실패 처리), NFR1(격리), FR1.2(타 변경 보존)에 필요하다. | 같은 대상에 두 전환 또는 전환과 복구를 겹쳐 실행하는 synthetic 사례에서 하나만 실행되고 다른 작업은 명확히 거부/대기하며, 선택 릴리스·설정이 혼합되지 않는다. 오래된 작업이 새 작업의 완료 결과를 덮어쓰지 않는다. 잠금·중단 복구 방식은 다음 설계에서 명시한다. |

## 검증과 후속 설계

개발/테스트 복사본은 자신의 임시 DB·포트·산출물을 사용한다. 한 사용 대상의 전환 동시성 제한은 독립 테스트 프로세스나 일반 사용자 요청의 수를 제한한다는 뜻이 아니다. 배포 대상 식별·직렬화·다른 변경 탐지·디스크 부족 처리 방법은 인프라 설계로 연결한다. 현재 동시성·용량 검증은 미수행이다.

## Assumptions & Open Questions

성장량·일일 요청 수·부하 수치를 가정하지 않는다. 향후 확장이 필요하면 별도 작업으로 판단한다.
