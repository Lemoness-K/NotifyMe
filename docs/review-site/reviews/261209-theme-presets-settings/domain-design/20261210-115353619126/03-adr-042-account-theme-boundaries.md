---
layout: review
title: "ADR-042 계정별 테마의 정의·저장·화면 수명 경계"
source_path: "docs/decisions/ADR-042-account-theme-boundaries.md"
permalink: "/reviews/261209-theme-presets-settings/domain-design/20261210-115353619126/03-adr-042-account-theme-boundaries/"
---

# ADR-042 계정별 테마의 정의·저장·화면 수명 경계

- 상태: 제안 초안 (Proposed). 독립 검토와 단계 승인 전의 기술 설계안이며 승인된 사용자 정책·구현 완료 기록이 아니다.
- 날짜: 2026-12-09 (Asia/Seoul)
- 원천 결정: D-123(네 프리셋), D-125(USER 저장), D-121(필요한 테마 기반 보완), D-118(위험 삭제 버튼과 확인 흐름 보존), D-019(설정 소유)
- 관련 기능·기준: F-SET-008·F-SET-005, PR-AC-076~080, US-007~009, DS-017·DS-020
- 기존 경계: [ADR-020 공유 UI·플랫폼 어댑터](./ADR-020-responsive-web-and-platform-adapters.md), [ADR-024 Prisma·SQLite 접근](./ADR-024-prisma-orm-sqlite-access.md), [ADR-041 인증 복원·변경 조정](./ADR-041-persistent-login-coordination.md)

## 맥락

현재 기본+A/B/C 네 프리셋을 선택하고 같은 계정의 앱·웹에서 로그인하거나 설정을 다시 읽을 때 적용하는 범위는 D-123·D-125로 선택됐다. 이번 기록은 그 정책을 구현할 논리 책임의 분리안이며 새로운 저장 정책을 결정하지 않는다. 현행 CSS의 직접 지정 색과 개인 설정 경로를 함께 확장할 때 UI·서버의 허용값이 달라지거나 표시 선호가 인증·업무 데이터의 소유 경계에 섞이지 않도록 해야 한다.

현재 개인 설정은 하나의 논리 `UserSettings` 읽기/쓰기 계약에서 처리하지만 실제 저장은 여러 위치에 걸쳐 있다. `locale`은 `UserSettings`, 표시 시간대는 `User.timeZone`, 개인 설정 revision은 `User.settingsRevision`에 있다. 논리 모델의 속성을 그대로 새 DB 열이나 DTO 선언으로 해석하면 기존 저장·revision과 호환되지 않는다.

상세 시안의 [독립 검토](../../aidlc/spaces/default/intents/261209-theme-presets-settings/inception/refined-mockups/reviews/review-01.md#findings)는 A 저장 중 이탈→설정 재진입→C 선택 후 옛 A 응답이 새 선택을 덮는 사례와 변경 없는 저장 조건의 불일치를 남겼다. 요구사항 검토의 이탈·세션 종료 의견과 출처를 구분하며, 두 시안 후속을 이 문서만으로 해결 완료로 처리하지 않는다.

## 결정안

기존 세 책임 경계를 확장하고 작은 순수 정의 경계 하나를 추가하는 안을 제안한다. 이는 논리 코드 경계이며 새로운 서비스·배포 단위의 결정이 아니다.

| 경계 | 책임과 소유 | 참조 방향 |
|---|---|---|
| `Authentication` | 기존 본인 신원·세션 수명·접근 회수. 테마를 자격이나 인증 저장 journal에 보관하지 않는다. | 설정과 공유 UI가 기존 신원을 사용하며 역방향 테마 의존을 추가하지 않는다. |
| `ThemeDefinitions` | 공통 허용 프리셋 식별과 읽기 기본 해석. UI 전용 표현 자산과 서버용 순수 식별 진입을 분리한다. | 설정 validator/catalog와 공유 UI가 같은 식별 원천을 사용한다. 서버는 CSS·DOM·React 모듈을 가져오지 않는다. |
| `HouseholdAndSettings` | 기존 본인 USER 설정의 기준 값·catalog·검증·revision·멱등성·짧은 transaction. locale·timeZone과 다른 사용자 값을 보존한다. | 기존 인증과 순수 테마 식별 정의에 의존한다. |
| `SharedWebUi` | 본인 계정·세션의 확인된 값과 현재 폼의 임시 선택·요청 수명을 분리하고 공유 화면에 표현한다. | 기존 인증·개인 설정·테마 정의를 사용한다. |

누락·미지원 **읽기 값**은 현재 기본 프리셋으로 표시하되 원본 값을 쓰거나 지우지 않는다. 지원하지 않는 **쓰기 입력**은 서버가 거부하며 기본값으로 조용히 정규화하지 않는다. 이 구별을 UI 선택 목록·읽기 해석·서버 validator/catalog의 공통 식별 원천과 연결한다. UI 표현은 의미별 색·표시 이름 자원에 연결하고 서버 저장 검증이 렌더링 구현에 의존하지 않게 한다.

논리 설정 소유는 계속 USER다. `User.settingsRevision`과 기존 멱등·부분 수정 계약을 유지하고 locale·timeZone을 테마 쓰기로 바꾸지 않는다. 논리 `UserSettings`에 테마 선호를 표현하는 것이 구체 DB 열·API 필드·enum 식별자의 확정을 뜻하지 않는다.

UI의 확인값과 임시 선택은 수명이 다르다. 서버에서 확인한 선호는 계정·세션에, 선택 중 값은 현재 폼 인스턴스에, 진행 중 요청은 그 요청을 만든 폼·신원에 귀속시킨다. 이전 계정이나 이전 폼의 응답은 현재 폼의 새 임시 선택과 성공 안내를 덮지 않는다. 이전 저장의 확인값 반영과 현재 폼의 선택 보존을 분리하고, 폼·편집·요청의 식별과 재조회·재저장 조정은 후속 기능 설계에서 구체화한다.

이 책임을 표현하는 여섯 논리 모양은 `AuthenticatedAccount`, `ThemePreset`, `UserSettings`, `ConfirmedPreferences`, `PreferenceDraft`, `PendingPreferenceRequest`다. UI 임시 상태는 DB 엔티티가 아니며, 전체 속성·식별·참조는 [단계 컴포넌트 설계안](../../aidlc/spaces/default/intents/261209-theme-presets-settings/inception/domain-design/components.md)에 연결한다. 이 ADR은 속성 표나 API를 별도 원본으로 복제하지 않는다.

## 영향

- 허용 식별 원천을 함께 사용해 선택 UI·서버 검증·catalog의 불일치를 검증할 수 있다. 공유 정의의 변경이 양쪽에 영향을 주므로 실제 import 경계와 일치 검사가 필요하다.
- 기존 USER 저장과 인증·업무·네이티브 OS 경계를 유지한다. 새 외부 서비스·의존물·실시간 다른 기기 변경을 추가하지 않는다.
- 확인된 서버 값과 현재 폼 초안을 분리하면 같은 계정에서도 이전 폼 응답으로 새 선택이 덮이는 위험을 다룰 수 있다. 설계안 자체가 경쟁 상태를 해결하거나 회귀 통과를 입증하지는 않는다.
- 시안 검토의 재진입 선택 보호·변경 없음 저장 조건은 열린 기술 후속이다. 기능 설계에서 소유·수명을 명시하고 제품 구현 전에 해당 시나리오의 회귀 검증 및 시안·기대값 정합화를 수행한다.
- 계약 설계에서 물리 필드·허용 식별·버전 호환을, 기능 설계에서 구체 상태·메서드·실패 처리를, 후속 검증에서 migration·복구·실제 UI/API/임시 DB를 정한다. 개발 단위·배포 단위·운영 전환은 이 ADR로 승인하지 않는다.

## 검토한 대안

다음은 제안안을 비교하며 제외한 대안으로, 최종 승인된 결정이나 별도 제품 정책이 아니다.

| 대안 | 제안안에서 제외하는 이유 |
|---|---|
| UI와 서버가 허용 프리셋을 각각 정의 | 변경은 작지만 선택 목록·validator·catalog가 서로 달라질 위험이 남는다. 공통 식별 원천과 양쪽 검증으로 대체한다. |
| 독립 테마 서비스 | 고정 네 프리셋을 위해 통신·장애·배포·운영 의존이 늘어나며 RPi 단일 제품의 현재 범위에 과도하다. |
| 정의·저장·화면 수명을 모두 UI 한곳에 집중 | 서버의 신뢰된 허용값 검증과 USER 저장 소유가 UI 수명에 섞이고 UI 자산을 서버가 참조할 위험이 있다. |

## 추적과 남은 검증

정책 원본은 [결정 등록부](../decision-register.md#확정된-사용자-결정), 수용 기준은 [제품 요구사항 §6.2](../01-product-requirements.md#62-네-프리셋-테마와-계정별-저장), 설정 수명주기는 [설정 설계](../05-settings-and-feature-configuration.md#7-현재-설정-항목), 진행·후속 상태는 [DS-020](../09-feature-design-coverage-and-backlog.md#ds-020)을 따른다. 구현·테스트·운영 배포는 아직 미착수다. 검토·승인 결과와 실제 검증 근거가 생기면 그 상태를 별도로 갱신한다.
