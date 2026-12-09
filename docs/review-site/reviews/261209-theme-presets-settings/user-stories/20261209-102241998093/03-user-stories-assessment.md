---
layout: review
title: "테마 사용자 이야기의 필요성"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/user-stories/user-stories-assessment.md"
permalink: "/reviews/261209-theme-presets-settings/user-stories/20261209-102241998093/03-user-stories-assessment/"
---

# 테마 사용자 이야기의 필요성

## Decision

Execute. 네 프리셋 선택과 USER 저장은 사용자에게 보이는 기능 확장이다. CSS 정리만 수행하는 순수 리팩토링이 아니므로 실제 선택·저장·재방문·실패 흐름으로 요구사항을 연결한다.

## Rationale and Factors

- 기존 Android 주 사용·웹 조회 제품의 brownfield 변경이다. 사용자·가구·기기 저장 경계와 기존 설정 API를 보존한다.
- 새 인물이나 가구 관리 정책을 만들지 않는다. 자신의 선호를 관리하는 로그인 사용자 한 persona로 충분하다. 같은 사람이 요청자·담당자·여러 클라이언트 사용자로 나타난다.
- 승인된 요구사항의 14개 ID와 PR-AC-076~080을 세 가지 사용자 흐름에 연결한다. 프리셋을 고르고 저장하는 흐름, 계정별 복원 흐름, 오류에서 안전하게 회복하는 흐름이다.
- 신규 정책 질문은 없다. D-123·D-125의 범위와 기존 오류·권한·표현 기준으로 이야기·시나리오를 구성할 수 있다. 기술적인 분해와 우선순위는 진행자가 위임 범위에서 판단한다.

## Scope and Method

INVEST와 MoSCoW를 사용하되 상대 규모와 공통 선행 계약을 명시한다. 이야기 우선순위는 Delivery Planning의 독립 출시 단위 결정을 대신하지 않는다. 각 이야기는 합성 사용자·값·응답 fixture로 분리 검증할 수 있으며 실제 배포는 승인된 단위 계획을 따른다.

기존 제품 ID US-NNN·PR-AC-NNN을 유지하고, 도구가 요구하는 US1.1/AC1.1.1 표기는 AGENT.md에 등록한 intent 한정 별칭으로만 사용한다. 실제 이야기와 구체 시나리오에 별칭을 붙여 양방향 연결한다. 임의 예시 ID로 검사만 통과시키지 않는다.

요구사항 추적 원본은 14개 ID다. 도구가 만든 이야기 추적의 입력은 13개 leaf이며, F-SET-008의 상위 묶음은 하위 PR-AC 5개로 추적하므로 중복 행에서 제외됐다. 11개 입력을 실제 이야기로 연결하고 성능·RPi 자원의 2개 측정 조건은 nfr-requirements·nfr-design에 명시적으로 넘긴다. 이것은 측정 통과나 요구사항 제외를 뜻하지 않는다.

## Inputs

- [승인된 요구사항](../requirements-analysis/requirements.md)과 [추적 목록](../requirements-analysis/traceability.json)
- [제품 개요](../../../../codekb/toyproj_notify_me/business-overview.md), [컴포넌트 목록](../../../../codekb/toyproj_notify_me/component-inventory.md)
- [개발 실천](../practices-discovery/team-practices.md)
- [이야기 계획](user-stories-questions.md), [이야기](stories.md), [persona](personas.md)

요구사항 검토의 R-01(저장 전·중 이탈/세션 종료)은 다음 기능 설계에서 구체화할 확인점으로 보존한다. 이 단계에서 처리 방식을 새 사용자 정책처럼 확정하거나 의견을 해결 완료로 표시하지 않는다.
