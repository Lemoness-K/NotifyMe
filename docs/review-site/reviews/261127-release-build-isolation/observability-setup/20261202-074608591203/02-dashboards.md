---
layout: review
title: "DS-030 로컬 운영 점검 안내"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/observability-setup/dashboards.md"
permalink: "/reviews/261127-release-build-isolation/observability-setup/20261202-074608591203/02-dashboards/"
---

# DS-030 로컬 운영 점검 안내

## Sources

- [성능 설계](../../construction/nfr-design/performance-design.md), [보안 설계](../../construction/nfr-design/security-design.md), [복구 설계](../../construction/nfr-design/reliability-design.md), [운영 관측 명세](../../construction/infrastructure-design/monitoring-design.md), [인프라 명세](../../construction/infrastructure-design/infrastructure-specification.md).
- [사용자가 확인한 범위](observability-setup-questions.md), [실제 전환 기록](../deployment-execution/deployment-log.md), [최종 인계](roadmap-handoff.md). DS-030(사용 릴리스와 개발 build 분리), D-104(DS-027 화면 수용)·D-105(작업 선택)·D-106(자동 복구와 시간 목표), NFR6.1~NFR6.3(상태·정합·인계)를 적용한다.

## 구성과 현재 결과

새 웹 대시보드를 설치하지 않았다. 기존 명령을 사용해 현재 버전/정상성→전환 이력→공간/오류→대응 순서로 확인한다. 운영자 수동 확인이며 상시 수집·자동 알림은 아니다.

2026-12-02T07:42:28.920Z(16:42:28 KST)의 읽기 전용 복합 확인이 통과했다. API PID699282·프록시 PID699311은 active/running이고 NRestarts=0이다. API의 실제 cwd/Node/main.js와 두 정적 응답은 B를 사용한다. 기존 설정6개·영속 참조·80 영구 설정 로드·90 임시 설정 부재가 일치한다. API health204·프록시 내부404는 각각 다른 목적의 검사다. 프록시 cwd가 사용자 home인 것은 오류가 아니며 보호된 Caddy 실행 파일·실제 B 설정을 함께 대조한다.

| 확인 | 방법 | 해석 |
|---|---|---|
| 선택 버전 | readlink /opt/notify-me-release/selected | 현재 releases/isolated-b-20261201. 링크 하나만으로 실제 실행 버전을 확정하지 않는다. |
| 서비스 | 아래 systemctl show | active·PID·경로·drop-in과 /proc의 실제 cwd/exe를 함께 대조한다. |
| 현재 복합 정합 | 설치된 verify | manifest·내용·PID/실제 경로·포트·웹/API 응답·설정·영속 참조 일치가 필요하다. |
| 전환 이력 | 설치된 status 및 보호 완료 결과 | status는 저장된 작업 결과와 현재 selected를 읽는다. 현재 정상성을 보장하지 않으므로 verify를 함께 사용한다. |
| 자원 | df -B1 /, free -b | 가용량과 새 작업 최대 동시 증가량+1GiB를 비교한다. |
| 오류/재시작 | NRestarts와 [로그 안내](log-queries.md) | 카운터·로그 우선순위는 HTTP 오류율의 대체값이 아니다. |

## 읽기 전용 명령

```sh
readlink /opt/notify-me-release/selected
systemctl --user show notify-me.service notify-me-proxy.service --property=ActiveState,SubState,MainPID,NRestarts,WorkingDirectory,ExecStart,DropInPaths
df -B1 /
free -b
sudo /opt/notify-me-release/tools/node24-21-caddy2-6-2-arm64/node /opt/notify-me-release/control/control-readable-20261201/release-control.mjs status --job initial-b-20261201
sudo /opt/notify-me-release/tools/node24-21-caddy2-6-2-arm64/node /opt/notify-me-release/control/control-readable-20261201/release-control.mjs verify --job initial-b-20261201 --release isolated-b-20261201
```

관리자 명령은 설치된 고정 Node/제어 사본을 사용한다. 이 세션에서 새 sudo 인증을 우회하거나 사용자에게 비밀번호를 전달받지 않았다. 실제 root 작업 결과는 이전 승인된 결과 파일과 대조했고 현재 복합 정합은 기존 일반 UID 읽기 전용 확인기로 재검증했다. 명령의 거부·자료 부족은 성공으로 집계하지 않는다. 과거 작업의 begin/resume을 상태 조회 대신 실행하지 않는다.

## 공간·복구본

가용 공간은 1,891,823,616바이트(약1.76GiB), 사용94%다. 이전 2.23GiB와 다른 시점의 관측값이며 감소 원인을 특정하지 않았다. 새 작업의 추가 증가분을 빼고 1GiB를 남길 수 없으면 시작하지 않는다. 기존 데이터·백업·다른 세션 파일을 삭제하지 않는다. 사용 B·복구 A·이전 제어·설정 증거는 보존돼 있다. root staging 중복 사본은 자동 정리하지 않았다.

## Assumptions & Open Questions

이 한 시점의 성공은 지속 가용성이나 실제 로그인 성공의 보장이 아니다. 사용자 자료/화면 확인·부팅 시험·운영 실패 유도·부하 p95는 미수행이다. 진단 불일치는 [판정과 대응](alarms.md)을 따른다.
