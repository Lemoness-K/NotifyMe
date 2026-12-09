---
layout: review
title: "기존 사용자 제약의 재확인"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/practices-discovery/discovered-rules.md"
permalink: "/reviews/261209-theme-presets-settings/practices-discovery/20261209-034451608098/02-discovered-rules/"
---

# 기존 사용자 제약의 재확인

상태: 단계 검토용 산출물. 아래 항목은 `AGENT.md`와 최신 `AGENTS.md`, 기존 확정 결정의 명시적 제약을 요약한다. 이번 정적 조사에서 AI가 제안한 새 규칙이 아니다. 원본·근거는 [evidence.md](evidence.md)에 연결한다.

## Mandated

- ALWAYS 위임된 AI-DLC는 서브에이전트가 실행하고 메인 에이전트가 산출물과 검증 근거를 검토하며, 일반적인 기술 판단과 실제 사용자 승인 기록을 구분한다. (`AGENTS.md` 위임된 AI-DLC 실행과 검토; 사용자 `08daaae2`·`f93d130d`)
- ALWAYS 기존 결정·요구사항·열린 질문의 ID와 다른 세션의 변경을 보존하고, 미결정 제품 정책을 확정 요구사항처럼 쓰지 않는다. (`AGENT.md` §2~4·§9)
- ALWAYS 동작 변경의 테스트를 먼저 작성·검토하고 가능한 경우 실패 확인 뒤 구현하며, 관련 typecheck·unit/UI·API integration과 변경 시 JVM 검증을 수행한다. (`D-071` 테스트 우선 구현; `AGENT.md` §8)
- ALWAYS build 등 `dist`를 쓰는 검증은 사용 서비스가 참조하지 않는 별도 작업 복사본에서 수행하고 실제 사용 경로·자산·DB 대상의 불변을 대조한다. (`AGENT.md` §8; 기존 팀 실천)
- ALWAYS 운영 전환 전에 구체 검증·복구 절차와 대상 버전을 확인하고 승인 범위에서 수행하며, 실행·미수행과 사용자 확인 절차를 구분해 기록한다. (`AGENT.md` §8~9; 기존 운영 실천)

## Forbidden

- NEVER 운영 DB·실사용 데이터·계정·운영 자격 증명을 자동 테스트에 사용하거나 환경 파일 전체·비밀값·DB 내용을 출력한다. (`AGENT.md` §7~8; 기존 프로젝트 금지 규칙)
- NEVER 다른 세션의 변경을 덮어쓰거나 stash·reset·clean 등으로 공유 작업 트리를 임의 정리한다. (`AGENT.md` §9; 기존 프로젝트 금지 규칙)
- NEVER 승인되지 않은 서비스 전환·재시작·proxy reload·사용 릴리스 삭제·과거 데이터 복원·네트워크 공개 확대를 실행한다. (`AGENT.md` §6·§9·§11; 기존 프로젝트 금지 규칙)
- NEVER 테마 작업의 일부라는 이유로 DIY·시스템 다크모드·자동 보색·새 외부 의존물이나 `Q-079`(저장 소유·동기화)의 미결정 정책을 자동 확정한다. (`D-123` 네 가지 테마 설정; `D-124` 별도 작업; 결정 등록부)
- NEVER 실제 사용자 응답이 필수인 절차의 승인 기록을 만들어 우회하거나 서브에이전트 출력을 검토 없이 그대로 사용자에게 전달한다. (`AGENTS.md` 위임된 AI-DLC 실행과 검토)
