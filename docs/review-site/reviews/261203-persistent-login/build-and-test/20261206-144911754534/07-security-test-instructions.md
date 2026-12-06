---
layout: review
title: "로그인 유지 보안 검증"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/build-and-test/security-test-instructions.md"
permalink: "/reviews/261203-persistent-login/build-and-test/20261206-144911754534/07-security-test-instructions/"
---

# 로그인 유지 보안 검증

## Sources

[구현 계획](../code-generation/code-generation-plan.md), [구성요소 검증 명령](../code-generation/unit-test-instructions.md), [구현·검증 경계](../code-generation/code-summary.md), [NFR1.1~2.3](../nfr-requirements/security-requirements.md), [NFR5.3](../nfr-requirements/observability-requirements.md)를 따른다.

## 실행 검사

전체 application coverage의 auth-session/HTTP/온보딩/provider/runtime 시험과 실제 Chromium cookie 시험을 실행한다. 보호 API는 누락·서로 다른 issuer/subject/authTime·만료·endedAt·회수·비활성 사용자/가구 권한을 거부해야 한다. HttpOnly/Secure/SameSite·CSRF·Origin·no-store와 후보/challenge의 기존 경계를 보존한다.

웹은 SDK 저장·동일 출처 lock/journal·새 logout key와 오래된 callback의 쓰기 차단을,Native는 참조 소유권·SDK/보호 자격/종료 metadata·scope 정리의 독립 시도를 확인한다. 앱 JVM/assemble은 기존 Android CI에서 실행한다. 원문 자격은 bridge/URL/로그/임의 앱 저장소로 반환하지 않아야 한다.

synthetic 식별자를 이용한 기존 로그/응답 시험을 확인하고 실제 자격·DB·환경 파일은 출력하지 않는다. 새 패키지나 외부 스캐너를 설치하지 않는다. 같은 lock의 기존 dependency audit 경고는 별도 유지보수 위험이며 이번 인증 변경의 신규 의존성 또는 해결 완료로 기록하지 않는다.

## 실제 기기와 출시 경계

실제 Firebase 로그인·앱 process 재실행·보호 저장 실패·브라우저별 완전 종료/자료 정리는 synthetic 통과로 대체하지 않는다. 기기·계정·적용 버전·확인 절차와 결과를 별도로 기록하고 미실행은 Unverified로 둔다. 현재 운영 릴리스/계정/키를 자동 시험에 이용하지 않는다. 실제 운영 전환은 별도 승인 대상이다.

## Assumptions & Open Questions

None.
