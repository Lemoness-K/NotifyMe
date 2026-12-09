---
layout: review
title: "개발 실천의 근거와 조사 한계"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/practices-discovery/evidence.md"
permalink: "/reviews/261209-theme-presets-settings/practices-discovery/20261209-034451608098/03-evidence/"
---

# 개발 실천의 근거와 조사 한계

## 조사 상태

2026-12-09 KST, `261209-theme-presets-settings`의 Practices Discovery 결과다. 단독 릴리스 담당자가 기존 팀 실천과 정적 근거를 대조하고 메인 에이전트의 문서 검토 의견을 반영했다. 현재 단계의 support_agents가 비어 있어 별도 기여 파일·독립 지원 검토는 없다. 제품 코드 변경, 테스트·build·배포·운영 제어·원격 성공 상태 조회는 수행하지 않았다.

## 확인한 원본

| 원본 | 확인 내용과 판단 경계 |
|---|---|
| [AGENTS.md](../../../../../../../AGENTS.md), [AGENT.md](../../../../../../../AGENT.md) | 위임 실행·메인 검토, 제품/문서 우선순위, 테스트 우선·격리 검증, 운영 보호, Issue·Pages 공개 검토 절차 |
| [결정 등록부](../../../../../../../docs/decision-register.md) | `D-123` 네 가지 테마·설정, `D-124` 별도 작업, `Q-079` 저장 소유·동기화 열림, Android 실제 확인 연기 |
| [테스트 전략](../../../../../../../docs/08-test-strategy.md) | TDD, TypeScript·unit/UI·API integration, 전체 lines80%, 별도 E2E/JVM/실기기 경계, synthetic·임시 SQLite |
| [운영 기록](../../../../../../../docs/06-deployment-and-operations.md) | DS-030 분리 이후 고정 릴리스와 개발 검증 경계, `ui-20261208` 운영 기록과 D-118 소스/미리보기의 구분. 실시간 서비스 점검을 대신하지 않음 |
| [기존 팀 실천](../../../../memory/team.md), [프로젝트 규칙](../../../../memory/project.md) | 다섯 실천 영역의 이전 확정 기준, 과거 릴리스 분리 작업에 특정된 설명과 현재에도 적용할 일반 원칙을 구분 |
| [package.json](../../../../../../../package.json), [vitest.config.ts](../../../../../../../vitest.config.ts) | typecheck/build/unit/coverage/E2E/JVM/verify:u1 script, 전체 lines80 threshold. script 정의를 실행 성공으로 해석하지 않음 |
| [애플리케이션 CI](../../../../../../../.github/workflows/u1-app-ci.yml) | hosted runner·Node24·npm ci·DS-030 Node tests·Caddy/Chromium 준비·verify:u1 정의 |
| [Android CI](../../../../../../../.github/workflows/android-u4-ci.yml) | Node24/JDK21/SDK36·공유 웹 build/cap sync·JVM·app unit/assembleDebug 정의. 이번 기기 검증을 뜻하지 않음 |
| `git log -8 --format='%h %s'`, `git branch --show-current` | 로컬 HEAD `63acbc1ebd82a58862fefd55f28f7005def0409d`, 현재 master, 최근 승인 단계별 구현·검증 기록을 확인. 미커밋 변경이나 원격 이력을 이 로그가 모두 대표하지 않음 |

## 승인된 코드 분석 입력

| 입력 | 실천 판단에 반영한 내용 |
|---|---|
| [code-structure.md](../../../../codekb/toyproj_notify_me/code-structure.md) | 단일 npm 서버·공유 웹과 Android/schedule-core build 경계, ESM·locale 관례 |
| [technology-stack.md](../../../../codekb/toyproj_notify_me/technology-stack.md) | 기존 Node/TS/React/Nest/Prisma/Firebase/Capacitor 도구 재사용, 별도 테마 패키지 없음 |
| [dependencies.md](../../../../codekb/toyproj_notify_me/dependencies.md) | 테마 표현·설정 경계와 인증·업무·native OS 경계를 섞지 않는 변경 범위 |
| [code-quality-assessment.md](../../../../codekb/toyproj_notify_me/code-quality-assessment.md) | strict TypeScript·coverage/E2E/JVM 설정, 전용 lint/formatter 미확인, 테스트 존재와 통과의 차이 |
| [architecture.md](../../../../codekb/toyproj_notify_me/architecture.md) | Caddy/systemd 고정 릴리스, 공유 웹 UI와 Android OS 표현 분리, 현행 설정 저장 경로 |
| [business-overview.md](../../../../codekb/toyproj_notify_me/business-overview.md) | 4프리셋 승인 범위, 열린 Q-079, D-118과 운영 버전 구분 |

## 다섯 실천 영역의 판단

| 영역 | 근거로 확인한 기존 방침 | 이번 처리 |
|---|---|---|
| Way of Working | 원본/ID·다른 작업 보존, 위임 실행과 메인 검토 | 새 작업 방식 선택을 요청하지 않고 최신 사용자 지시를 반영 |
| Walking Skeleton | 기존 작은 연결 검증과 현재 Construction 설정 준수 | 이번 테마의 첫 구현 단위·명령을 미리 확정하지 않고 후속 설계에 연결 |
| Testing Posture | D-071·tdd·명시적 순서·전체80%·격리 데이터 | 기준 유지. 과거 미완료 전체 gate를 이번 통과로 기록하지 않음 |
| Deployment | 운영 고정 사본·개발 산출물 분리·별도 전환 승인 | 자동 운영 배포·상시 staging을 새로 도입하지 않음 |
| Code Style | TypeScript ESM·기존 도구·한국어 문서·locale resource | 새 linter/formatter/의존물 없이 기존 관례 유지 |

## 인터뷰와 미해결 사항

- 이번 다섯 실천 영역에서 기존 사용자 지시와 확정 기준으로 판단할 수 없는 새 선택은 발견하지 못했다. 질문 개수를 맞추기 위한 인터뷰나 사용자 답변을 만들지 않았다. [인터뷰 점검](practices-discovery-questions.md)은 재질문하지 않은 근거만 기록하며 사용자 답변이나 승인 영수증이 아니다.
- `Q-079`(테마 저장 소유·동기화)는 제품 요구사항 단계에서 해결할 질문으로 유지한다. 기존 USER locale 기능과 설치별 OS 설정이 있다는 사실만으로 어느 쪽을 선택하지 않는다.
- 기존 project.md에는 과거 PR 반영 관행과 뒤의 직접 반영 관행이 함께 보존돼 있다. 최신 명시 지침·원격 상태·정확한 승인 범위를 실제 반영 시 대조해야 한다. 이번 조사에서는 커밋·푸시·원격 이력 변경을 수행하지 않았고 새 강제 푸시 권한을 부여하지 않는다.
- 이전 team.md의 Walking Skeleton·Deployment에는 당시 DS-030 릴리스 분리 작업의 다음 행동이 포함돼 있었다. 이번 결과는 이미 운영이 분리된 기록을 존중해 그 내용을 현재 테마 구현 계획으로 복제하지 않고 일반 검증·복구 원칙만 유지한다.
- 단계 일지는 사용자 AGENTS의 자동 유지·수동 편집 금지와 output-only 규약을 따라 읽거나 probe·생성·수정하지 않았다. 등록된 Codex append transport가 확인되지 않은 한계를 남기며 일지 작성 완료를 주장하지 않는다.

## 다음 처리

다섯 실천 영역의 기존 기준과 추가 질문이 없다는 인터뷰 점검을 통합했다. 메인 에이전트가 검토한 상대 링크 수정도 반영했다. 실천 발견 기록·승인 대기·공개 검토·승인·승격은 메인 에이전트가 정상 절차로 처리하며, 이 담당자는 memory/team.md·project.md 승격이나 단계 승인 기록을 수행하지 않았다.
