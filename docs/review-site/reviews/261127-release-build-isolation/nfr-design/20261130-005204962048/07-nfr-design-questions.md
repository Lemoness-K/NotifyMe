---
layout: review
title: "DS-030 운영 안전성과 복구 설계의 확인 내용"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-design/nfr-design-questions.md"
permalink: "/reviews/261127-release-build-isolation/nfr-design/20261130-005204962048/07-nfr-design-questions/"
---

# DS-030 운영 안전성과 복구 설계의 확인 내용

## Sources

- 승인된 운영 기준: [성능](../nfr-requirements/performance-requirements.md), [보안](../nfr-requirements/security-requirements.md), [운영 규모](../nfr-requirements/scalability-requirements.md), [복구](../nfr-requirements/reliability-requirements.md), [운영 기록](../nfr-requirements/observability-requirements.md), [기술·검증](../nfr-requirements/tech-stack-decisions.md). 상세 기준 19개를 유지한다.
- 원본 결정은 프로젝트 루트 `docs/decision-register.md`의 D-106(자동 복구와 시간 목표), D-077(systemd 감독), D-070·D-071(격리·테스트 우선), D-104(DS-027 화면 수용)과 DS-030 전달 조건이다.
- 현재 코드: `src/server/main.ts`는 작업 디렉터리 기준 `dist/web`를 사용하고, `src/server/http.ts`의 `/internal/health`는 DB 연결 확인 뒤 204/503을 반환한다. 이 응답만으로 릴리스 일치를 판단하지 않는다.
- `deploy/u1/` 예제는 배포 경계 참고이며 실제 사용 서비스 설정의 원본이 아니다. 실제 경로·권한·서비스 설정은 다음 인프라 설계에서 재대조한다.
- 이 계획에서 생략된 기능 설계나 작업 단위의 내용을 만들어내지 않는다. 기존 웹/API·DB·인증·주소·접근 경계를 유지하며 실제 서비스 전환은 별도 승인 뒤에만 수행한다.

## 설계 판단과 범위

추가 사용자 정책 질문은 없다. 자동 복구·5분 목표와 보존·검증 범위는 이미 결정됐다. 아래는 그 기준을 만족시키는 설계안이며 아직 적용하거나 실제 동작을 검증한 것이 아니다. 단일 호스트 안의 검증 복사본·고정 릴리스·보호된 로컬 전환 기록을 사용하고 새 외부 서비스·DB 이전·캐시 서버를 도입하지 않는다.

최종 디렉터리·파일 권한·서비스 설정·실행 명령은 다음 인프라 설계에서 제시한다. 이번에는 패턴·논리적 책임·시간 예산·상태 확인과 실패 처리를 구체화한다.

## Consolidated Summary Confirmation

- 개발/테스트 복사본과 고정 릴리스를 분리하고 각자의 실행 의존 파일·생성 산출물도 독립시킨다. 사용 중인 공유 dist·DB·자격 증명을 복사본의 build/테스트가 참조하거나 덮어쓰지 못하도록 실제 경로·별칭·파일 정체성을 점검한다.
- 검증된 웹/API·실행 의존 파일·입력 revision·해시 목록을 하나의 릴리스로 고정한다. 준비 도중 실패한 릴리스를 선택하지 않고, 완료 릴리스와 이전 복구 자료는 덮어쓰거나 자동 삭제하지 않는다. 비밀·실사용 데이터는 묶지 않는다.
- 전환은 사용 대상마다 하나의 로컬 작업만 수행한다. 대화나 터미널 연결이 끊겨도 로컬 작업으로 상태 확인·복구를 이어가도록 하고, 작업이 재시작되면 보존한 진행 기록과 남은 시간으로 복구한다. 실패한 새 버전을 반복 적용하지 않는다.
- 총 300초는 새 버전 전환·확인에 최대 90초, 실패 시 이전 버전 복구·확인에 최대 180초, 마무리·안내 여유 30초로 배분한다. 새 버전이 먼저 실패하면 즉시 복구를 시작한다. 실제 단계별 최악 시간은 격리 리허설에서 검증하고 예산을 넘기면 실제 적용 준비 완료로 보지 않는다.
- 정상 판정은 기존 로컬 헬스체크의 204 응답뿐 아니라 서비스 PID·절대 실행/작업 경로·선택 릴리스와 고정 파일 해시·Caddy/Node 정적 응답·영속 대상 연결을 함께 대조한다. 외부에 새 상태 조회 경로를 공개하거나 실제 계정/업무 자료를 자동 테스트하지 않는다.
- 복구는 이전 릴리스와 서비스/프록시 설정을 되돌린다. DB·계정·키·권위 볼륨·백업·주소는 유지한다. 현재 웹과 실행 중 API가 같은 버전이라고 가정하지 않고, DS-027을 보존하는 복구 후보의 기동·호환·정합이 입증되지 않으면 실제 전환하지 않는다.
- 로그는 기존 로컬 운영 도구에 작업·버전·단계·경과 시간·실패 원인과 수동 복구 안내를 남긴다. 비밀을 제외하고 성공·복구·실패·미수행을 구분한다. 전체 추적·단위/API/E2E·시간 경계·중단 복구·성능 비교는 synthetic 데이터와 분리된 환경으로 검증한다.

이 설계안으로 운영 안전성과 복구 설계 문서를 작성해도 될까요?

- Looks correct
- Request changes

[Answer]: Looks correct
