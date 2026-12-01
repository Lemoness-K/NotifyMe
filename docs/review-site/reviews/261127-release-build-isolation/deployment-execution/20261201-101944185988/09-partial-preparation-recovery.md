---
layout: review
title: "DS-030 보호 사본 준비 중 연결 오류와 이어서 실행"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-execution/partial-preparation-recovery.md"
permalink: "/reviews/261127-release-build-isolation/deployment-execution/20261201-101944185988/09-partial-preparation-recovery/"
---

# DS-030 보호 사본 준비 중 연결 오류와 이어서 실행

> 이 문서는 준비·승인 당시의 이력이다. 이후 2026-12-01 실제 B 전환이 성공했다. 현재 상태·적용 버전·복구 명령은 [실제 전환 기록](deployment-log.md), 독립 재확인은 [서비스 상태](health-check-report.md)를 우선한다.

## Sources

- [승인된 전환 범위](service-transition-plan.md), [적용 기록](deployment-log.md), [기본 시험](smoke-test-results.md), [서비스 상태](health-check-report.md).
- 사용자 3b040084의 조건부 전환 승인은 유지한다. c8e86a85는 첫 구간 실패의 보고이며 새로운 전환 승인이나 서비스 장애 수용이 아니다. DS-030·D-104·D-105·D-106과 기존 자료/화면 보존 조건을 유지한다.

## 관측한 실패 위치와 현재 상태

사용자 출력은 A 작업의 `result=staged` 이후 `fetch failed`/`EPIPE`다. 원래 준비 도구는 긴 동기 파일 복사 뒤 다시 health를 확인하며, A 게시 전에 이 검사에서 종료됐다. 읽기 전용 재확인에서는 게시 경로가 비어 있고 기존 API PID 585087·프록시 PID 520981/기동 시각이 유지됐다. API204·프록시 내부404·DS-027 응답 해시·fingerprint도 기준선과 일치한다. 실제 서비스 재시작이나 앱 릴리스 전환은 없었다.

A의 private staging은 일반 사용자에게 읽기 권한이 없으므로 이 세션에서 전체 내용을 확인했다고 주장하지 않는다. 이어서 실행하는 root 도구가 실제 A staging의 전체 manifest/파일 해시·소유권을 먼저 검증한다. 계획의 승인 필드가 변경됐고 A 사본이 있으므로 처음 준비 명령을 반복하거나 사본을 삭제하지 않는다.

## 수정과 검증

긴 동기 복사 동안 닫힌 keep-alive 연결의 재사용이 가능한 원인이다. EPIPE만으로 유일한 원인을 확정하지 않는다. 상태 확인을 매 요청의 `agent:false`·`Connection:close`로 바꿔 기존 소켓을 재사용하지 않게 했다. API204·프록시404·5초 제한은 그대로이며, redirect나 네트워크 실패를 성공으로 바꾸거나 자동 재시도하지 않는다. 응답을 소비한 뒤 완료하고 본문은 보관하지 않는다.

새 연결 사용/서버 idle 연결 종료, 기대404 구분, redirect/500 거부와 재시도 없음, connection reset 거부, 응답 지연의 기한을 검증한 Node 시험 5개가 모두 통과했다. 제품/공유 dist를 빌드하거나 사용 서비스/제어 버전 73e7d2c를 수정하지 않았다.

이어가기 도구의 구문 검사와 일반 UID 실행 거부도 확인했다. 시험한 HTTP 함수 본문과 root 도구에 넣은 함수 본문을 같은 바이트로 유지한다. 실제 root 이어가기는 아직 미수행이다.

## 허용하는 단 하나의 이어가기 상태

| 항목 | 검사와 행동 |
|---|---|
| 승인 계획 | root 계획 SHA-256 A `84cc41857d006ad7e1ec5cd7ef0efd499b51c4aa8ad1aa2ba24a7baa7151c3e0`, B `edf5374e42bd6f2ed66e14fba317ff398b52813ccb2054a6b6c3f34db16c3666`와 일치. 승인 id/sourceMessage·profile·baseline 미인정 상태 대조 |
| 전환 실행 상태 | active/launch/완료 receipt·selected·새 80 설정 없음 |
| 원래 서비스/설정 | 기존 PID/ActiveState·설정 6개 해시/UID/GID/모드·가용 메모리·API204/프록시404 유지 |
| A staging | A 작업 디렉터리에 payload만 존재. 고정 manifest와 전체 파일·root 소유권 검사 통과 |
| B와 게시 경로 | B staging은 비어 있고 게시 경로도 비어 있음. 다른 진행 상태를 자동 추론하지 않음 |
| 복사 순서 | **A publish → B stage → B publish**. A stage를 반복하지 않음 |
| 공간 | 현재 가용 3,019,563,008 bytes. 남은 사본 3개를 각600MiB와 여유1GiB로 계산해 시작 최소2,824MiB, 이후 복사별 재확인 |
| 자원/동시 실행 | 기존 대상 flock·CPUQuota100%·MemoryMax2G·nice10·가용 메모리3GiB 유지 |

상태가 하나라도 다르면 쓰기를 시작하지 않는다. 해시가 다른 계획을 다시 승인하거나 baseline을 인정하지 않으며, 임의 덮어쓰기/정리/재시작도 하지 않는다. 사본 준비가 성공하면 동일한 root 소유 `apps-preparation-result.json`을 기록하고 일반 UID의 보호 앱 A→B→A 기동 검사로 이어간다. 그 결과 확인 전 실제 서비스 재시작을 시작하지 않는다.

## 고정 도구와 실행 경계

새 도구는 intent의 `.aidlc-engine/resume-approved-apps.mjs`이며 SHA-256은 `367954dfece9dcf21dfe764dd47a453e79a7270664e4cdcf46688a546d3e5bf8`다. 새 root 소유 경로 `/opt/notify-me-release/resume-approved-apps-20261201.mjs`로 복사하고 고정 해시를 확인한 뒤에만 실행한다. 기존 준비 도구와 A 사본은 보존한다.

현재 세션에는 관리자 인증이 없으므로 본인 터미널에서 실행해야 한다. 실제 root 실행 결과와 이어지는 일반 UID 검사 결과를 받은 뒤 기존 승인 범위에서 다음 구간으로 진행한다. 보호 사본 준비 실패를 배포 완료로 처리하지 않는다.
