---
layout: review
title: "DS-030 상태 확인과 운영 기록 설계"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-design/observability-design.md"
permalink: "/reviews/261127-release-build-isolation/nfr-design/20261130-005204962048/05-observability-design/"
---

# DS-030 상태 확인과 운영 기록 설계

## Sources

- 승인된 [성능 기준](../nfr-requirements/performance-requirements.md), [보안 기준](../nfr-requirements/security-requirements.md), [운영 규모 기준](../nfr-requirements/scalability-requirements.md), [복구 기준](../nfr-requirements/reliability-requirements.md), [운영 기록 기준](../nfr-requirements/observability-requirements.md), [기술·검증 기준](../nfr-requirements/tech-stack-decisions.md).
- [사용자가 확인한 설계 요약](nfr-design-questions.md). 프로젝트 루트의 `docs/decision-register.md` D-070·D-071·D-077·D-104·D-105·D-106, `docs/09-feature-design-coverage-and-backlog.md` DS-030·§8.8·§8.9, `docs/06-deployment-and-operations.md` §7.
- 현재 구성 근거: `src/server/main.ts`, `src/server/http.ts`, `src/server/config.ts`, `package.json`, `deploy/u1/`. 예제 서비스 설정은 실제 사용 설정과 구분한다.

## 수집과 상관관계

NFR6.1: 기존 journald와 보호된 로컬 전환 기록을 사용한다. 새 외부 수집기·추적 서버·대시보드를 추가하지 않는다. 작업 ID를 빌드 식별·릴리스 manifest·전환·확인·복구 기록에 연결한다. 사용자 요청의 토큰이나 개인 식별자는 상관관계 키로 사용하지 않는다.

기록 필드는 작업 ID, 대상 식별, 세대, 이전/후보/확정 릴리스 ID, manifest 해시, 단계, UTC, boot ID, 단조 경과값, 해당 단계/전체 남은 시간, 결과, 정제된 오류 분류다. 상세 로컬 기록에만 허용된 절대 경로를 보관한다. 매 단계 경계에서 진행 기록을 원자적으로 지속하고, 로그 출력 실패로 정상 동작을 성공 처리하지 않는다. 기록이 불확실하면 추가 전환을 막고 실제 상태와 수동 대응을 남긴다.

## 지표와 판정

NFR6.2: [복구 설계](reliability-design.md)의 합성 정상 판정을 적용한다. health 204 하나나 프록시 200 하나만으로 새 버전 성공을 선언하지 않는다. 실행 경로·PID·정적 해시·프록시 설정·영속 대상 참조 중 하나라도 불일치하면 실패다. 각 확인은 마감 내 제한된 요청만 사용하고 원본 업무 응답을 저장하지 않는다.

서비스 재시작 시작부터 정상 B 또는 복구 A가 확인될 때까지의 단조 경과값이 핵심 지표다. 300초 이내이면서 합성 판정을 끝낸 경우만 시간 목표 통과다. 추가로 접근 제한부터의 영향 시간, 빌드 전후 사용 중 파일/프로세스 불변 여부, 복구 여부, 실패 단계, 남은 수동 작업을 기록한다. 호스트 정전이나 외부 제공자 전체 장애를 5분 보장 대상으로 표현하지 않는다.

## 종료와 수동 대응

NFR6.3·NFR4.4: 결과는 새 릴리스 적용 성공, 이전 릴리스 자동 복구, 자동 복구 실패/시간 초과, 사전 검사 거부, 미수행으로 구분한다. 자동 복구는 새 릴리스 적용 성공으로 집계하지 않는다. 실패 시 로컬 작업 종료 상태와 journald에 눈에 띄는 오류를 남기고 보호된 수동 안내 경로를 출력한다. 기존 운영 로그/상태 조회를 활용하며 새로운 메시지 전송이나 외부 알림 채널은 추가하지 않는다.

수동 안내는 현재 관측된 버전·서비스 상태·진행 단계, 유지해야 할 영속 대상, 검증된 A와 설정 위치, 잠금/미완료 작업 확인, 안전한 A 복구·확인·작업 종료 명령을 담는다. 정확한 명령은 인프라/배포 설계에서 작성하고 격리 환경에서 검증한다. 비밀 값을 명령에 포함하지 않는다.

로드맵 전달 자료에는 변경 범위, 실제 수행한 검증과 미수행 항목, 입력 revision과 릴리스 해시, 실제 적용 버전 또는 미적용, 복구 근거, 사용자 DS-027 확인, 잔여 작업을 분리해 쓴다. 이번 문서 작성은 서비스 적용 실적으로 기록하지 않는다.

## Assumptions & Open Questions

기존 journald 보존 정책을 유지한다. 실행 로그가 없어 검증 완료를 선언할 수 없으며 현재는 설계 검토 자료만 있다. 최종 수동 명령과 증거 보관 경로는 다음 단계에서 확정한다.
