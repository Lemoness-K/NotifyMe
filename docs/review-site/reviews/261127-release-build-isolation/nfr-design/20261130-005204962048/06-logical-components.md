---
layout: review
title: "DS-030 논리 구성요소와 실패 경계"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-design/logical-components.md"
permalink: "/reviews/261127-release-build-isolation/nfr-design/20261130-005204962048/06-logical-components/"
---

# DS-030 논리 구성요소와 실패 경계

## Sources

- 승인된 [성능 기준](../nfr-requirements/performance-requirements.md), [보안 기준](../nfr-requirements/security-requirements.md), [운영 규모 기준](../nfr-requirements/scalability-requirements.md), [복구 기준](../nfr-requirements/reliability-requirements.md), [운영 기록 기준](../nfr-requirements/observability-requirements.md), [기술·검증 기준](../nfr-requirements/tech-stack-decisions.md).
- [사용자가 확인한 설계 요약](nfr-design-questions.md). 프로젝트 루트의 `docs/decision-register.md` D-070·D-071·D-077·D-104·D-105·D-106, `docs/09-feature-design-coverage-and-backlog.md` DS-030·§8.8·§8.9, `docs/06-deployment-and-operations.md` §7.
- 현재 구성 근거: `src/server/main.ts`, `src/server/http.ts`, `src/server/config.ts`, `package.json`, `deploy/u1/`. 예제 서비스 설정은 실제 사용 설정과 구분한다.

## 구성요소 목록

| 구성요소 | 책임·소유 경계 | 실패 영향과 격리 |
|---|---|---|
| 분리된 개발/테스트 복사본 | 전용 소스·의존성·생성물·synthetic DB/인증·포트에서 검증 | 빌드 실패가 사용 dist·실행 의존물·자료를 수정하지 못함 |
| 릴리스 작성기 | 허용 목록 패키징·manifest·입력 해시·완성 검사 | 미완성은 임시 영역에만 남고 사용 선택에 들어가지 못함 |
| 고정 릴리스 저장소/확정 선택 | 완료 릴리스·복구 설정 보존, 원자적 선택 | 실행 계정은 수정 불가, 이전 릴리스 자동 삭제 없음 |
| 로컬 전환 조정 작업 | 대상 잠금·세대·마감·후보 시도·복구 1회 | 대화/터미널과 분리, 끊기면 같은 작업의 복구만 제한 재개 |
| 기존 systemd·Caddy 적용부 | 단일 프로세스 감독·임시 경로 고정·일시 접근 제한 | 부팅은 확정 선택, 혼합 웹/API 방지, 실제 권한은 후속 설계 |
| 정상 확인기 | PID/경로/해시·Node/Caddy 응답·영속 참조 합성 판정 | 제한된 로컬 읽기, 실제 업무/계정 합성 시험 없음 |
| 보호 기록·journald | 작업/시간/오류/수동 안내 | 앱 비밀·개인자료 제외, 미완료 기록은 다음 전환 차단 |
| 기존 앱·영속 저장소·인증 | 제품 기능과 자료 유지 | DB schema/내용·키·권위 볼륨·백업은 릴리스 복구 대상 밖 |

## 경계 간 계약

개발 복사본 → 작성기는 검증된 산출물과 입력 식별만 전달한다. 작성기 → 저장소는 내부 경로·해시·완성 조건을 만족한 새 ID만 게시한다. 조정 작업은 A/B ID와 기대 설정 해시를 받고 원본 비밀을 출력하지 않는다. 확인기는 합성 판정 결과와 정제된 실패 원인만 돌려준다. 앱 감독은 systemd 한 곳이 맡고, 전환 작업은 새 앱 감독자가 아니다.

NFR1.1·NFR1.2·NFR1.3은 복사본 경계와 전후 불변 검사, NFR1.4는 단일 대상 잠금/세대, NFR2.1·NFR2.2는 영속 자료와 복구본 경계, NFR3.1~NFR3.3은 패키징/권한/기록 경계에 연결한다. NFR4.1~NFR4.4는 감독·전환·복구·마감, NFR5.1~NFR5.3은 분리 검증·성능·자원 입장 조건, NFR6.1~NFR6.3은 작업 기록·합성 판정·전달 자료에 연결한다. 세부 연결은 traceability.json의 개별 행으로 보존한다.

## 최소 변경 선택과 다음 설계

출력 경로만 변경하면 의존물 생성 부작용과 공유 dist 제공 문제가 남는다. 독립 의존물을 가진 복사본과 고정 웹/API 릴리스, 기존 systemd/Caddy의 선택 경계만 추가하는 구성을 채택한다. 컨테이너 플랫폼·클라우드·분산 조정 저장소·추가 캐시·DB 이전은 도입하지 않는다. 이 작업에서 생략된 기능 설계·작업 단위 문서를 만들어 사실처럼 인용하지 않는다.

인프라 설계는 실제 사용 서비스/프록시의 경로·권한·부팅 방식, 복사본/릴리스/잠금/기록 위치, 임시 설정과 확정 선택 연결, 유한한 서비스/HTTP 제한, 자원 입장 기준, 구체 전환·복구 명령을 정한다. 이후 구현/격리 검증과 배포 계획에서 증거를 모은다. 현재 서비스는 그대로이며 실제 전환 승인과 사용자 화면 확인은 남아 있다.

## Assumptions & Open Questions

단일 호스트와 기존 서비스 감독을 전제로 한다. 실제 사용 버전의 혼합 가능성과 DS-027 복구 후보 적합성은 아직 해소되지 않은 적용 전제다. Q-081은 D-106으로 해결됐으며 새 사용자 정책 질문은 없다.
