---
layout: review
title: "네 프리셋 테마 상세 화면 시안"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/refined-mockups/mockups.md"
permalink: "/reviews/261209-theme-presets-settings/refined-mockups/20261209-124819562059/01-mockups/"
---

# 네 프리셋 테마 상세 화면 시안

## 범위와 근거

[요구사항](../requirements-analysis/requirements.md), [사용자 이야기](../user-stories/stories.md), [개발 실천](../practices-discovery/team-practices.md)을 입력으로 기존 개인 설정과 공유 화면을 구체화했다. classic 범위에는 러프 시안·별도 사용자 흐름 산출물이 없으므로 이를 생성된 입력으로 취급하지 않는다. 최초 색감 비교는 [기존 예시](../../../../../../../docs/designs/ds017-style-examples.html)를 참고했다.

D-123·D-125와 F-SET-008·F-SET-005, PR-AC-076~080이 범위다. 아래는 구현 전 설계와 합성 시안이며 실제 저장·인증·제품 화면이 완성됐다는 뜻이 아니다. 새 제품 결정이나 질문은 없다.

## 네 테마의 시각 요약

현재 기본은 초록, A는 아이보리·벽돌색, B는 흰색·잉크 블루, C는 크림·황금색이다. 실제 설정에서는 색 이름도 함께 읽을 수 있게 한다. C의 주요 버튼은 어두운 글자와 갈색 경계로 구별한다. 위험 버튼은 모든 테마에서 진한 빨강과 명시적 문구를 사용한다.

<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 210" role="img" aria-labelledby="themes-title themes-description">
<title id="themes-title">네 테마 설계 요약도</title>
<desc id="themes-description">기본 초록, A 벽돌색, B 잉크 블루, C 황금색의 배경과 주요 버튼을 비교한 설계 요약이다. 브라우저 화면 캡처는 아니다.</desc>
<g font-family="sans-serif" font-size="15">
<rect x="0" y="0" width="154" height="210" rx="12" fill="#eef4f3"/><text x="12" y="30" fill="#142b29">현재 기본 · 초록</text><rect x="12" y="48" width="130" height="145" rx="8" fill="#ffffff"/><text x="22" y="80" fill="#142b29">가족의 할 일</text><text x="22" y="107" fill="#35534f">담당자 · 나</text><rect x="22" y="132" width="110" height="44" rx="6" fill="#175948"/><text x="77" y="160" text-anchor="middle" fill="#ffffff">저장</text>
<rect x="162" y="0" width="154" height="210" rx="12" fill="#f3eee5"/><text x="174" y="30" fill="#332b25">A · 벽돌색</text><rect x="174" y="48" width="130" height="145" rx="8" fill="#fffdf9"/><text x="184" y="80" fill="#332b25">가족의 할 일</text><text x="184" y="107" fill="#75675c">담당자 · 나</text><rect x="184" y="132" width="110" height="44" rx="6" fill="#99472f"/><text x="239" y="160" text-anchor="middle" fill="#ffffff">저장</text>
<rect x="324" y="0" width="154" height="210" rx="12" fill="#f2f5f7"/><text x="336" y="30" fill="#233140">B · 잉크 블루</text><rect x="336" y="48" width="130" height="145" rx="8" fill="#ffffff"/><text x="346" y="80" fill="#233140">가족의 할 일</text><text x="346" y="107" fill="#5e6e7e">담당자 · 나</text><rect x="346" y="132" width="110" height="44" rx="6" fill="#28577b"/><text x="401" y="160" text-anchor="middle" fill="#ffffff">저장</text>
<rect x="486" y="0" width="154" height="210" rx="12" fill="#fff8e9"/><text x="498" y="30" fill="#352e23">C · 황금색</text><rect x="498" y="48" width="130" height="145" rx="8" fill="#fffefa"/><text x="508" y="80" fill="#352e23">가족의 할 일</text><text x="508" y="107" fill="#77694d">담당자 · 나</text><rect x="508" y="132" width="110" height="44" rx="6" fill="#f3c74c" stroke="#945b0a"/><text x="563" y="160" text-anchor="middle" fill="#352e23">저장</text>
</g></svg>

텍스트 대체: 기본은 연한 초록 배경·흰 카드·진한 초록 버튼, A는 아이보리 배경·따뜻한 흰 카드·벽돌색 버튼, B는 옅은 회청 배경·흰 카드·청색 버튼, C는 크림 배경·크림빛 흰 카드·황금색 버튼이다. 장식용 그라데이션이나 외부 글꼴·이미지는 추가하지 않는다.

## 화면과 사용자 흐름

| 화면 | 구조와 동작 | 이야기·기준 |
|---|---|---|
| 개인 설정 | 기존 언어·시간대의 편집 흐름을 보존하고 테마 선택 묶음을 추가한다. 네 라디오 카드, 선택한 테마의 지역 미리보기, 현재 저장값 안내와 저장·되돌리기 버튼을 둔다. | US1.1 / AC1.1.1·AC1.1.2, PR-AC-076·077 |
| 목록 | 기존 담당자·기한·상태·목록 보기 제어를 유지한다. 색만 교체하고 목록 즉시 완료를 추가하지 않는다. | AC1.1.3, PR-AC-080, DS-018 보류 |
| 상세 | 상태는 비조작 배지, 완료·관리 동작은 버튼으로 구별한다. 영구 삭제는 관리의 마지막 위험 버튼이고 누르면 아래 확인 카드가 확장된다. | AC1.1.3, D-118 |
| 재방문·계정 전환 | 로그인 또는 설정 재조회로 본인의 저장값을 읽는다. 다른 기기의 열린 화면에 실시간 변경을 강제하지 않는다. | US1.2 / AC1.2.1·AC1.2.2 |
| 실패·복구 | 선택한 값과 저장된 값을 분리하고 실패 안내, 재시도 또는 재조회 동작을 제공한다. | US1.3 / AC1.3.1·AC1.3.2·AC1.3.3 |

설정의 임시 선택은 미리보기 안에서만 보이고, 서버 저장 성공 후 공유 UI에 적용한다. 기본으로 돌아가기도 동일한 명시적 저장 흐름이다. 빈 테마·미지원 읽기 값은 기존 기본 표시로 대체하되 자동 저장하지 않는다(AC1.2.3). API의 허용값·자료형 거부는 후속 계약·구현에서 검증하며 합성 선택 UI가 이를 증명하지 않는다.

## 화면 상태

| 상태 | 표시와 다음 동작 |
|---|---|
| 읽는 중 | 진행 문구와 조작 불가 상태. 저장 완료로 표시하지 않는다. |
| 준비 | 저장된 값과 현재 선택을 표시한다. 변경이 없으면 저장 비활성이다. |
| 미저장 선택 | 지역 미리보기와 저장 전 문구, 저장·되돌리기 제공. |
| 저장 중 | 중복 저장을 막고 진행 상태를 알린다. |
| 저장 성공 | 해당 계정의 확인된 저장값을 공유 UI에 적용하고 완료 문구를 알린다. |
| 저장 실패 | 선택을 유지하고 이전 확인값을 전역에 유지한다. 실패 유형에 맞게 재시도한다. |
| 충돌 | 최신 설정 재조회를 요청한다. 다른 라디오를 골라도 재조회 전 저장을 열지 않는다. |
| 읽기 실패 | 확인되지 않은 값을 저장하지 않으며 재조회 버튼을 제공한다. |
| 미지원 읽기 | 기본 표시와 안내. 자동으로 원래 서버 값을 지우지 않는다. |
| 저장 결과 미확인 | 성공으로 단정하지 않고 재조회 후 진행한다. |
| 로그인 필요 | 보호된 설정과 임시 선택을 제거하고 기존 로그인 경로를 안내한다. |

세부 이벤트와 저장 중 이탈·세션 종료 대응은 [상호작용 명세](interaction-spec.md)에 있다. 요구사항 검토 R-01에 대한 대응 설계안이며 구현·테스트 전 해결 완료로 보지 않는다.

## 반응형 화면

기존 모바일 중심 구조와 글꼴을 유지한다. 테마 카드는 768 CSS px 미만 두 열, 그 이상 네 열이다. 좁은 화면에서 버튼·텍스트는 줄바꿈하고 페이지 전체 가로 스크롤을 만들지 않는다. 기존 목록 보기 선택은 컨테이너 33rem 경계의 선택 메뉴/버튼 구조를 보존한다. 320·390·850 CSS px는 시안 검토 표본이며 지원 기기의 최소·최대 규격을 새로 확정하지 않는다.

## 실행 가능한 합성 시안과 증거

이 단계 폴더의 `preview/theme-settings.html`은 외부 요청·저장소 없이 합성 계정 두 개와 메모리 상태로 작동한다. 상단 검토용 제어는 제품 UI 밖에 두었다. 언어·시간대는 맥락 설명용 읽기 전용 예시이며 실제 제품의 편집 기능을 없애는 설계가 아니다. 제품 문구는 locale resource로 구현하며 ko-KR/en-US 검증은 구현 단계에 남긴다.

실제 Chromium 캡처는 `preview/theme-comparison.png`, `preview/settings-current-mobile.png`, `preview/settings-c-mobile.png`, `preview/detail-c-mobile.png`, `preview/settings-conflict-mobile.png`다. 공개 검토 문서에는 위 요약도를 포함하며 로컬 파일 경로를 공개 이미지 URL로 오인하지 않는다.

실행 스크립트 `preview/verify-preview.mjs`, 실제 결과 `preview/verification-results.json`, 색 대비 측정 `preview/contrast-report.json`을 보존한다. 36개 배치·11개 상태·12개 상호작용 검사를 통과했다. 검증 대상과 한계는 [접근성 점검표](accessibility-checklist.md), 색상 역할과 구현 경계는 [디자인 체계 대응](design-system-mapping.md)에 정리했다.

## 후속 작업

도메인·계약 설계에서 사용자 선호와 기존 revision/멱등 계약을 정하고, 기능 설계에서 요청·경로·세션 식별과 이탈 동작을 구체화한다. 구현 전 테스트를 작성하고 격리 작업본에서 제품 UI/API/임시 SQLite 검증을 수행한다. 네이티브 OS·Android 실기기·운영 배포는 이 시안의 검증 범위가 아니다. DIY·시스템 다크모드·가구 강제·기기 override는 포함하지 않는다.
