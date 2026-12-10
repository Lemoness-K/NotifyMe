---
layout: review
title: "계정 테마 경계의 결정 색인"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/domain-design/decisions.md"
permalink: "/reviews/261209-theme-presets-settings/domain-design/20261210-115353619126/02-decisions/"
---

# 계정 테마 경계의 결정 색인

## ADR-042: 계정 테마의 공통 정의와 설정 소유 경계

상태는 제안이다. 전역 번호의 단일 원본은 [ADR-042](../../../../../../../docs/decisions/ADR-042-account-theme-boundaries.md)이며 이 문서는 현재 단계에 적용하는 요약과 후속만 관리한다. 기존 ADR 번호를 단계 내부에서 재사용하지 않는다. 관련 설계는 [컴포넌트 카탈로그](components.md)다.

### 맥락

D-123(네 프리셋)·D-125(USER 저장)를 기존 설정 경계에 연결해야 한다. UI·카탈로그·validator가 허용 식별자를 각각 정의하면 불일치가 생기고, 임시 선택과 확인값을 함께 두면 늦은 응답이 새 선택을 덮을 수 있다. F-SET-008·F-SET-005와 PR-AC-076~080의 현재 범위 안에서 책임을 나눈다.

### 결정안

기존 Authentication·HouseholdAndSettings·SharedWebUi를 유지하고 작은 순수 ThemeDefinitions를 추가하는 설계안을 권고한다. 공통 식별 정의와 UI 전용 표현 자산의 진입점을 구분해 서버가 CSS/DOM에 의존하지 않게 한다. 설정 원본은 기존 USER 소유 경계, 화면의 확인값·폼 임시 선택·진행 중 요청은 SharedWebUi 소유다. 미지원 읽기의 기본 표시는 서버 쓰기 입력의 자동 정규화가 아니다.

### 영향

허용 식별 정의의 일관성과 계정·폼 수명 검증이 쉬워진다. 작은 공통 코드와 수명별 상태를 다루는 비용은 생긴다. 새 서비스·DB·통신 채널이나 제품 정책을 추가하지 않는다. 기존 논리 revision과 물리 `User.settingsRevision`의 대응을 보존하고, 정확한 API·저장 값·migration·요청/폼 식별 계약은 후속 설계에서 정한다. 보안상 본인 설정 접근과 기존 업무 권한을 유지하며 인증 비밀을 테마 상태에 넣지 않는다.

### 검토한 대안

UI·서버의 중복 정의는 허용값 불일치 위험 때문에, 독립 테마 서비스는 운영·통신 복잡도 때문에 채택하지 않는다. 순수 정의와 UI 표현을 같은 진입점으로 묶는 방식도 서버가 UI 자산에 결합되므로 채택하지 않는다. 대안의 상세 근거와 상태는 전역 원본을 따른다.

## 후속과 검증 경계

[상세 시안 검토](../refined-mockups/reviews/review-01.md)의 R-01·R-02는 아직 해결 완료가 아니다. 기능 설계에서 현재 폼의 새 임시 선택을 이전 폼 응답이 덮지 않도록 수명·편집·요청 식별을 구체화하고, 변경 없는 저장 비활성 판정·시안·검증 기대를 일치시킨다. 실제 HTTP·임시 SQLite·UI 회귀는 구현 단계에서 수행한다. 현재 도메인 문서 검증을 실제 제품 검증으로 확대하지 않는다.
