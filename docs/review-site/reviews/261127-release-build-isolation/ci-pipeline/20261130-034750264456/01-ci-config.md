---
layout: review
title: "DS-030 자동 빌드·검증 구성"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/ci-pipeline/ci-config.md"
permalink: "/reviews/261127-release-build-isolation/ci-pipeline/20261130-034750264456/01-ci-config/"
---

# DS-030 자동 빌드·검증 구성

## Sources

- [확인한 구성](ci-pipeline-questions.md), [승인된 인프라](../infrastructure-design/infrastructure-specification.md), [빌드·전환 설계](../infrastructure-design/cicd-pipeline.md), [관측 설계](../infrastructure-design/monitoring-design.md).
- 프로젝트 루트 `.github/workflows/u1-app-ci.yml`, `package.json`, `vitest.config.ts`, `playwright.config.ts`, `docs/08-test-strategy.md`. DS-030과 D-070·D-071·D-077·D-104·D-105·D-106의 승인 경계를 유지한다.
- GitHub 공식 [기본 실행 환경 변수](https://docs.github.com/en/actions/reference/workflows-and-actions/variables): RUNNER_ENVIRONMENT의 github-hosted/self-hosted 의미를 확인했다. 새 CI 제품·자격 증명·실행기는 추가하지 않는다.

## 변경 파일과 동작

| 항목 | 실제 변경 | 목적 |
|---|---|---|
| 변경 감지 | push/pull_request 모두 deploy/ds030/**·scripts/** 추가 | 분리·배포 관련 파일도 기존 앱 검사에 포함 |
| 실행기 | 기존 ubuntu-24.04 유지, 첫 step에서 RUNNER_ENVIRONMENT=github-hosted 확인 | 사용 호스트나 자체 실행기로 바뀐 설정에서 검증을 시작하지 않음 |
| checkout | 기존 checkout@v4 유지, persist-credentials: false | 읽기 토큰을 checkout 이후 Git 설정에 보관하지 않음 |
| 입력 기록 | git rev-parse HEAD, node --version, uname -sm | 커밋·Node·OS/architecture를 실제 실행 로그에 연결 |
| 기존 명령 | npm ci·Caddy 설치·Chromium 준비·npm run verify:u1 유지 | 기존 타입·빌드·전체 커버리지·브라우저 검증 보존 |

이 변경은 공유 dist를 참조하는 사용 서비스를 이전하지 않는다. 운영 경로의 분리와 ARM64 릴리스·자동 복구 도구의 구현/리허설은 후속 배포·환경 준비 작업이다. CI가 운영에 자동 배포하지 않으며 기존 리뷰 사이트·Android workflow를 수정하지 않았다.

## 반영할 전체 설정

실제 수정 파일은 프로젝트 루트 `.github/workflows/u1-app-ci.yml`이다. 다음은 동일한 바이트 내용이며 사람이 검토할 수 있도록 함께 보인다.

```yaml
name: Notify Me application checks

on:
  push:
    paths:
      - 'src/**'
      - 'prisma/**'
      - 'tests/**'
      - 'package*.json'
      - 'index.html'
      - '*config.ts'
      - 'tsconfig*.json'
      - 'deploy/u1/**'
      - 'deploy/u5/**'
      - 'deploy/ds030/**'
      - 'scripts/**'
      - '.github/workflows/u1-app-ci.yml'
  pull_request:
    paths:
      - 'src/**'
      - 'prisma/**'
      - 'tests/**'
      - 'package*.json'
      - 'index.html'
      - '*config.ts'
      - 'tsconfig*.json'
      - 'deploy/u1/**'
      - 'deploy/u5/**'
      - 'deploy/ds030/**'
      - 'scripts/**'
      - '.github/workflows/u1-app-ci.yml'
  workflow_dispatch:

permissions:
  contents: read

jobs:
  verify-u1:
    runs-on: ubuntu-24.04
    timeout-minutes: 15
    steps:
      - name: 호스팅 실행기 확인
        run: test "$RUNNER_ENVIRONMENT" = 'github-hosted'
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
          cache: npm
      - name: 검증 입력과 실행 환경 기록
        run: |
          git rev-parse HEAD
          node --version
          uname -sm
      - run: npm ci
      - run: sudo apt-get update && sudo apt-get install -y caddy
      - run: npx playwright install --with-deps chromium
      - run: npm run verify:u1
```

## 검증 결과

| 점검 | 실제 결과 | 한계 |
|---|---|---|
| 변경 전 기준선 | YAML 파싱·호스팅 실행기·contents: read·verify:u1 명령 확인 통과 | 앱 테스트를 실행한 결과가 아님 |
| 변경 후 구조 | PyYAML BaseLoader로 이벤트/기존 경로 보존, 추가 경로 두 개, 15분 상한, 읽기 권한, checkout 옵션 확인 통과 | YAML 문법/구조 검사이며 GitHub 서버의 실제 실행을 대신하지 않음 |
| 기존 검사 명령 | 변경 전 run 목록과 기존 npm/설치 명령이 순서까지 동일함을 비교해 통과 | 의존물·테스트 자체 성공을 새로 주장하지 않음 |
| 실행기 조건 | 추출한 실제 shell 조건을 github-hosted·self-hosted·빈 값으로 실행. 각각 성공·거부·거부 확인 | 환경 전체나 비밀은 출력하지 않음 |
| whitespace | git diff --check 통과 | 기존 앱 코드는 변경하지 않음 |
| GitHub 전체 실행 | 미수행 | 단계 승인 뒤 이 workflow를 원격 반영한 실제 commit/run에서 확인 |
| 공유 checkout build/verify:u1 | 미수행 | 사용 산출물 보존을 위해 금지 유지 |

새 검사 도구는 설치하지 않았다. 기존 Python/PyYAML과 shell로 이번 구성 변경을 점검했다. 제품 코드가 바뀌지 않아 반복적인 제품 시험을 공유 환경에서 실행하지 않았다.

## 적용과 되돌림

이 단계 승인 뒤 해당 workflow와 승인된 단계 기록만 원격 master에 반영한다. 다른 세션의 변경은 포함하지 않는다. 승인된 커밋의 앱 검사 실행을 확인하고 commit·run URL·결과를 남긴다. 실패하면 검사 통과로 처리하거나 운영 릴리스로 승격하지 않는다. 커밋되지 않은 DS-027 화면과 ARM64 실행물을 검증한 것으로 해석하지 않는다.

이 CI 변경의 되돌림은 해당 workflow의 경로/조건/checkout/입력 기록 추가 부분만 제거하는 새 커밋으로 수행한다. 기존 테스트 명령·사용 서비스·DB는 복구 대상이 아니다. 자동 배포나 운영 비밀이 없어 CI 변경 취소를 위해 운영 프로세스를 재시작할 필요가 없다.

## Assumptions & Open Questions

새 사용자 정책 질문은 없다. 원격 GitHub 실행 결과는 승인·반영 후 확인한다. 미커밋 입력과 초기 복구 릴리스 A의 정합·현재 화면·ARM64/권한/부팅/300초 검증은 후속 작업이며 현재 적용 준비 완료가 아니다.
