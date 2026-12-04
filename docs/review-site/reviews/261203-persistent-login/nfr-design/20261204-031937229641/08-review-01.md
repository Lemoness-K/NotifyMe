---
layout: review
title: "Review 01"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-design/reviews/review-01.md"
permalink: "/reviews/261203-persistent-login/nfr-design/20261204-031937229641/08-review-01/"
---

## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-04T03:15:20Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| - | - | - | No findings | No action required | Resolved |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| aidlc engine sensor-traceability --stage nfr-design --output-path aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-design/traceability.json | PASS; gaps/orphans/missing_from_table/missing_from_upstream_ids/invalid_entries/invalid_targets 모두0, findings_count0 | 실제 traceability에는 관측·인계 NFR5.1/5.3을 포함한 상세 NFR14개가 있고 각 전문 설계에 연결된다. 생성 도구의 기본12개만으로 전체 입력을 검토했다고 간주하지 않았다. |
| 기존 웹·서버·native 구현의 지정 경계 읽기 대조 | src/web/client.ts의 현재 inMemory 선택·4분 Google 대기, src/server/http.ts의 challenge/session/setup/logout cookie 변경, NativeApi.kt의 보호 저장과 CookieJar.NO_COOKIES, DeviceSchedule.kt의 정리 순서 확인 | 새 설계가 변경해야 할 실제 경계가 존재한다. 한 보호 저장 실패가 후속 정리를 건너뛰는 현재 순서를 독립 정리 시도로 바꾸려는 설계와 일치한다. 원문 자격을 bridge로 옮기거나 새 인증 제공자·DB를 요구하지 않는다. |
| 설치된 node_modules/@firebase/auth/dist/auth-public.d.ts 읽기 | authStateReady(): Promise<void> 및 browserLocalPersistence 선언 존재 | 선택한 API 이름을 현재 로컬 타입 선언에서 확인했다. 깨끗한 설치 재현성·실기기 지원의 증거는 아니다. |
| Firebase 공식 저장 문서 및 Web Locks §2.6 대조 | LOCAL의 명시적 종료·같은 출처 탭 동기화, document 종료 시 lock 해제 확인 | 설계는 lock 재획득을 이전 응답 종료 증거로 사용하지 않는다. 지속 journal과 원래 소유자의 응답 경계 확인, UNCERTAIN에서 새 발급 차단이 이 실패 경계를 다룬다. |
| 승인 기능·품질 기준과 전문 설계·ADR-041 대조 | 정확한30일·절대 만료·기존12시간 보존·native 자격 소유·15초 단일 복원 예산·운영 격리·비밀 없는 관측 경계 일치 | Q-085의 예외는 진행자의 위임에 따른 A 선택으로 기록돼 있으며 사용자가 A를 직접 선택했다고 바꾸지 않았다. 지속 종료 수단이 모두 실패한 경우를 정상적인 로그아웃 완료로 표시하지 않는다. |
| linter/type-check 적용 여부 | 적용할 TypeScript/JavaScript 구현 snippet 없음 | 아키텍처 문서 검토다. 루트 빌드·제품 테스트·운영 변경은 수행하지 않았다. |

### Summary

Web Lock만으로 늦은 cookie 부작용을 해결했다고 가정하지 않고, 지속 작업 기록과 불확실 상태 차단을 함께 사용한다. 종료 key는 새 의사를 덮어쓰지 않도록 분리되며 native는 공통 세대 검사와 독립 정리 시도를 요구한다. 현재 문서에서 수정할 설계 결함은 찾지 못했다.

미확인 작업의 소유자를 잃으면 같은 프로필의 새 로그인까지 막힐 수 있다는 사용성 비용은 ADR에 명시되어 있다. 실제 다중 요청의 기록 수명·headers/body 실패·탭 종료·저장 실패 조합과 브라우저별 완전 종료/자료 정리 절차는 구현·출시 전 검증 대상이며, 이 판정이 그 성공을 입증하지 않는다. 확인한 표준 근거는 [Firebase 저장 문서](https://firebase.google.com/docs/auth/web/auth-state-persistence)와 [Web Locks 종료 규약](https://www.w3.org/TR/web-locks/#termination-of-locks)이다.
