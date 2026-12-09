---
layout: review
title: "테마 사용자 이야기 계획"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/user-stories/user-stories-questions.md"
permalink: "/reviews/261209-theme-presets-settings/user-stories/20261209-102241998093/04-user-stories-questions/"
---

# 테마 사용자 이야기 계획

## Persona Development

기존 결정 D-101의 Android 주 사용·웹 조회와 D-125의 USER 설정을 바탕으로 자신의 표시 선호를 관리하는 로그인 사용자 한 persona를 사용한다. 가구 관리자는 별도 persona나 테마 강제 권한으로 추가하지 않는다. 이름·나이·숙련도·기기 모델 등 확인되지 않은 속성은 만들지 않는다.

## Story Format and Breakdown

진행자의 위임 판단으로 기능 흐름에 따라 3개 이야기와 각각 3개 Given/When/Then 기준으로 나눈다. 원본 제품 이야기 ID는 US-007~009, 기계용 별칭은 이 intent의 US1.1~US1.3이다. 수용 기준은 기존 PR-AC-076~080에 연결하는 구체 시나리오이며 별도 제품 정책을 추가하지 않는다.

- 선택·저장·화면 사용
- 재방문·다른 클라이언트·다른 계정의 분리
- 저장 실패·동시 수정·지원하지 않는 입력에서 회복

계층별 UI/API/DB 이야기로 나누는 대신 각 흐름의 사용자 가치와 검증을 함께 설명한다. 공통 계약과 논리적 의존은 명시하고 개발·출시 순서의 최종 결정은 Delivery Planning에 남긴다.

## Priority and INVEST

세 이야기는 현재 선택 범위의 Must Have다. 이는 새 기능을 추가하거나 모든 이야기를 한 번에 운영 배포하라는 결정이 아니다. 독립 시나리오·협의 가능한 기술 방법·가치·상대 규모·작은 경계·검증 방법을 이야기별로 기록한다. 날짜나 작업일 수를 근거 없이 확정하지 않는다.

## Questions and Known Answers

추가 질문 없음. 사용자에게 다시 물어야 하는 persona·저장 범위·이야기 분해 정책의 공백은 발견하지 못했다. D-123(네 프리셋)·D-125(계정 저장·로그인/재조회 적용)와 승인된 요구사항을 유지한다. 실제 사용자 답변을 새로 만들거나 위임 판단을 사용자 직접 선택으로 기록하지 않는다.

질문이 필요해질 경우 저장된 Guide me 방식을 사용한다. 현재 summary confirmation은 꺼져 있어 별도 요약 승인이나 빈 답변 항목을 만들지 않는다.

## Generation Plan

세 이야기와 persona를 작성한 뒤 요구사항의 ID 목록을 기준으로 coverage를 생성하고 각 target을 실제 이야기 별칭에 연결한다. 후속 NFR 측정 조건은 해당 단계로 명시적으로 연결한다. 각별칭·원본 ID·테스트 시나리오의 매핑을 stories.md와 canonical 추적표에서 찾을 수 있게 한다.
