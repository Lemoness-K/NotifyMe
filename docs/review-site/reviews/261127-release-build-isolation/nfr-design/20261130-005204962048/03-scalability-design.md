---
layout: review
title: "DS-030 단일 호스트의 작업 직렬화 설계"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-design/scalability-design.md"
permalink: "/reviews/261127-release-build-isolation/nfr-design/20261130-005204962048/03-scalability-design/"
---

# DS-030 단일 호스트의 작업 직렬화 설계

## Sources

- 승인된 [성능 기준](../nfr-requirements/performance-requirements.md), [보안 기준](../nfr-requirements/security-requirements.md), [운영 규모 기준](../nfr-requirements/scalability-requirements.md), [복구 기준](../nfr-requirements/reliability-requirements.md), [운영 기록 기준](../nfr-requirements/observability-requirements.md), [기술·검증 기준](../nfr-requirements/tech-stack-decisions.md).
- [사용자가 확인한 설계 요약](nfr-design-questions.md). 프로젝트 루트의 `docs/decision-register.md` D-070·D-071·D-077·D-104·D-105·D-106, `docs/09-feature-design-coverage-and-backlog.md` DS-030·§8.8·§8.9, `docs/06-deployment-and-operations.md` §7.
- 현재 구성 근거: `src/server/main.ts`, `src/server/http.ts`, `src/server/config.ts`, `package.json`, `deploy/u1/`. 예제 서비스 설정은 실제 사용 설정과 구분한다.

## 규모와 공유 자원

현재 하나의 호스트와 기존 systemd 애플리케이션·Caddy·영속 DB를 유지한다. 수평 확장·부하 분산·샤딩·자동 증설은 이 변경의 목표에 필요하지 않다. 빌드와 사용 실행을 경로·의존성·포트로 분리하되 CPU·메모리·디스크는 공유한다. 자원 부족은 대기 없는 거부로 처리하고 이전 릴리스·백업을 자동 삭제하지 않는다.

## 하나의 변경 소유자

NFR1.4: 물리적인 사용 대상을 정규화한 식별자로 잠금 경로를 정한다. 작업마다 다른 잠금 파일을 만드는 방식은 사용하지 않는다. flock 기반 비대기 배타 잠금은 전환·확인·복구·확정까지 하나의 소유자가 유지한다. 추가 프로세스 감독자를 만들지 않고 전환 조정 작업만 기존 systemd 아래 독립 실행한다.

잠금과 별도로 보호된 진행 기록에 작업 ID·세대·이전/후보 릴리스·예상 설정 해시·진행 단계·마감 시각을 보존한다. 잠금이 풀려도 미완료 기록이 있으면 새 후보 작업을 거부한다. 같은 작업의 복구 실행만 잠금을 얻어 기록을 재검증하고 이전 버전 복구를 이어간다. 종료된 작업의 오래된 후속 명령은 세대와 기대 해시 불일치로 거부한다. 외부 설정 변경을 발견하면 덮어쓰지 않고 수동 대응 상태를 남긴다.

## 제한과 실패 영역

릴리스 게시와 정리도 전환 중 선택 자료를 변경할 수 없게 한다. 자동 정리는 제공하지 않으며 후속 수동 정리 시 현재·이전·진행 중 참조 릴리스는 삭제할 수 없다. 빌드 잠금과 사용 대상 잠금은 목적을 구분하며 빌드는 전환 대기 시간을 늘리지 않는다.

동시 요청·오래된 작업·잠금 보유자 종료·복구 중 새 요청을 synthetic 리허설로 재현한다. 정상 서비스는 경쟁 요청 때문에 재시작되지 않아야 한다. 규모 확장은 향후 별도 설계로 다루고 지금의 단일 DB와 업무 모델을 변경하지 않는다.

## Assumptions & Open Questions

로컬 flock 사용 가능성은 확인했으나 최종 잠금/기록 경로·권한·서비스 작업 연결은 다음 단계에서 확정한다. 여러 호스트의 분산 잠금은 적용 범위 밖이다.
