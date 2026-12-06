---
layout: review
title: "로그인 유지 후보 빌드 절차"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/build-and-test/build-instructions.md"
permalink: "/reviews/261203-persistent-login/build-and-test/20261206-144911754534/01-build-instructions/"
---

# 로그인 유지 후보 빌드 절차

## Sources

[구현 계획](../code-generation/code-generation-plan.md), [구성요소 검증 명령](../code-generation/unit-test-instructions.md), [구현 요약과 미확인 항목](../code-generation/code-summary.md)을 입력으로 한다. 상세 품질 목표의 기준 목록은 [Target Verification Matrix](build-and-test-summary.md#target-verification-matrix)다.

## 버전과 실행 환경

최초 검증의196개 입력 SHA-256은 `55d306eea8a436ac3c3bc6361f5acbafad673629c499da50dc4b443de3bb18c9`였다. fixture 보완 후 현재196개 입력은 `8986863366c038327cf7f8147600042f1a61fd1cb0a86e4cf9b2e7460ed9063d`,공유/독립 사본 불일치0,검토된 commit은 `aa90bffbb153459c47bae313514ab200c4d7c7fd`다. 기본 브랜치의 이전 이력·공유 HEAD/index와 다른 작업을 보존했다. 각 CI의 실제headSha와 검증 입력을 명시하며 이전 결과를 새 실행처럼 표시하지 않는다.

로컬 앱 명령은 `ds030-work/login/source/`에서만 실행한다. 프로젝트 내부 TMPDIR와 synthetic provider·임시 SQLite·별도 포트를 사용한다. 공유 checkout 및 `/opt/notify-me-release/selected`에서는 build/generate/test를 실행하지 않는다. 환경 파일·DB 본문·원문 자격을 출력하지 않는다.

## 기존 CI 빌드

기존 `.github/workflows/u1-app-ci.yml`은 GitHub 호스팅 Ubuntu24·Node24에서 lock 기반 `npm ci`, 릴리스 분리 도구 시험, Caddy/Chromium 준비 후 `npm run verify:u1`을 실행한다. 이 스크립트의 typecheck·Prisma/서버/웹 build·전체 coverage·실제 Chromium E2E를 각각 결과와 함께 확인한다.

기존 `.github/workflows/android-u4-ci.yml`은 Node24·JDK21·Android SDK36을 사용한다. `npm ci`, `npm run build`, `npm exec -- cap sync android`, `npm run test:android:jvm`, `./android/gradlew -p android :app:testDebugUnitTest :app:assembleDebug -PnotifyApiOrigin=https://notify.invalid`를 실행한다. fake origin의 검증 APK는 실제 운영용 APK로 취급하지 않는다.

Application의 현재 입력은 aa90bff이며 exact headSha의 CI47662043616을 확인한다. Android는 부모3f3bfcca의 CI47659541668이 성공했다. 이후 수정은 u4 Chromium fixture와 문서뿐이며 앱·서버·Android·package/검증 설정133파일의 실제blob이 같음을 대조했다. Android를 새커밋에서 다시 실행했다고 주장하지 않고 동일 Android 입력의 기존 실행 근거로 연결한다. 새 workflow·provider·포트·의존성·운영 자동 배포는 추가하지 않는다. CI Pipeline 단계는 계획에서 생략됐지만 기존 CI를 검증 환경으로 활용한다.

## 로컬 보조 명령

현재 lock과 동일한 독립 의존성에서 다음을 사용한다. 이미 통과한 실행을 다른 실행의 결과로 합산하지 않는다.

```sh
npm run typecheck
npm run build
```

기존 fresh 설치는 별도 경로에서1회537,243ms/exit0으로 검증됐다. 완료된 의존성 재배치는 fresh 설치와 구분한다. 다시 설치해 운영 저장장치 압박을 늘리지 않는다. Android offline 구성 실패는 actual Kotlin 컴파일0건이며 hosted app 결과로 보완해야 한다.

## 문제 발생 시

설치/캐시/도구 준비 실패와 실제 assertion·컴파일 실패를 구분한다. 기존 timeout과 line80%를 유지한다. CI의 실패 step·test 이름·로그·source commit을 기록한 뒤 환경 원인은 이 단계에서, 생성 source 원인은 정해진 loop-back 절차에서 다룬다. 운영 서비스·프록시·DB·보호 키를 수정해 검증을 통과시키지 않는다.

## Assumptions & Open Questions

None.
