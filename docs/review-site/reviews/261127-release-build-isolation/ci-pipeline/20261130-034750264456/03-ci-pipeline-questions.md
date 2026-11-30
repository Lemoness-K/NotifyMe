---
layout: review
title: "DS-030 자동 빌드·검증 구성의 확인 내용"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/ci-pipeline/ci-pipeline-questions.md"
permalink: "/reviews/261127-release-build-isolation/ci-pipeline/20261130-034750264456/03-ci-pipeline-questions/"
---

# DS-030 자동 빌드·검증 구성의 확인 내용

## Sources

- 승인된 [인프라 명세](../infrastructure-design/infrastructure-specification.md), [운영 상태 확인](../infrastructure-design/monitoring-design.md), [빌드·전환 절차](../infrastructure-design/cicd-pipeline.md). 사용자 메시지 a6b42cf9가 인프라 설계를 승인했고 승인 문서는 원격 master의 bb60f347012cff2917ae6e20763a1220141c373e에 반영했다.
- 현재 `.github/workflows/u1-app-ci.yml`, `.github/workflows/android-u4-ci.yml`, `package.json`, `vitest.config.ts`, `playwright.config.ts`, synthetic fixture 코드. 프로젝트 루트 `docs/08-test-strategy.md`와 D-070·D-071·D-077·D-104·D-105·D-106 및 DS-030을 유지한다.
- 이 infra 계획은 코드 생성·일반 빌드/시험 단계를 생략했다. 해당 단계의 결과 문서나 작업 단위가 존재한다고 가정하지 않고 현재 저장소의 검증 명령과 승인된 설계를 사용한다.

## 현황과 최소 변경 판단

| 항목 | 현재 근거 | 처리 |
|---|---|---|
| 도구 | 기존 GitHub Actions의 ubuntu-24.04 호스팅 실행기, contents: read, Node 24 | 새 CI 서비스·자체 호스팅 실행기를 만들지 않는다. 운영 호스트와 연결하지 않는다. |
| 실행 | npm ci → Caddy/Chromium 준비 → npm run verify:u1 | 기존 전체 typecheck·build·coverage·브라우저 E2E를 유지한다. 공유 checkout에서는 실행하지 않는다. |
| 기준 | Vitest 전체 lines 80, synthetic SQLite/fake provider, E2E workers 1 | 기준을 낮추거나 운영 자료를 넣지 않는다. Kotlin 변경 시 기존 Android 검증을 별도 적용한다. |
| 변경 감지 | 기존 src/prisma/tests/package/deploy u1/u5 경로와 수동 실행 지원 | deploy/ds030/**와 scripts/**를 push/pull_request 양쪽 감지에 추가한다. 기존 브랜치 방식은 유지한다. |
| 자격 증명 | 읽기 토큰만 필요, 앱 운영 비밀 불필요 | checkout의 persist-credentials를 false로 두고 GitHub 호스팅 실행기임을 검사한다. 운영 SSH·Tailscale·Firebase/FCM 비밀은 추가하지 않는다. |
| 산출물 | 기존 검증 로그, 별도 앱 artifact 게시 없음 | 입력 commit·Node/OS/architecture·명령/결과를 기록한다. DB·환경 파일·실행 비밀·임의 전체 workspace를 업로드하지 않는다. |
| 로컬/ARM64 | 현재 사용 서비스는 공유 dist, 실제 호스트는 ARM64 | 로컬 검증은 별도 복사본에서만 수행한다. GitHub의 커밋 검증으로 미커밋 화면·ARM64 바이너리·전환 리허설을 통과했다고 표현하지 않는다. |

추가 사용자 정책 질문은 없다. 기존 도구·브랜치·품질 기준은 이미 정해졌다. 변경 예정 파일은 `.github/workflows/u1-app-ci.yml`과 이 단계의 검토 문서, Construction 경계 검증 기록이다. 제품 코드·데이터 모델·현재 사용 서비스는 변경하지 않는다. 기존 Pages/승인 Issue/Android workflow도 그대로 둔다.

## Consolidated Summary Confirmation

- 기존 GitHub Actions와 새 호스팅 작업 공간을 사용한다. 운영 호스트에 실행기를 설치하거나 운영 접속·자격 증명을 추가하지 않는다.
- 현재 앱 검증 workflow만 최소 수정해 deploy/ds030/**와 scripts/** 변경도 검사하고, checkout 자격 증명 보관을 끄며 호스팅 실행기 조건과 입력 버전·실행 환경을 확인한다. 기존 push/pull_request/수동 실행과 브랜치 운용을 유지한다.
- npm ci·Caddy/Chromium 준비·npm run verify:u1의 typecheck/build/전체 lines 80%/synthetic API·브라우저 검증을 유지한다. 별도의 제품 기능·새 검사 도구·배포 기능은 추가하지 않는다.
- CI 결과는 커밋된 입력에 대한 검증 결과다. 현재 미커밋 작업은 보존하고 임의로 커밋/편입하지 않는다. 미커밋 DS-027 화면, 로컬 빌드 전후 사용 대상 불변, 실제 ARM64 릴리스·복구/부팅·300초 리허설은 분리된 후속 검증과 구분한다.
- CI 구성·명령·품질 기준과 Construction 경계 기록을 작성하고 설정을 점검한다. 실제 GitHub 실행은 승인된 workflow 반영 뒤 결과를 확인한다. 미수행 검증이나 후속 구현을 완료로 표시하지 않고, 운영 서비스 전환은 별도 승인 뒤에만 실행한다.

이 내용대로 자동 빌드·검증 구성을 작성할까요?

- Looks correct
- Request changes

[Answer]: Looks correct
