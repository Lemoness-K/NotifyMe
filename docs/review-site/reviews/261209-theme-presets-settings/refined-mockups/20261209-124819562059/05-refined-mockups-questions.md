---
layout: review
title: "테마 화면 시안의 설계 판단"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/refined-mockups/refined-mockups-questions.md"
permalink: "/reviews/261209-theme-presets-settings/refined-mockups/20261209-124819562059/05-refined-mockups-questions/"
---

# 테마 화면 시안의 설계 판단

## 확정 입력

D-123의 네 프리셋과 D-125의 USER 저장·로그인/설정 재조회 적용, 승인된 사용자 이야기 US-007~009를 유지한다. [요구사항](../requirements-analysis/requirements.md), [사용자 이야기](../user-stories/stories.md), [개발 실천](../practices-discovery/team-practices.md)을 기준으로 한다. 러프 시안과 별도 사용자 흐름 문서는 classic에서 생성하지 않았으므로 있다고 가정하지 않는다.

## 진행자의 기술·표현 판단

| 주제 | 적용할 시안 | 근거·경계 |
|---|---|---|
| 선택 화면 | 기존 개인 설정 안의 네 라디오 카드와 작은 지역 미리보기 | 허용된 네 값과 선택 상태를 색·문구·native radio로 구분한다. 새로운 메뉴·권한·가구 공통 설정은 만들지 않는다. |
| 적용 시점 | 선택은 지역 미리보기, 저장 성공 뒤 전체 공유 UI 적용 | 미저장 선택과 실제 저장을 구별하며 자동 저장이나 전역 임시 적용을 새로 만들지 않는다. |
| 기존 조작 | 상태 배지와 일반·주요·위험 버튼, 관리 마지막 영구 삭제와 아래 확장 확인 유지 | DS-018 목록 즉시 완료를 추가하지 않는다. |
| 실패·충돌 | 저장 실패는 선택 보존·재시도, 충돌·결과 미확인은 재조회 후 저장 | 기존 revision·멱등성·계정 소유를 약화하지 않는다. |
| 화면 이탈·세션 종료 | 저장 전 선택의 지역 수명과 사전 안내, 저장 중 요청 결과 미확인·계정 격리 명시 | 요구사항 검토 R-01의 대응 설계안이다. 실제 요청·lifecycle 구현과 검증 전에는 해결 완료로 표시하지 않는다. |
| 색상·기기 폭 | 기존 기본 색 보존, A/B/C의 의미별 색과 대표 320/390/850 CSS px에서 검토 | 대표 값은 제품의 최소 지원 기기 범위가 아니다. Android OS 표현·실기기 수용은 제외한다. |

## 추가 질문

중요한 새 제품 정책 질문은 없다. 위 항목은 기존 범위 안의 진행자 설계 판단이며 사용자 직접 답변을 새로 만들지 않는다. 기존 Guide me를 다시 선택하게 하지 않으며 별도 요약 확인도 요청하지 않는다. 문서 전체 번역은 요청받지 않았고, 신규 안내와 시안 기본 표시는 한국어로 한다.

## 시안 검증 준비

HTML·스크립트·측정값·이미지는 이 단계의 `preview/`에 둔다. 제품 API·DB·계정·운영 주소에 연결하지 않고 합성 데이터와 메모리 상태만 사용한다.

첫 실행에서 Playwright가 기대한 Chromium 실행 파일을 찾지 못했다. 확인한 디스크 여유는 약845MB, 사용 가능한 메모리는 약5.7GB였다. 현재 package-lock에 포함된 Playwright의 브라우저 실행 자산을 도구가 관리하는 메모리 캐시에 준비해 검증한다. 제품 package·OS 패키지·서비스 설정은 변경하지 않는다.

예정 명령:

```sh
PLAYWRIGHT_BROWSERS_PATH=/dev/shm/notify-me-theme-preview-browsers-261209 npx --no-install playwright install --only-shell chromium
PLAYWRIGHT_BROWSERS_PATH=/dev/shm/notify-me-theme-preview-browsers-261209 node aidlc/spaces/default/intents/261209-theme-presets-settings/inception/refined-mockups/preview/verify-preview.mjs
```

브라우저 실행 자산은 도구 캐시이며 제품·사용자 산출물이 아니다. 실제 실행 결과·실행하지 못한 항목은 accessibility-checklist.md에 구분한다. 운영·다른 세션 파일을 정리하지 않는다.

실제 브라우저 실행에는 호스트 기본 경로에 없는 ATK 라이브러리가 필요해, 기존 격리 검증의 `ds030-work/a1/tools/browser-libs`와 `tools/fonts/fonts.conf`를 읽기 전용 입력으로 재사용했다. OS 패키지 설치는 하지 않았다. 실행 시 `LD_LIBRARY_PATH`, `FONTCONFIG_FILE`, `FONTCONFIG_PATH`에 해당 경로를 지정하며 환경 전체를 출력하지 않는다. 초기 실행 파일 누락·공유 라이브러리 누락은 준비 실패로 구분하고 제품 결함이나 통과 결과로 기록하지 않는다.
