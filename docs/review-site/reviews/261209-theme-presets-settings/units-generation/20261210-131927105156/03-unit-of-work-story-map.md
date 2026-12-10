---
layout: review
title: "테마 이야기와 개발 단위 연결"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/units-generation/unit-of-work-story-map.md"
permalink: "/reviews/261209-theme-presets-settings/units-generation/20261210-131927105156/03-unit-of-work-story-map/"
---

# 테마 이야기와 개발 단위 연결

## 원본과 읽는 법

[사용자 이야기](../user-stories/stories.md)의 실제 US1.1·US1.2·US1.3을 [단위 정의](unit-of-work.md)의 U1에 연결한다. 이 이야기·수용 시나리오는 제품 ID를 대체하지 않는 intent별 별칭이며 원래 제품 정의와 매핑은 상위 이야기 원본을 따른다. [요구사항](../requirements-analysis/requirements.md)과 [도메인 경계](../domain-design/components.md)도 유지한다.

U1이 세 이야기의 아홉 수용 기준을 모두 실현하므로 각 행에 U1과 같은 디렉터리를 연결한다. 아직 실행한 제품 검증이 아니라 이후 구현·검증 책임의 배정이다.

## 이야기별 단위 배정

| 이야기 | Unit ID | Directory | 제품 연결·의미 | 해당 수용 시나리오와 U1의 검증 책임 |
|---|---|---|---|---|
| US1.1 | U1 | u1-account-themes | US-007 — 네 프리셋 선택·저장·기존 업무 UI, F-SET-008·F-SET-005 | AC1.1.1 / PR-AC-076: 미설정 기본·네 선택·기본 복원, registry/default unit과 실제 선택 UI. AC1.1.2 / PR-AC-077: 본인 USER 저장·현재 적용·catalog/validator 일치·다른 설정/가족 보존, 실제 HTTP·임시 SQLite·UI. AC1.1.3 / PR-AC-080: 네 테마/ko/en/대표 폭·focus·키보드/터치·기존 등록/완료/삭제 확인의 Chromium·UI 회귀. |
| US1.2 | U1 | u1-account-themes | US-008 — 같은 계정 복원·다른 가족과 분리, F-SET-008 | AC1.2.1 / PR-AC-077: 두 합성 context의 로그인·설정 재조회 적용, 실제 HTTP/UI. AC1.2.2 / PR-AC-077: 두 사용자·계정 전환·늦은 응답 격리·타인 수정 거부·기존 가구 권한 보존, 지연 응답 UI와 HTTP/임시 SQLite. AC1.2.3 / PR-AC-078: 누락·미지원 읽기의 기본 표시와 locale/timeZone·업무 보존, unit·기존 자료가 있는 임시 migration·UI. |
| US1.3 | U1 | u1-account-themes | US-009 — 실패·충돌·잘못된 입력에서 회복, F-SET-008·F-SET-005 | AC1.3.1 / PR-AC-079: 통신/거부/구 서버 실패에서 선택과 확인값 구분·거짓 성공 금지·재시도, UI와 실제 HTTP/임시 DB. AC1.3.2 / PR-AC-079: revision 충돌·멱등 재전송·중복 제출·부분 수정과 다른 선호 보존, 두 context의 HTTP/임시 SQLite·UI. AC1.3.3 / PR-AC-078: 미지원 문자열·잘못된 자료형의 서버 거부와 기존 값 불변, validator unit·실제 API·임시 DB. |

## 공통 책임과 단위 내부 진행 방식

세 이야기는 같은 USER 저장·공통 식별·공유 UI 수명 경계를 사용한다. 단위 간에 나눠 구현하는 이야기는 없고, U1 내부의 여러 논리 컴포넌트가 협력한다. 같은 이야기를 여러 독립 단위에 중복 배정하지 않는다. 정확한 메서드·API·자료형·오류와 각 AC의 기능 설계 추적은 후속 계약·기능 설계에 남긴다.

단위 내부에서는 변경 동작과 경계 사례의 테스트를 먼저 작성·검토하고 가능한 경우 실패를 확인한 뒤 구현한다. 정상 저장만 끝내고 계정 격리·충돌·실패 안전성을 미래 단위로 미루지 않는다. 후속 전달 계획에서 구체 작업 루프·실행 명령을 정하며 여기서는 경제적 순서나 별도 출시 우선순위를 지정하지 않는다.

상세 시안의 [독립 검토](../refined-mockups/reviews/review-01.md#findings)에 남은 재진입 새 선택 보호와 변경 없는 저장 조건은 U1의 폼 수명·저장 가능 판정 설계 및 회귀에 포함한다. 기존 요구사항 검토의 R-01(이탈·세션 종료 대응)과 출처를 구분하며 아직 해결 완료가 아니다. 실제 제품에서 구현·검증 증거가 생기면 [DS-020](../../../../../../../docs/09-feature-design-coverage-and-backlog.md#ds-020)의 원본 후속 상태를 갱신한다.

NFR-UX-001~003(반응형·조작·색 외 상태), NFR-I18N-001(locale resource), NFR-SEC-001(기존 업무 권한)은 관련 흐름의 검증에 연결한다. NFR-PERF-001·002(기존 응답 목표·RPi 자원)의 측정 조건과 증거는 품질 설계·테스트에서 구체화한다. 기존 전체 line coverage 80% 기준과 테스트 우선 방침을 보존한다. 공유 코드 검증과 Android 실기기·운영 배포 검증은 구분한다.

## 연결 확인

상위 US 세 개를 각각 한 행으로 배정했고 단위 집합의 유일한 U1에 구현 책임이 있다. 각 행의 세 AC를 합쳐 아홉 AC가 모두 포함된다. [traceability.json](traceability.json)의 세 `OK` 대상도 이 표의 U1이어야 한다. 이 문서의 연결 검사는 실제 제품 수용 기준을 통과했다는 주장이 아니다.
