---
layout: review
title: "DS-030 자동 검증과 적용 전 통과 기준"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/ci-pipeline/quality-gates.md"
permalink: "/reviews/261127-release-build-isolation/ci-pipeline/20261130-034750264456/02-quality-gates/"
---

# DS-030 자동 검증과 적용 전 통과 기준

## Sources

- [확인한 구성](ci-pipeline-questions.md), [승인된 인프라](../infrastructure-design/infrastructure-specification.md), [빌드·전환 설계](../infrastructure-design/cicd-pipeline.md), [관측 설계](../infrastructure-design/monitoring-design.md).
- 프로젝트 루트 `.github/workflows/u1-app-ci.yml`, `package.json`, `vitest.config.ts`, `playwright.config.ts`, `docs/08-test-strategy.md`. DS-030과 D-070·D-071·D-077·D-104·D-105·D-106의 승인 경계를 유지한다.
- GitHub 공식 [기본 실행 환경 변수](https://docs.github.com/en/actions/reference/workflows-and-actions/variables): RUNNER_ENVIRONMENT의 github-hosted/self-hosted 의미를 확인했다. 새 CI 제품·자격 증명·실행기는 추가하지 않는다.

## 현재 자동 검증

| 순서 | 명령/기준 | 실패 시 |
|---|---|---|
| 실행기 | 호스팅 실행기 조건 확인 | 자체 실행기/변수 누락 거부 |
| 입력 | 읽기 checkout, 실제 commit·Node·OS 기록 | 입력을 식별할 수 없으면 통과 아님 |
| 의존물 | npm ci, lockfile 사용 | 실패 종료. 사용 node_modules 공유 없음 |
| 준비 | 기존 Caddy·Playwright Chromium 준비 | 실패 종료. 운영 프록시 설치/변경이 아님 |
| 전체 타입/빌드 | npm run verify:u1 안 typecheck→build | 실패 종료. 호스팅 workspace의 dist만 변경 |
| 전체 시험 | test:coverage→test:e2e | 실패 종료. Vitest lines 80 유지, E2E workers 1 |
| 승인 후 확인 | 실제 GitHub commit/run 결과 대조 | 실패/미수행을 통과로 표시하지 않음 |

기존 명령에는 별도 lint script가 없다. 새로운 lint·SAST·외부 제공자·artifact registry를 만들어 범위를 확대하지 않는다. Android는 Kotlin 관련 변경 시 기존 별도 workflow를 따른다. 자료·fixture·시험용 키는 synthetic이며 실제 사용자나 운영 비밀을 가져오지 않는다.

## 상세 기준별 현재 적용과 후속 검증

다음 표는 완료 선언이 아니라 기준별 책임 분리다. 후속이라고 적힌 구현/검증은 실제 서비스 적용을 승인받기 전에 충족해야 한다.

| ID | 기준 | 현재 적용/후속 검사 |
|---|---|---|
| NFR1.1 | 실행기와 작업 공간 분리 | CI는 호스팅 작업 공간. 로컬 격리 경로/의존물 가드는 후속 구현·검증 |
| NFR1.2 | 사용 대상 전후 불변 | 호스팅 CI는 운영 접속 없음. 로컬 build 전후 해시/PID/영속 참조 검증은 후속 |
| NFR1.3 | synthetic 자료·임시 DB·가짜 인증 | 기존 fixture 유지. 운영 설정 오염 거부 부정 사례는 후속 격리 검증 |
| NFR1.4 | 전환 단일 소유자 | CI에 전환 없음. 대상 잠금·세대·오래된 작업 거부는 배포 도구 검증 |
| NFR2.1 | 최신 사용자 자료 보존 | CI는 임시 자료만. A 복구 후 같은 최신 자료 보존은 synthetic 리허설 |
| NFR2.2 | DS-027·주소·계정·타 세션 보존 | 커밋된 입력만 CI 검증. 초기 복구본 정합/사용자 화면 확인은 별도 |
| NFR3.1 | 번들 허용 목록·경로/해시 | CI가 전체 workspace/자료를 게시하지 않음. 고정 릴리스 안전 패키징은 후속 |
| NFR3.2 | 비밀·권한 유지 | contents: read·persist-credentials: false, 운영 비밀 추가 없음. root 경계는 환경 준비 |
| NFR3.3 | 민감값 없는 로컬 관측 | 허용한 commit/도구/OS만 기록, 환경 전체 출력 없음. 운영 로그 정제는 후속 |
| NFR4.1 | 기존 systemd 감독 | CI가 운영 unit에 접근하지 않음. 실제 감독·자동 시작·부팅은 후속 |
| NFR4.2 | 실패한 B를 A로 자동 복구 | 기동/정합 실패 검증은 제어 도구 구현 뒤 격리 리허설. 현재 미수행 |
| NFR4.3 | 총 300초 목표 | 가상 시계 경계와 실제 단조 시간·취소/종료 비용 검증은 후속. CI의 15분 job 상한과 다른 기준 |
| NFR4.4 | 유한한 재시도·수동 안내 | 재기동 제한 초기화 순서를 승인 설계에 반영. 구현/실패 리허설은 후속 |
| NFR5.1 | TDD·전체 검사·lines 80 | 기존 verify:u1와 Vitest lines 80 보존. Kotlin 변경 시 기존 Android 검증 |
| NFR5.2 | p95 500ms 동일 조건 비교 | 고정 synthetic 부하 비교는 후속 ARM64 검증. 이번 CI 구성 점검으로 통과 주장 안 함 |
| NFR5.3 | 자원/공간 입장 조건 | 로컬 CPU·메모리·디스크 기준은 승인 인프라 설계. 실제 제한 적용과 거부 시험은 후속 |
| NFR6.1 | 입력·버전·실행 결과 연결 | CI commit/Node/OS/architecture 기록 추가. 전환 job/manifest/단조 시간은 후속 |
| NFR6.2 | 복합 정상 판정 | HTTP 코드만으로 운영 성공 판정하지 않음. PID/경로/해시/영속 참조 검증은 후속 |
| NFR6.3 | 실제 적용·미수행·잔여 인계 | CI 설정 완료와 실제 run/운영 전환을 구분해 기록 |

## 승격 제한과 결과 해석

호스팅 x64 CI의 성공은 그 커밋의 테스트 성공이다. 현재 미커밋 작업·호스트의 ARM64 native 의존물·현재 사용 화면·실제 릴리스 A/B·비밀/권한·서비스 전환 성공을 대신하지 않는다. 여기서 생성한 dist를 ARM64 사용 릴리스로 그대로 게시하지 않는다.

운영에 필요한 고정 패키지·제어 도구·관리자 권한 경계·정상/실패/중단 리허설은 후속 배포 및 환경 준비에서 구현·검증한다. 실제 전환 전에는 초기 A 입증, B 입력 범위와 manifest, 구체 변경/복구 명령, 사용자 승인이 필요하다. DB 초기화·migration·과거 백업 복원으로 시간 목표를 맞추지 않는다.

## 검증 증거와 Construction 경계

현재 구성의 점검 결과는 [구성 문서](ci-config.md#검증-결과), 단계 경계의 적용 범위/미수행은 [경계 점검](../../verification/phase-check-construction.md)에 기록한다. 일반 코드 생성/시험 단계·작업 단위가 이번 infra 계획에서 생략됐다는 이유로 가짜 통과 문서를 만들지 않는다.

## Assumptions & Open Questions

새 미결정 질문은 없다. CI 실행은 승인된 커밋 반영 후 확인하며, 운영 적용 준비의 미수행 항목은 위 표를 유지한다. 후속 단계로 이동하는 것과 운영 적용 승인은 다르다.
