---
layout: review
title: "DS-030 성능과 자원 격리 설계"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-design/performance-design.md"
permalink: "/reviews/261127-release-build-isolation/nfr-design/20261130-005204962048/01-performance-design/"
---

# DS-030 성능과 자원 격리 설계

## Sources

- 승인된 [성능 기준](../nfr-requirements/performance-requirements.md), [보안 기준](../nfr-requirements/security-requirements.md), [운영 규모 기준](../nfr-requirements/scalability-requirements.md), [복구 기준](../nfr-requirements/reliability-requirements.md), [운영 기록 기준](../nfr-requirements/observability-requirements.md), [기술·검증 기준](../nfr-requirements/tech-stack-decisions.md).
- [사용자가 확인한 설계 요약](nfr-design-questions.md). 프로젝트 루트의 `docs/decision-register.md` D-070·D-071·D-077·D-104·D-105·D-106, `docs/09-feature-design-coverage-and-backlog.md` DS-030·§8.8·§8.9, `docs/06-deployment-and-operations.md` §7.
- 현재 구성 근거: `src/server/main.ts`, `src/server/http.ts`, `src/server/config.ts`, `package.json`, `deploy/u1/`. 예제 서비스 설정은 실제 사용 설정과 구분한다.

## 빌드와 실행 자원의 경계

NFR1.1·NFR1.2·NFR1.3·NFR5.3: 개발/테스트는 전용 소스 복사본, node_modules, Prisma 생성물, dist, 임시 DB, 가짜 제공자, 별도 포트와 인증 설정을 사용한다. 출력 경로만 바꾸고 의존 디렉터리를 공유하는 방식은 build와 typecheck의 Prisma 생성 부작용을 차단하지 못하므로 채택하지 않는다. 실행 전 realpath 및 파일 정체성으로 사용 경로와 겹침을 거부한다. 파일 링크 정책은 보안 설계를 따른다.

빌드는 한 번에 하나만 허용하고 가능한 환경에서는 nice/ionice로 우선순위를 낮춘다. 이는 서비스 자원 보장의 대체물이 아니다. 시작 전 사용 가능한 메모리·디스크·서비스 상태를 확인하고, 릴리스와 작업 복사본·테스트 DB·기존 복구본을 함께 유지할 공간이 없으면 시작하지 않는다. 보존 자료나 다른 세션 파일을 삭제해 공간을 확보하지 않는다. 구체 자원 한계와 측정 명령은 인프라 설계에서 호스트 근거로 고정한다.

## 응답 시간과 비교 방법

NFR5.2: 기존 p95 500ms 기준을 유지한다. 분리된 동일 환경에서 동일 synthetic 자료·요청 순서·동시성·준비 구간과 표본 수로 기준 릴리스와 후보를 비교한다. 측정 전에 부하 계획을 고정하며, 각 요청 결과와 p95 산식·측정 조건을 보관한다. 운영 서비스에 부하를 보내거나 현재 수치가 충족됐다고 추정하지 않는다. 기동 검사와 부하 검사는 별개이며 운영 전환의 300초 안에 전체 성능 시험을 끼워 넣지 않는다.

애플리케이션의 쿼리·연결 풀·캐시·비동기 작업·정적 파일 캐시 정책은 그대로 둔다. 이번 목적을 위해 CDN·Redis·추가 DB나 큐를 도입하지 않는다. 성능 저하가 발견되면 릴리스 선택을 막고 원인을 기록한다.

## 시간 예산과 검증

NFR4.3: 재시작 요청부터 후보 확인 90초, 필요 시 복구 확인 180초, 기록·안내 여유 30초다. 명령과 HTTP 요청마다 남은 단계·전체 시간을 상한으로 전달한다. 자세한 중단·복구 규칙은 [복구 설계](reliability-design.md)를 따른다.

NFR5.1: 테스트는 실패 사례를 먼저 마련하고 분리 환경에서 typecheck·단위·API·E2E 및 전체 lines 80% 기준을 검증한다. Kotlin 변경이 없다면 관련 검증을 새로 요구하지 않는다. 공유 체크아웃에서 build·verify:u1·생성물을 쓰는 typecheck를 실행하지 않는다. 정상/실패/시간 경계 리허설, 빌드 전후 사용 중 파일 해시·PID·기동 시각·영속 대상 불변 검사를 통과해야 한다.

## Assumptions & Open Questions

현재 수치는 측정 결과가 아닌 수용 기준이다. 자원 여유·실제 명령의 최대 시간·성능 표본 계획은 후속 인프라와 검증 단계에서 확정한다. 전환 승인과 운영 성능 측정은 미수행이다.
