---
layout: review
title: "테마 시안 접근성과 검증 점검표"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/refined-mockups/accessibility-checklist.md"
permalink: "/reviews/261209-theme-presets-settings/refined-mockups/20261209-124819562059/04-accessibility-checklist/"
---

# 테마 시안 접근성과 검증 점검표

## 범위와 기준

[요구사항](../requirements-analysis/requirements.md), [사용자 이야기](../user-stories/stories.md), [개발 실천](../practices-discovery/team-practices.md)에 따라 [화면](mockups.md)·[상호작용](interaction-spec.md)·[색상 역할](design-system-mapping.md)을 검사했다. 합성 HTML의 설계 검증이며 실제 제품·API·DB·Android 검증을 대신하지 않는다. 실행 시각 기준은 2026-12-09, 문서 표시 시간대는 Asia/Seoul이다.

일반 텍스트 4.5:1, 의미 있는 조작 경계 3:1을 점검 기준으로 사용한다. [W3C 텍스트 대비 설명](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html)과 [비텍스트 대비 설명](https://www.w3.org/WAI/WCAG21/Understanding/non-text-contrast.html)을 참고했다. 44×44 CSS px는 프로젝트의 터치 목표다. [W3C 목표 크기 설명](https://www.w3.org/WAI/WCAG21/Understanding/target-size.html)의 WCAG 2.1 해당 항목은 AAA이며, AA의 일반 의무라고 주장하지 않는다. 전체 WCAG 적합성 인증·감사를 수행하지 않았다.

## 실제 실행 결과

`preview/verify-preview.mjs`를 Chromium headless에서 실행했고 결과를 `preview/verification-results.json`에 보존했다. 이 스크립트는 합성 HTML만 사용하며 HTTP 외부 요청을 차단한다. 운영 주소·실사용 계정·DB·환경 비밀은 쓰지 않았다.

| 점검 | 실제 결과 | 한계·후속 |
|---|---|---|
| 반응형 넘침 | 4테마×설정/목록/상세×320/390/850 CSS px, 총36개 배치 통과 | 표본 너비이며 전체 기기 보장 아님 |
| 화면 상태 | 준비·읽기·미저장·저장 중·성공·실패·충돌·읽기 실패·미지원·미확인·로그인 필요, 11개 | 합성 상태, 실제 응답 분류는 계약 설계 |
| 키보드 | 화살표 선택·포커스, 삭제 확인 Escape/복귀 통과 | 실제 스크린리더 미실행 |
| 저장 구분 | 지역 미리보기·성공 후 전역 적용·충돌 재조회 잠금·조회 복구 통과 | 실제 서버 저장·revision·멱등 검증 미실행 |
| 수명·계정 | 미저장 이탈·저장 중 이탈·다른 계정의 늦은 응답 격리 통과 | 실제 인증 만료·재로그인·라우터 수명은 후속 검증 |
| 위험 동작 | 관리 마지막·아래 확인·Escape 통과 | 실제 영구 삭제 실행 미실행 |
| 터치 높이 | 스크립트 대상 조작부 최소44 CSS px 확인 | 모든 화면·가로 폭의 적합 선언 아님 |
| 오류·통신 | pageErrors 0, 외부 요청0 | 제품 네트워크 검사 아님 |

총12개 상호작용 검사다. 캡처5개는 같은 폴더의 `preview/theme-comparison.png`, `settings-current-mobile.png`, `settings-c-mobile.png`, `detail-c-mobile.png`, `settings-conflict-mobile.png`다. 처음 항목을 제외한 네 파일도 모두 `preview/` 아래에 있다. 기본/C 설정과 C 상세, 충돌 화면의 실제 렌더링을 눈으로 검토했다.

## 색 대비의 측정 범위

불투명 sRGB 색상의 상대 휘도로 역할 쌍을 계산하고 `preview/contrast-report.json`에 반올림 전 값을 보존했다. 아래 표는 표시용 두 자리이며 통과 비교는 원값을 사용했다. 텍스트 최소·조작 경계 최소·주요 버튼 글자 대비를 확인했다. 장식선은 조작 경계 측정으로 오인하지 않는다.

| 테마 | 텍스트 최소 | 조작 경계 최소 | 주요 버튼 글자 |
|---|---|---|---|
| 현재 기본 | 7.18 | 4.73 | 8.21 |
| A | 4.72 | 3.89 | 6.37 |
| B | 4.79 | 4.17 | 7.67 |
| C | 5.08 | 4.20 | 8.35 |

선택한 역할 조합의 통과이며 반투명 합성·모든 상태·실제 앱의 모든 고정 색상을 자동으로 검사한 결과가 아니다. C의 황금색 버튼에는 어두운 글자와 갈색 경계가 필요하다. 위험 빨강을 자동 보색으로 바꾸지 않는다.

## 설계 확인과 미실행 항목

- 설계 확인: native radio와 연결 label, 그룹 제목, 색 외 선택 문구·체크, 비조작 상태 배지와 실행 버튼 구분, 포커스 경계, 저장 피드백, 계정 전환 시 이전 선택 제거.
- 미실행: 실제 TalkBack/스크린리더 발화, 200%/400% 확대와 OS 글꼴 확대, forced-colors, 모든 ko-KR/en-US 문구 조합, 실제 앱/WebView, Android 실기기, API/SQLite/migration·인증·권한·실제 쓰기/삭제, p95 성능·RPi 자원 측정.
- 후속: 기능·품질 설계에서 R-01 수명 처리와 위 검증 행렬을 구체화한다. 구현은 격리 작업본에서 테스트부터 작성하고 수행한다. 기존 운영 서비스와 DB에는 접근하지 않는다.

## 재현 환경과 준비 실패의 구분

기존 Playwright 패키지를 사용했다. 처음에는 기대 브라우저가 없었고, 브라우저 준비 뒤에는 호스트 ATK 라이브러리가 없어 실행이 실패했다. 이는 준비 실패다. 제품 실패나 성공 결과로 집계하지 않는다.

도구가 관리하는 메모리 캐시에 Chromium headless 자산을 준비했고 기존 격리 작업의 라이브러리·한국어 글꼴을 읽기 전용으로 재사용했다. 새 제품 의존물·OS 패키지를 설치하지 않았다. 디스크 여유 약845MB 확인 후 RAM 캐시를 사용했다. 도구 캐시는 일시적이며 재시작 후 재준비가 필요할 수 있다.

```sh
PLAYWRIGHT_BROWSERS_PATH=/dev/shm/notify-me-theme-preview-browsers-261209 npx --no-install playwright install --only-shell chromium
PLAYWRIGHT_BROWSERS_PATH=/dev/shm/notify-me-theme-preview-browsers-261209 LD_LIBRARY_PATH=/home/junshome/sandbox/toyproj_notify_me/ds030-work/a1/tools/browser-libs FONTCONFIG_FILE=/home/junshome/sandbox/toyproj_notify_me/ds030-work/a1/tools/fonts/fonts.conf FONTCONFIG_PATH=/home/junshome/sandbox/toyproj_notify_me/ds030-work/a1/tools/fonts node aidlc/spaces/default/intents/261209-theme-presets-settings/inception/refined-mockups/preview/verify-preview.mjs
```

두 번째 명령은 이 단계의 캡처 파일을 다시 생성한다. 현재 체크아웃의 build·verify:u1·운영 서비스 전환은 실행하지 않았다.
