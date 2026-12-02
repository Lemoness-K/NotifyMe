---
layout: review
title: "DS-030 로그 조회와 보존 안내"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/observability-setup/log-queries.md"
permalink: "/reviews/261127-release-build-isolation/observability-setup/20261202-074608591203/05-log-queries/"
---

# DS-030 로그 조회와 보존 안내

## Sources

- [성능 설계](../../construction/nfr-design/performance-design.md), [보안 설계](../../construction/nfr-design/security-design.md), [복구 설계](../../construction/nfr-design/reliability-design.md), [운영 관측 명세](../../construction/infrastructure-design/monitoring-design.md), [인프라 명세](../../construction/infrastructure-design/infrastructure-specification.md).
- [사용자가 확인한 범위](observability-setup-questions.md), [실제 전환 기록](../deployment-execution/deployment-log.md), [최종 인계](roadmap-handoff.md). DS-030(사용 릴리스와 개발 build 분리), D-104(DS-027 화면 수용)·D-105(작업 선택)·D-106(자동 복구와 시간 목표), NFR6.1~NFR6.3(상태·정합·인계)를 적용한다.

## 저장 위치와 보호

기존 앱/프록시는 사용자 journald, 전환 조정은 관리자 systemd journald와 /var/lib/notify-me-release/jobs/initial-b-20261201/journal.json을 사용한다. 보호 journal은 root0600/상위0700이며 읽기 권한을 넓히지 않는다. 공개 상태 확인에는 설치된 CLI의 최소 출력과 root 소유 완료 결과를 사용한다. 환경 파일·DB·업무 API 원문을 진단 사본으로 만들지 않는다.

## 제한된 읽기 전용 조회

```sh
systemctl --user show notify-me.service notify-me-proxy.service --property=ActiveState,SubState,MainPID,NRestarts,StandardOutput,StandardError
journalctl --user -u notify-me.service -u notify-me-proxy.service --since '2026-12-01 10:00:31 UTC' --output=json --output-fields=__REALTIME_TIMESTAMP,PRIORITY,_SYSTEMD_USER_UNIT --no-pager --quiet
journalctl --disk-usage
sudo /opt/notify-me-release/tools/node24-21-caddy2-6-2-arm64/node /opt/notify-me-release/control/control-readable-20261201/release-control.mjs status --job initial-b-20261201
sudo journalctl -u notify-me-release-initial-b-20261201.service --since '2026-12-01 10:00:20 UTC' --output=json --output-fields=__REALTIME_TIMESTAMP,PRIORITY,_SYSTEMD_UNIT --no-pager --quiet
```

시각은 UTC로 지정한다. 이후 조회는 대상 작업의 시작/종료로 범위를 좁힌다. 위 명령은 MESSAGE를 제외한 속성만 조회하며 로그 본문을 공개하지 않는다. 원인 세부 내용이 필요하면 운영자가 로컬에서 필요한 최소 본문만 확인하고 비밀·개인정보를 제거한 분류만 인계한다.

## 실행한 범위

사용자 unit의 StandardOutput=journal·StandardError=inherit를 확인했다. 전환 직후부터 이번 조회까지 사용자 로그의 속성만 읽어1,577건·PRIORITY6 1,577건을 집계했다. MESSAGE·업무 요청/응답·개인자료는 읽지 않았다. 이 수치는 전체 요청수나 HTTP 오류율이 아니며 오류가 전혀 없었다는 증명이 아니다. 시스템/root journal의 전체 내용이나 보존 상태를 조회한 것으로 확대하지 않는다.

현재 사용자에게 보이는 archived/active journal 사용량은30.5MiB다. journald 보존 기간·용량 한도·vacuum·로그 회전을 이번에 바꾸지 않았다. root 보호 journal과 사용/복구 릴리스·원래 설정 증거의 자동 삭제는 없다. 보관량 증가와 공간은 [이상 징후](anomaly-config.md) 기준으로 확인한다.

## Assumptions & Open Questions

위 관리자 조회는 운영자가 권한을 갖고 실행하는 안내다. 이 세션에서 root 인증이나 새 root 로그 조회를 실행하지 않았다. 로컬 관리자 로그 본문이 언제나 공개 가능하다고 가정하지 않는다.
