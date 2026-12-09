---
layout: review
title: "코드 품질·검증 구조 평가"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/code-quality-assessment.md"
permalink: "/reviews/261209-theme-presets-settings/reverse-engineering/20261209-030049519029/08-code-quality-assessment/"
---

# 코드 품질·검증 구조 평가

## 분석 방법과 한계

2026-12-09 Standard 정적 재스캔이다. source/contracts/대표 tests/CI를 읽었고 테스트·build·application·native 프로그램·운영 제어는 실행하지 않았다. 아래 Test presence는 파일과 assertions 존재에 관한 평가이며 passing/coverage 측정 결과가 아니다. 운영 DB·키·실사용자 자료는 열지 않았다.

## Quick Assessment

| 항목 | 평가 | 근거·제약 |
|---|---|---|
| Naming clarity | good | scope/revision/occurrence/installation/authority의 책임이 드러나는 타입·파일명 |
| Function size | fair | App.tsx764줄/http.ts504줄 및 WorkService의 큰 transaction 조정; 일부 작은 validator·순수 규칙은 분리됨 |
| Error handling | good | AppError+SafeErrors의 안전한 code/요청 ID, Retry-After, provider deadline·재시도·stale 결과 차단. 모든 catch의 적합성을 증명한 감사는 아님 |
| Test presence | good | auth/settings/work/native/backup/release 각 경계에 unit·DB·HTTP·UI/E2E/JVM 파일 존재 |
| Duplication | fair | CSS에서 primary·border·muted·surface 색을 반복하고 상세가 공통 버튼 규칙을 재정의 |
| Dead code | fair | 사용하지 않는 코드가 없다는 증거는 없음. 전체 call graph/dead-code 도구는 실행하지 않음 |

관련 `rg` 검색에서 앱 TS/Kotlin의 TODO/FIXME/HACK/일반 suppression 표식은 발견하지 못했다. 표식 부재는 부채가 없다는 의미가 아니다. 의존성 취약점·라이선스·최신성 audit는 이번 조사에서 하지 않았다.

## Test Coverage

Vitest는 `tests/{u1,u2,u3,u4,u5}/**/*.test.{ts,tsx}`를 포함하고 서버/웹 line coverage80% floor, generated client 제외를 선언한다. Playwright는 e2e u1~u4 Chromium·ko-KR 기본·단일 worker다. DS-030 mjs는 Node test의 별도 suite이며 `verify:u1` 자체에는 포함되지 않고 application CI가 별도로 호출한다. Android app unit 및 schedule-core JUnit 파일도 존재한다.

대표로 읽은 `tests/u2/settings-rules.test.ts`는 scope/중복 key/locale/IANA/미등록 필드/경계를 검사한다. `tests/u2/web-interactions.test.tsx`는 저장된 locale 및 즉시 적용을 검사한다. `tests/u3/detail-actions.test.tsx`는 D-118의 관리 마지막 danger 버튼·별도 삭제 구획 부재·기존 final alertdialog·write locking·ko/en을 검사한다. 그 밖의 test 파일은 이름과 대상 모듈/fixture/주요 assertion 중심 inventory이며 전체 assertion을 재검증하지 않았다.

이 실행에서 얻은 test pass count나 coverage 수치는 **없다**. backlog의 이전 격리 검증 결과는 과거 증거이며 이번 재실행으로 서술하지 않는다.

## Linting and CI/CD

manifest에 전용 lint/format script나 루트 ESLint/Prettier 설정은 확인되지 않았다. tsc strict가 타입 gate다. application CI는 GitHub hosted runner/Node24, npm ci, DS-030 Node tests, Caddy·Chromium 준비, verify:u1을 실행하도록 정의한다. Android CI는 Node24/JDK21/SDK36, 공유 web build/cap sync/JVM/app unit/assembleDebug다. 이번에 workflow를 실행하거나 성공 상태를 조회하지 않았다.

## Documentation Quality

AGENT, 결정 등록부, 마스터, 설정 전문 설계와 canonical backlog가 제품 정책·안정 ID의 기준을 구분한다. 테마 시안은 합성·미구현 표시가 있다. 차이도 존재한다: 아키텍처 문서의 React Router framework mode 설명과 실제 BrowserRouter/Vite 구성, deploy/ds030 README의 오래된 ‘운영 미설치’ 문장과 현재 운영 이력은 구분해서 읽어야 한다. 소스 전체가 운영 버전이라는 가정은 하지 않는다.

## Technical Debt and Theme Risks

- 전역 색은 대부분 literal이고 danger 변수만 fallback이라 새 프리셋을 일부 selector에만 적용하면 페이지/입력/배지/focus가 불일치할 수 있다.
- C 시안은 accent(#945b0a)와 primary(#f3c74c)/onAccent(#352e23)를 분리한다. 모든 main 색에 흰 글자를 고정하는 구현은 시안 의도를 보존하지 못한다. 실제 모든 상태·hover·disabled·focus 대비는 후속 검증 대상이며 이번에 측정하지 않았다.
- App의 로그인 후 선호 읽기 실패는 조용히 무시된다. 테마 도입 시 fallback/로딩/실패/사용자 전환이 정책과 일치하는지 확인해야 한다.
- 현재 설정 API는 미등록 필드를 거부한다. 서버와 client·catalog·schema를 함께 설계하지 않은 저장 UI만 추가하면 실패한다.
- 상태는 문구·SVG, 버튼은 실제 조작 affordance를 유지해야 한다. 위험 색을 ‘누를 수 없음’ disabled와 혼동시키지 않아야 한다.

후속 테스트는 `D-071`(테스트 우선)과 `docs/08-test-strategy.md`, 격리 build 규칙을 따른다. 4프리셋·ko/en·좁은/넓은 화면·keyboard focus·삭제 확인·계정 전환/저장 복원을 수용 기준과 연결하되 Q-079 정책을 먼저 확정한다.
