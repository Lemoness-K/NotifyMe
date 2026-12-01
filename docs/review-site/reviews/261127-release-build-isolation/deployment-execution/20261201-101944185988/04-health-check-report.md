---
layout: review
title: "DS-030 전환 후 서비스 상태"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-execution/health-check-report.md"
permalink: "/reviews/261127-release-build-isolation/deployment-execution/20261201-101944185988/04-health-check-report/"
---

# DS-030 전환 후 서비스 상태

## Sources

- [배포 구성](../deployment-pipeline/cd-config.md), [배포 전략](../deployment-pipeline/deployment-strategy.md), [환경 목록](../environment-provisioning/environment-inventory.md), [전환 기록](deployment-log.md), [시험 결과](smoke-test-results.md).
- NFR1~NFR4·NFR6, FR2.2·FR4.1~FR4.3·FR5.1~FR5.2·FR6.2 및 DS-030·D-104~D-106을 기준으로 한다.

## 실제 결과와 독립 재확인

root 소유 deployment-outcome.json은 applied, selected=isolated-b-20261201, controllerSettled=true/inactive, pending=false, verified=true, elapsedMs=2310, within300Seconds=true, cleanupRequired=false다. 실제 전환 확인 시각은 2026-12-01T10:00:31.477Z다.

추가 읽기 전용 검증은 10:05:01.349Z에 통과했다. 이 검사에서는 서비스를 재시작하거나 자료 내용을 읽지 않았다.

| 항목 | 실제 확인 |
|---|---|
| API | PID699282 active, cwd /opt/notify-me-release/releases/isolated-b-20261201 |
| API 실행 파일 | 같은 B의 runtime/bin/node 및 dist/server/main.js |
| 프록시 | PID699311 active, 보호 tools의 Caddy와 B의 ops/Caddyfile, --adapter caddyfile·no resume |
| 선택 | selected→releases/isolated-b-20261201 |
| API 내부 health | 204 |
| 프록시 내부 health | 404 |
| HTML/JS/CSS | API·프록시 모두 B manifest 및 DS-027 수용 해시와 일치 |
| 영속 참조 | 실제 프로세스의 DB/file URL·삭제 기록·기타 고정 영속 참조가 기존 값과 일치 |
| 원래 설정 | 단위 본문/20 설정/환경 파일/Caddyfile6개 SHA·UID/GID/모드 유지 |
| 영구 설정 | 두 단위80 설정 실제 로드. 재시작 시 selected 경로 사용 |
| 임시 설정 | 실제90 override 제거, 남은 systemd Job 없음 |
| 제어 | control-readable-20261201, source systemd.mjs SHA4a6b6a51bd57847e969c38b29165e3914bd46268864c1c0c4f521bf958e7aa9c |
| 프로파일 | root 설치/읽기 확인 receipt의 SHA0913789141d9eb74275d72c444a47444a1343b31498baff6eb2115e542661c90 |

프록시 cwd는 사용자 home이지만 실제 executable/config/static root는 보호 경로이므로 개발 checkout을 참조하지 않는다. API/웹의 고정 경로 분리는 실행 중 프로세스와 로드된 설정을 함께 대조했다.

## 보존한 웹 기준

| 파일 | SHA-256 |
|---|---|
| HTML | d6f96d3e3420604a41abd76e459875b6a3f44165dee7c754d62ae8bd69e8fd40 |
| index-CQYWdQRW.js | 1dde57ae22339d8e1644112224a21fe62d20f82c977421a4d0edbcc04a862e07 |
| index-CfSltg2k.css | 4047eba896800da240f1c8a9922323a2615a8af074842086a3d526c9514ca9d4 |

## 실제/미수행의 구분

root 설치·서비스 UID 쓰기 거부·root→사용자 관리자 연결·root 작성 설정 읽기·보호 앱 최신 합성 자료 유지·실제 B 전환/정리는 확인됐다. 기존 데이터/계정/키/백업의 값 자체를 조회·fixture로 복사하거나 과거로 복원하지 않았다. 실제 로그인/업무 내용 확인은 사용자가 기존 주소에서 수행해야 한다.

호스트 재부팅·운영 실패를 유도한 자동 rollback·부하 p95는 미수행이다. 실제 B가 성공했으므로 recoveryFailureOperation=null은 복구가 시험됐다는 뜻이 아니다. 기존 격리 실패/중단 리허설의 성공과 실제 운영 복구를 구분한다.

## Assumptions & Open Questions

관측 구성·공간/로그 관리와 최종 로드맵 정합은 다음 운영 관측 작업으로 연결한다. 재부팅을 추가로 실행해 현재 사용 서비스를 멈추지 않는다. 사용자 사본 정리 뒤에도 보호 A/B와 root staging/기록은 보존하며 기존 자료/백업은 삭제하지 않는다.
