---
layout: review
title: "DS-030 배포 구성과 도구 구현의 확인 내용"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-pipeline/deployment-pipeline-questions.md"
permalink: "/reviews/261127-release-build-isolation/deployment-pipeline/20261130-054733760071/04-deployment-pipeline-questions/"
---

# DS-030 배포 구성과 도구 구현의 확인 내용

## Sources

- 승인된 [자동 검증 구성](../../construction/ci-pipeline/ci-config.md), [품질 기준](../../construction/ci-pipeline/quality-gates.md), [인프라 명세](../../construction/infrastructure-design/infrastructure-specification.md), [빌드·전환 설계](../../construction/infrastructure-design/cicd-pipeline.md).
- D-070·D-071·D-077·D-104·D-105·D-106과 DS-030의 원본은 프로젝트 루트 docs/decision-register.md 및 docs/09-feature-design-coverage-and-backlog.md다. 이미 정한 단일 호스트·관리자 소유 릴리스·기존 서비스/자료 보존·자동 복구·총 300초·별도 실제 적용 승인을 유지한다.
- 사용자 메시지 7742a762의 자동 검증 구성 승인으로 원격 master에 50c77bc017000615892d82e66aa5449f89bfe247을 반영했다. 실제 GitHub 검증은 https://github.com/Lemoness-K/NotifyMe/actions/runs/46350800031 에서 성공했다. [후속 실행 기록](../../verification/ci-run-50c77bc.md)에 파일 35개·테스트 244개, lines 86.89%, E2E 5개 통과와 x64/Node 버전을 남겼다.
- 현재 프로젝트에는 DS-030 고정 릴리스/전환 도구 구현이 없다. 기존 deploy/u1·u5와 사용자 서비스 설정은 참고하며 변경하지 않는다.

## 기존 결정과 이번 구현 범위

추가 사용자 정책 질문은 없다. 다음은 승인된 설계를 실행 가능한 로컬 배포 구성으로 옮길 최소 구현안이다. GitHub에서 운영 서버에 자동 접속하거나 커밋만으로 사용 버전을 바꾸는 기능은 추가하지 않는다. 새 외부 서비스·artifact registry·제품 feature flag도 필요하지 않다.

| 구분 | 만들 내용 | 실제 변경 경계 |
|---|---|---|
| 배포 구성 | cd-config.md·deployment-strategy.md·rollback-runbook.md, 환경별 승격/승인 표 | 이번 단계 기록 |
| 제어 도구 | deploy/ds030/release-control.mjs와 책임별 보조 모듈 | 기존 Node 표준 모듈 사용, 새 패키지 없음. plan/publish/begin/resume/recover/verify/status/cleanup 계약 구현 |
| 격리 검증 | scripts/ds030-verify-isolated.mjs | 사용 경로와 독립된 입력/의존물/산출물/임시 DB/가짜 제공자만 허용. 공유 dist 실행 거부 |
| 서비스 설정 | deploy/ds030/templates 아래 지속/임시 drop-in·독립 작업 템플릿 | 저장소 파일만 작성. /opt·/var/lib·사용 unit·프록시에 설치하지 않음 |
| 테스트 | tests/ds030 아래 Node 기본 테스트 | synthetic 임시 루트·가짜 서비스 적용부로 실패 사례를 먼저 확인. 운영 명령 실행 없음 |
| CI 연결 | 기존 앱 workflow에 DS-030 도구 테스트 명령 연결 | 기존 verify:u1·lines 80%는 유지. 운영 배포 작업 추가 없음 |
| 실행 안내 | deploy/ds030/README.md | 아직 설치되지 않은 도구와 실제 설치/전환 명령을 명확히 구분 |

보조 모듈의 파일 분할은 구현 중 책임에 맞춰 정하되 위 경계를 넘지 않는다. 기존 제품 소스·Prisma schema·DS-027 화면·다른 세션의 변경을 수정/커밋하지 않는다. 입력 manifest는 승인된 파일 범위와 실제 해시를 요구하며 현재 Git HEAD나 전체 미커밋 작업 트리를 묵시적인 릴리스 입력으로 사용하지 않는다.

## 검증과 적용 경계

| 검증 단계 | 이번에 수행할 것 | 후속에 남는 것 |
|---|---|---|
| 도구 로직 | 경로/별칭·허용 목록·해시·미완성 후보·ID 충돌·journal·잠금·세대·시간/중단/복구 부정 사례 | 실제 호스트 파일 권한·관리자 설치 |
| 서비스 적용부 | 명령 allowlist·기대 설정/선택·기동 제한 초기화·잔여 job 취소 순서를 가짜 적용부로 검증 | 별도 unit/포트의 실제 systemd·Caddy 리허설 |
| 데이터 보존 | synthetic 현재 자료를 유지하는 전환/복구, DB 복원/초기화 경로가 없음을 확인 | 초기 A와 현재 사용 화면·실제 영속 참조의 적합성 입증 |
| 시간 | 가짜 단조 시계로 90/180/30과 300초 경계, 재개 때 마감 초기화 금지 | 실제 명령 지연·종료·부팅과 총 300초 실측 |
| 제품 회귀 | 커밋 입력은 기존 CI. 로컬 생성물을 쓰는 검사는 독립 복사본에서만 실행 | 미커밋 입력 범위 확정·ARM64 실제 패키지 기동·사용자 화면 확인 |

관리자 권한으로 앱/의존물 코드나 install hook을 실행하지 않는다. 제어 도구는 고정 대상 프로파일·설치 경로·소유권·버전/해시·작업 상태를 검사하며 임의 shell·unit·파일 경로를 받는 우회 인터페이스를 만들지 않는다. 운영 적용 전제가 부족하면 거부하고 수동 대응 근거를 남긴다.

## Consolidated Summary Confirmation

- 기존 CI 성공을 운영 배포와 분리하고, 승인된 ARM64 입력과 웹/API·의존물·고정 실행 파일·해시 목록을 하나의 릴리스로 준비하는 로컬 구성을 만든다. 현재 미커밋 작업은 임의로 편입하거나 수정하지 않는다.
- 독립 복사본에서만 빌드/검증하게 하는 명령과, 경로·해시·완성 상태를 검사하는 릴리스 도구를 구현한다. 기존 Node 표준 기능을 사용하고 새 패키지·외부 저장소·제품 기능은 추가하지 않는다.
- 대상 잠금·작업 기록·기대 설정/버전·90/180/30초 예산·중단 재개·실패 시 A 복구·최종 상태 확인을 제어 도구에 연결한다. 관리자 소유 고정 경로와 두 기존 서비스만 허용하는 설정 템플릿을 작성하되 실제 설치/재시작은 하지 않는다.
- 안전한 실패 사례를 먼저 테스트하고 구현해 통과시킨다. 합성 자료와 가짜 서비스 적용부로 경로 오염·불완전 후보·동시/오래된 작업·기동 제한 소진·취소·중단·300초 경계·복구 실패를 검증하고 기존 CI에 도구 테스트를 연결한다.
- 배포 구성·전략·복구 안내에 환경별 승인 조건과 구체 명령을 정리한다. 정상 A 확인 뒤 프록시 A를 기동하고 DB·계정·키·권위 저장소·백업·주소를 되돌리거나 초기화하지 않는다. 초기 복구본이 입증되지 않으면 실제 이관을 막는다.
- 실제 관리자 설치·별도 unit/포트의 systemd/Caddy 리허설·ARM64 패키지·부팅·300초 실측·사용자 화면 확인은 다음 환경 준비와 실제 적용 승인에서 수행한다. 이번 도구 시험을 운영 복구 성공으로 표시하지 않는다.

이 내용대로 배포 구성과 도구·테스트를 작성할까요?

- Looks correct
- Request changes

[Answer]: Looks correct
