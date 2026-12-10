---
layout: review
title: "테마 도메인 설계 판단과 질문 상태"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/domain-design/domain-design-questions.md"
permalink: "/reviews/261209-theme-presets-settings/domain-design/20261210-115353619126/04-domain-design-questions/"
---

# 테마 도메인 설계 판단과 질문 상태

## 입력과 진행 방식

[요구사항](../requirements-analysis/requirements.md)·[사용자 이야기](../user-stories/stories.md)·[승인된 상세 시안](../refined-mockups/mockups.md)을 기준으로 한다. 기존 Guide me 방식을 유지하며 반복 선택을 요청하지 않는다. 사용자 b9e41d9f는 상세 시안 승인과 재개를 요청했다. 이를 현재 도메인 설계 승인이나 새로운 제품 정책의 답변으로 재사용하지 않는다.

## 진행자의 기술 판단

| 주제 | 설계안과 이유 |
|---|---|
| 책임 경계 | 기존 인증·설정·공유 UI와 작은 순수 테마 정의, 총4경계. 새 서비스·배포 단위는 만들지 않는다. |
| 값 소유 | 서버 본인 설정이 원본이고 공유 UI의 확인값과 폼 임시 선택은 각각 별도 수명을 갖는다. |
| 정의 공유 | 서버는 순수 식별·허용 판정만 사용하고 UI 표현 진입점은 CSS/DOM 연결을 담당한다. |
| 읽기와 쓰기 | 누락·미지원 읽기는 기본 표시, 잘못된 쓰기는 거부·기존 값 보존. 두 동작을 같은 정규화로 처리하지 않는다. |
| 기존 저장 | 논리 revision의 실제 위치는 User.settingsRevision이며 새 UserSettings 열을 확정하지 않는다. |
| 시안 검토 후속 | R-01 폼 재진입 선택 보호와 R-02 변경 없는 저장 비활성은 기능 설계·구현 전 보완으로 유지한다. |

## 모호성 점검

설정 소유·같은 계정 재조회 적용·다른 가족과 분리는 D-125로 해결됐다. DIY·시스템 다크모드·실시간 타 기기 강제 변경·Android OS 표현은 제외다. 기존 코드에 없는 테마 정의를 기존 기능으로 오인하지 않으며 새 논리 경계로 표시한다. 구체 저장 enum·URL·자료형·DB 열·수명 전이와 성능 측정은 각각 계약·기능·품질 설계의 기술 후속이며 현재 제품 정책의 모순이 아니다.

중요한 새 제품 결정 질문은 없다. 이 문서의 판단은 위임 범위에서 작성한 진행자 설계안이며 사용자 답변을 만들어 기록하지 않는다. [컴포넌트](components.md)와 [결정 색인](decisions.md)에 설계·대안·후속을 연결한다.
