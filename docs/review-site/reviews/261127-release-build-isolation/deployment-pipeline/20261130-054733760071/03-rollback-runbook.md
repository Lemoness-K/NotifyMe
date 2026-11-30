---
layout: review
title: "DS-030 자동·수동 복구 안내"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-pipeline/rollback-runbook.md"
permalink: "/reviews/261127-release-build-isolation/deployment-pipeline/20261130-054733760071/03-rollback-runbook/"
---

# DS-030 자동·수동 복구 안내

## Sources

- [확인한 구현 범위](deployment-pipeline-questions.md), [CI 구성](../../construction/ci-pipeline/ci-config.md), [통과 기준](../../construction/ci-pipeline/quality-gates.md), [인프라 명세](../../construction/infrastructure-design/infrastructure-specification.md), [전환 설계](../../construction/infrastructure-design/cicd-pipeline.md).
- [기존 커밋의 실제 CI 결과](../../verification/ci-run-50c77bc.md). DS-030(개발/사용 릴리스 분리), D-070·D-071(격리·테스트 우선), D-077(systemd), D-104(DS-027 화면 수용), D-105·D-106(분리·자동 복구/5분)을 유지한다.
- 사용자 메시지 55ec39f0가 도구/테스트 작성 범위를 확인했다. 실제 관리자 설치·서비스 전환 승인을 대신하지 않는다.

## 적용 전제

현재 도구는 운영에 설치하지 않았다. 다음 환경 준비에서 실제 control/tool/job ID·프로파일/manifest/설정 해시·단위와 명령을 고정하고 검증해야 한다. 저장소 파일에 sudo를 붙여 운영을 변경하지 않는다.

- A의 기동·자료 호환·DS-027 보존과 B 입력/manifest를 입증한다.
- 기존 DB·삭제 기록·계정·키·권위 저장소·백업·주소를 유지한다.
- root 소유 설치·올바른 UID·고정 도구·selected 지속 배선·작업 승인/세대/설정 해시를 확인한다.
- 실제 비운영 취소/실패/중단·기동 제한·권한/부팅·300초 시험을 먼저 마친다.

## 자동 복구

1. 정확한 두 대상의 남은 후보 job을 취소한다. 프록시와 후보 앱을 stop하고 종료를 확인한다. 이미 정상 A인 앱은 불필요하게 종료하지 않는다.
2. A 임시 경로 고정·daemon-reload·실제 적용 설정 확인 뒤 두 대상만 한정 reset-failed한다. 초기화/기동이 불명확하면 반복하지 않는다.
3. 앱 A 확인 뒤 프록시 A를 기동한다. health·PID/실제 경로/포트·정적 응답/해시·영속 참조를 모두 확인하고 필요한 선택 복구를 한다.
4. A 확인은 rolled-back, 실패/초과는 manual-required다. 정리 미완료도 표시하며 B 적용 성공으로 집계하지 않는다.

DB 초기화·migration·과거 백업 덮어쓰기·계정/키 재생성·권위 볼륨 삭제는 도구에 없다. 현재 자료와 릴리스/설정/기록을 보존한다.

## 조회와 별도 수동 복구

설치된 고정 Node와 release-control.mjs로 다음 명령을 실행한다. 실제 문자열은 적용 승인 자료에 고정한다.

| 순서 | 명령/조치 | 조건 |
|---|---|---|
| 조회 | status --job <job> | 과거 결과와 selected. 현재 정상 여부는 verify로 별도 확인 |
| 자동 작업 종료 | notify-me-release-<job>.service inactive/failed 확인, 필요하면 해당 관리자 작업만 stop | 자동/수동 동시 전환 방지. 앱을 무작정 종료하지 않음 |
| 수동 승인 | root 소유 jobs/<job>/manual-approval.json에 승인 id·scope=manual-recovery·release=A | 별도 대응 승인. 같은 ID 재사용 거부 |
| 시작 | recover --job <job> --to <A> | 같은 대상 flock, 검증된 A·같은 최신 자료 |
| 확인 | verify --job <job> --release <A> | 복합 확인 전 성공 기록 금지 |
| 정리 | cleanup --job <job> | 건강한 선택·자기 설정 해시 확인. 자료/보존 릴리스 삭제 없음 |

새 수동 작업은 manual-<승인ID>에 결과를 남긴다. 수동 시간을 자동 300초 성과로 소급하거나 무한 반복하지 않는다. 실패하면 현재 상태/원인을 보고 새 대응을 결정한다.

## 결과별 대응

| 결과 | 의미·대응 |
|---|---|
| 시작 전 거부 | 원인을 해결하되 사용 파일을 과거 버전으로 덮지 않음 |
| applied | B 확인/확정. 현재 정상 여부와 사용자 화면 확인은 별도 |
| applied-cleanup-required | B 확인/확정·정리 필요. 정상 B를 무작정 재시작/rollback하지 않음 |
| rolled-back | B 적용 실패·A 복구 성공을 구분해 기록. 정리 필요 여부도 확인 |
| manual-required | 복구/마감/기록/설정 불확실. 증거·자료 보존 후 별도 수동 절차 |
| 부팅/세대/외부 설정 변경 | 기존 작업을 새 B 시도로 재실행하지 않고 실제 선택/상태/승인 재확인 |

전체 호스트/저장장치 장애는 기존 재해 복구와 구분한다. 공개 로그에는 작업·버전·단계·결과만 쓰고 원본 환경·업무 응답을 넣지 않는다.

## 검증과 인계

25개 도구 테스트에서 단계별 후보 실패·복구 실패·기한·기동 제한 초기화 순서·동시 flock·실제 worker 종료 후 journal 재개를 확인했다. 실제 관리자 설치·운영 stop/start·재부팅·초기 A·실제 300초는 미검증이다. 다음 환경 준비에서 해당 근거를 모으기 전 운영 전환 승인을 요청하지 않는다.

최종 인계는 실제 변경·적용 환경/버전·수행/미수행·사용자 확인·복구 근거·잔여 작업을 구분한다.

## Assumptions & Open Questions

실제 설치/보호 설정·입력/초기 A·비운영 적용부·리허설 근거는 미완료다. 이번 단계 승인은 실제 서비스 변경 승인이 아니다.
