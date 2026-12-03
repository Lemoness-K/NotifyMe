---
layout: review
title: "로그인 유지 기술 선택의 경계"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-requirements/tech-stack-decisions.md"
permalink: "/reviews/261203-persistent-login/nfr-requirements/20261203-232524465169/06-tech-stack-decisions/"
---

# 로그인 유지 기술 선택의 경계

## Sources

[현재 기술 스택](../../../../codekb/toyproj_notify_me/technology-stack.md), [승인 요구사항](../../inception/requirements-analysis/requirements.md), [기능 명세](../functional-design/functional-spec.md)가 원천이다. 버전 정보는 저장소 선언/lock의 조사 결과이며 최신 외부 버전이나 실제 설치 검증을 뜻하지 않는다.

| 영역 | 이번 선택과 근거 | 상세 요구 연결 |
|---|---|---|
| 웹 | 기존 TypeScript·React 공유 UI와 Firebase SDK 유지. 지원되는 SDK 저장 및 초기 준비 확인 방식은 NFR Design에서 exact API·플랫폼 지원을 검증해 결정 | NFR2.1/2.2, NFR3.3 |
| 서버 | 기존 Node/NestJS·Firebase Admin·opaque 세션 유지. 서버 UTC 만료 계산과 기존 proof/CSRF·인가 경계를 사용 | NFR1.1/1.2 |
| 데이터 | 기존 Prisma/SQLite 유지. 새 테이블 필요성은 아직 확인되지 않았고 schema 불변을 검증 전에 단정하지 않음 | NFR4.2, NFR5.2 |
| Android | 기존 Kotlin·FirebaseAuth·OkHttp·OS 보호 상태·Capacitor 경계 유지. Gradle 버전과 실제 OS 지원은 구현 전에 해당 manifest로 재확인 | NFR2.1/2.2 |
| 탭 간 인증 변경 | cookie 부작용까지 제어해야 함. 구체 순서 보장·불확실 상태 복구 수단은 NFR Design의 필수 기술 결정이며 UI generation만으로 해결했다고 보지 않음 | NFR2.3 |
| 검증·운영 | 기존 Vitest·Playwright·JVM 검증·systemd/journald·Caddy·Tailscale과 DS-030 고정 릴리스 사용. 새 의존성·서비스·포트/공개 범위 변경 없음 | NFR3.1, NFR4.1/4.2, NFR5.3 |

cookie 단독 복원과 임의 JS bearer 저장은 기존 요구에 맞지 않아 제외했다. Firebase 관리형 세션으로 전면 교체하거나 새 인증 제공자·상시 토큰 갱신 서버를 도입하는 안도 이번 범위에 필요하지 않다. 현재 스택 보존에는 신규 ADR을 만들지 않고, 중요한 새 저장/동시성 선택은 NFR Design에서 기존 ADR과 대조해 필요 시 정식 ADR로 기록한다.

이 문서는 후보 API의 호환성·실기기·성능·안전한 저장의 실증 결과가 아니다. 후속 단계는 SDK/브라우저/Android 지원과 실제 오류 매핑·종료 보장을 확인해야 한다.

## Assumptions & Open Questions

None.
