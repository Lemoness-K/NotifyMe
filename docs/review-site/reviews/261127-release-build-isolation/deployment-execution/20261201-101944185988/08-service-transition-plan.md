---
layout: review
title: "DS-030 조건부 실제 서비스 전환 승인안"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-execution/service-transition-plan.md"
permalink: "/reviews/261127-release-build-isolation/deployment-execution/20261201-101944185988/08-service-transition-plan/"
---

# DS-030 조건부 실제 서비스 전환 승인안

> 이 문서는 준비·승인 당시의 이력이다. 이후 2026-12-01 실제 B 전환이 성공했다. 현재 상태·적용 버전·복구 명령은 [실제 전환 기록](deployment-log.md), 독립 재확인은 [서비스 상태](health-check-report.md)를 우선한다.

## Sources

- [적용 준비·고정 버전·복구 명령](deployment-log.md), [기본 시험](smoke-test-results.md), [현재 서비스 상태](health-check-report.md), [완료된 도구 설치](protected-installation-preparation.md), [복구 안내](../deployment-pipeline/rollback-runbook.md).
- DS-030·D-104·D-105·D-106, FR3.1~FR3.3·FR4.1~FR4.3·FR5.1~FR5.2·FR6.2를 유지한다. 사용자 **3b040084가 조건부 실제 전환을 승인**했다. 실제 사본 게시·전환은 아직 미실행이며 첫 구간 결과 확인 전 둘째 구간을 시작하지 않는다.

## 이번 승인에 포함할 작업

보호 앱 A/B의 인수·게시와 합성 기동을 먼저 검증하고, 통과한 경우에만 기존 웹/API 두 서비스의 사용 경로를 고정 릴리스로 옮긴다. 앱/프록시의 재시작과 실패 시 A 자동 복구를 포함한다. root 도구 설치만 승인한 af2e4369와 그 설치 결과 fdbfcff0를 실제 전환 승인으로 재사용하지 않는다.

승인 뒤에도 사용자 터미널의 관리자 인증이 필요하다. 첫 구간은 앱 사본 인수/검증만 수행하고 결과를 이 세션에서 재확인한다. 이후 승인 범위와 입력이 그대로이고 모든 조건이 통과한 경우에만 다음 재시작 명령을 전달한다. 같은 실제 전환을 다시 승인해 달라고 묻지 않는다. 사용자가 중단을 요청하거나 입력/보존 조건이 바뀌면 진행하지 않는다. 전환 시각은 이 확인 이후 관리자가 실제 begin 명령을 실행하는 때다.

**현재 메모리 API와 현재 디스크 API의 같은 버전 여부는 미확정이다.** 프로세스는 11월 27일 16:25:48 KST부터 실행 중이고 디스크 API는 같은 날 17:40:20 KST에 생성됐다. 재시작에는 현재 관측 디스크에서 고정하고 합성 기동을 검증한 사본을 사용한다. 기존 메모리 API를 정확히 재현하거나 되살린다고 보장하지 않는다. 웹은 DS-027 수용 HTML/JS/CSS와 같은 해시를 유지한다.

기존 DB·삭제 기록·계정·주소·키·권위 저장소·백업·원래 설정은 유지한다. DB/schema migration, 자료 복원, 새 공개 포트, 외부 서비스, 호스트 재부팅은 포함하지 않는다. 자동 검증은 합성 자료만 사용하며 실제 사용자의 기존 자료/화면 확인은 전환 뒤 사용자 확인으로 구분한다.

## 고정 대상과 사전 상태

| 항목 | 값 |
|---|---|
| 제어·도구 | control-73e7d2c / node24-21-caddy2-6-2-arm64 |
| 초기 복구본 A | legacy-a-20261201, 작업 initial-a-20261201 |
| 후보 B·전환 작업 | isolated-b-20261201 / initial-b-20261201 |
| A manifest | 3848054dfd8cbd9c853457434ddd401d56e89ff8fed5a7e00688921cbe13bb16 |
| B manifest | fb92d5c4c7e52e9a25c11045888dd4e41d22e2536471604831ef2600eada64b5 |
| 프로파일 해시 | 6ab764fc15fb8539768851bb5c323af8ca4e89b75835ef49724dc0ebb4b5a096 |
| 실제 전환 승인 식별자 | ds030-initial-20261201. 이번 실제 전환에 대한 별도 사용자 답변이 기록된 후에만 활성화 |
| 기존 대상 | notify-me.service(PID 585087), notify-me-proxy.service(PID 520981) |
| 현 상태 | root 도구/설정 보존 확인, selected 없음, 새 80 설정 없음. 실제 앱 게시/전환 없음 |

도구 설치 후 일반 사용자 가용 공간은 3,628,544,000 bytes(약 3.38 GiB)다. 새 staging/게시 사본 네 개를 각 600 MiB로 추산하고 추가 1 GiB 여유를 남기는 방식으로 시작 전 최소 3,424 MiB를 재확인한다. 이후 각 복사 직전에도 남은 사본 수와 같은 여유를 대조한다. 공간이 부족하면 중단하며 다른 세션이나 실제 자료를 삭제하지 않는다. 현재 공간 수치를 추후 작업의 보장으로 쓰지 않는다.

## 첫 구간: 보호 앱 사본 인수·검증만

실제 실행에는 intent의 `.aidlc-engine/prepare-approved-apps.mjs`를 보호 경로 `/opt/notify-me-release/prepare-approved-apps-20261201.mjs`에 root 0500으로 복사해 사용한다. SHA-256은 `e1319b496ac8226606e00f650d7e9dc4454bfb24b8eda6bf86195bbe220b30d0`다. 같은 고정 제어 도구/프로파일과 아래 승인 활성화 원리를 사용하며 실제 승인 메시지 3b040084도 계획에 연결한다. 구문 검사와 일반 UID 거부는 통과했다. 실제 root 실행은 아직 하지 않았다.

이 준비 도구는 같은 대상의 고정 flock 잠금·CPUQuota100%·MemoryMax2G·nice10과 설치 경로를 확인한다. 첫 4개 복사 전에 남은 공간을 각각 대조하고, 원래 설정/PID/API204/프록시404가 유지돼야 한다. root CLI stage/publish 뒤 전체 manifest와 root 파일 소유권을 다시 검증한다. 성공하면 root 소유 `apps-preparation-result.json`을 공개 가능한 최소 정보로 기록한다. selected/80 설정/서비스 재시작/운영 자료는 변경하지 않는다. 부분 실행 뒤에는 초기 계획 해시가 달라져 무작정 재실행할 수 없으며, 실패 위치와 사본을 보존해 조사한다.

이 구간에서는 selected/운영 설정/실행 중 프로세스를 변경하지 않는다. root 도구만 설치된 현재 상태와 구분해 root 소유 앱의 전체 해시·권한·실제 기동을 검증한다.

1. 승인 답변을 기록하고 root 소유의 빈 작업 계획 두 개가 설치 때 고정한 해시와 같은지 대조한다. active/launch 기록 또는 다른 승인/기준선이 있으면 거부한다. 사본 인수를 위해서만 승인 ID를 기록하되 baselineVerified/initialBaselineAcknowledged는 false로 유지한다. 따라서 첫 구간만으로 전환 기동 조건은 갖춰지지 않는다.
2. 일반 권한 빌드/의존물 설치 hook 없이 고정 root CLI로 A stage/publish, B stage/publish를 순서대로 수행한다. root 준비 명령은 깨끗한 환경·별도 scope·CPUQuota100%·MemoryMax2G·nice10을 사용한다. 모든 복사 직전 공간 검사를 통과해야 한다.
3. CLI의 인수·게시 전체 파일/manifest·root 소유권 검사를 확인한다. 충돌·해시 불일치·부분 사본은 덮어쓰지 않는다.
4. 일반 UID 1001로 보호 앱 기동 검사를 수행한다. 별도 scope/잠금·loopback 44443/44444·이미 완료한 합성 fixture·독립 headless 브라우저만 사용한다. root A→B→A에서 정적 해시/내부404와 최신 합성 자료 유지를 확인한다. root가 앱 코드나 설치 hook을 실행하지 않는다.
5. 결과와 root 경로/소유권/전체 해시 및 현재 서비스 불변을 이 세션에서 재확인한다. 이 확인 전에는 둘째 구간의 설정/재시작을 시작하지 않는다.

승인 활성화에 사용할 고정 본문은 아래와 같다. 설치된 root 도구의 Node로 이 **명시 본문**을 실행하며 저장소 스크립트를 sudo로 실행하지 않는다. 아래 본문의 구문 검사와 일반 UID 거부 시험만 통과했고 root 실행은 하지 않았다. 두 작업 파일을 모두 확인한 뒤 승인 필드만 바꾼다.

```js
import * as fs from "node:fs";
import { atomicJson, digest, json } from "/opt/notify-me-release/control/control-73e7d2c/lib/files.mjs";
if (process.getuid() !== 0) throw Error("administrator required");
const state = "/var/lib/notify-me-release";
if (fs.existsSync(state + "/active.json")) throw Error("existing transition state");
const expected = [
  ["initial-a-20261201", "62457d7f870576b7e4d394aaa940346dee2c371684294b99b35ed18bacdbd432"],
  ["initial-b-20261201", "41ee8621fc5d0c4ca5780c14ce8226f43ac5db33234517e1abc95217f4440160"],
];
const pending = expected.map(([job, hash]) => {
  const dir = state + "/jobs/" + job, file = dir + "/plan.json";
  if (fs.existsSync(dir + "/launch.json") || digest(fs.readFileSync(file)) !== hash) throw Error("job changed or already authorized");
  const plan = json(file);
  if (plan.approval.id || plan.baselineVerified || plan.initialBaselineAcknowledged) throw Error("unexpected authorization");
  return [file, { ...plan, approval: { id: "ds030-initial-20261201", scope: "service-transition" } }];
});
for (const [file, plan] of pending) atomicJson(file, plan);
console.log(JSON.stringify({ approvalId: "ds030-initial-20261201", baselineVerified: false, servicesChanged: false }));
```

인수/게시에는 이미 설치된 CLI의 다음 정확한 인자를 순서대로 사용한다. 이 목록은 아직 실행 결과가 아니다.

```text
stage --job initial-a-20261201
publish --job initial-a-20261201
stage --job initial-b-20261201
publish --job initial-b-20261201
```

보호 앱 검사 도구는 intent의 .aidlc-engine/check-protected-runtime.mjs다. 해시는 2bcc695c0b0e013173bc075ba1686630f8e861fe5936d4fc8ad6fb1a28526fc6다. --rehearse 모드의 사용자 사본 검사는 통과했지만 실제 root 앱 검사는 아직 실행하지 않았다. 실제 검사 때는 --rehearse 없이 실행하고 protected-runtime-check.json의 protectedReleases=true·rehearsal=false·성공 결과와 실제 경로를 대조한다. 실제 모드는 설치된 root Caddy를 일반 UID로 실행한다. 시험 과정은 보호 앱 파일을 이동/수정하거나 운영 서비스 단위를 재시작하지 않는다.

## 둘째 구간: 조건 통과 후 실제 배선과 재시작

첫 구간의 root A/B 성공, 현재 서비스/설정 불변, 관리자 연결·권한·공간, 이번 실제 승인과 동일 입력을 모두 확인한 경우만 진행한다. 검증된 A를 초기 selected로 정하고 계획의 baselineVerified/initialBaselineAcknowledged를 해당 근거와 연결한다. 뒤의 플래그는 현재 메모리 API와 디스크의 불일치 가능성도 포함한 초기 이관 인정이며 같은 버전이라는 주장으로 쓰지 않는다.

| 변경 파일/대상 | 정확한 변경과 검사 |
|---|---|
| /opt/notify-me-release/selected | 새 상대 링크 releases/legacy-a-20261201. 기존 선택이 있으면 덮어쓰지 않음 |
| notify-me.service.d/80-ds030-release.conf | 별도 준비한 notify-me.service.80.conf를 root 0644로 설치. SHA-256 1cf88c22574fb3948ef66cd4c83249b988842bc4cf593ebd5ece6a11058de6e3 |
| notify-me-proxy.service.d/80-ds030-release.conf | 별도 준비한 notify-me-proxy.service.80.conf를 root 0644로 설치. SHA-256 b383cc47606f8156eec8dd8db72f403f3196c5675f6653c9bc544a09e4ccd2de |
| 기존 단위/20 설정/EnvironmentFile/Caddyfile | 덮어쓰지 않음. root 보존 목록의 기존 해시/UID/GID/모드를 대조 |
| 사용자 서비스 관리자 | 고정 UID 1001로 daemon-reload. 이 동작 자체는 서비스 재시작이 아님 |
| 실제 전환 | 고정 CLI begin --job initial-b-20261201 --from legacy-a-20261201 --to isolated-b-20261201 |
| 상태·복합 확인 | status --job initial-b-20261201, verify --job initial-b-20261201 --release isolated-b-20261201 |

실제 설정 본문은 다음과 같다. 설치 입력에는 이미 표시한 주석도 있으며 해시는 주석을 포함한 준비 파일 전체 기준이다.

```ini
[Service]
WorkingDirectory=/opt/notify-me-release/selected
ExecStart=
ExecStart=/opt/notify-me-release/selected/runtime/bin/node /opt/notify-me-release/selected/dist/server/main.js
```

```ini
[Service]
ExecStart=
ExecStart=/opt/notify-me-release/tools/node24-21-caddy2-6-2-arm64/caddy run --config /opt/notify-me-release/selected/ops/Caddyfile --adapter caddyfile
```

단위와 설정을 설치한 뒤 root CLI plan 및 독립 작업의 사전 검사가 원래 PID/실행 파일/영속 참조/현재 웹 해시와 초기 기준선을 확인해야 한다. 앱과 프록시의 실제 재시작은 begin의 독립 관리자 작업에서 수행한다. 첫 재시작부터 후보 90초·복구 180초·최종 확인/정리 30초 이내의 원래 총 300초 목표를 유지한다. 준비/파일 복사 시간은 이 재시작 시간과 구분한다.

## 중단과 복구

- 첫 구간이 실패하면 기존 사용 서비스는 그대로 유지한다. 부분 사본·기록을 보존하고 같은 이름으로 강제 덮어쓰기/무작정 재실행하지 않는다.
- 실제 재시작 전 새 배선 설치/검사가 실패하면 자동 작업이 시작되지 않았고 원래 PID/cwd가 그대로인지 먼저 확인한다. 자기 새 80 파일/selected의 해시·대상·소유권이 맞는 경우에만 새 배선을 되돌리고 daemon-reload한다. 기존 설정이나 자료를 복원·재시작하지 않는다. 외부 변경이나 재시작 흔적이 있으면 임의 삭제/복원 대신 상태를 조사한다.
- begin 이후 후보 실패는 같은 작업의 검증된 A 자동 복구로 처리한다. 원래 메모리 API를 되살리거나 DB/계정/키/백업을 과거로 되돌리지 않는다.
- 독립 관리자 작업이 실행 중이면 다른 begin/resume/recover를 겹쳐 실행하지 않는다. applied·rolled-back·manual-required·cleanupRequired와 실제 선택/경로/응답을 구분한다. 실패를 성공으로 기록하거나 자동 마감을 초기화하지 않는다.
- 자동 복구 실패/시간 초과의 수동 recover는 별도 manual-recovery 승인을 받아 A를 대상으로 실행한다. 이번 승인으로 무한 재시도나 모든 수동 대응을 포괄 승인하지 않는다. 정확한 조회/복구 명령은 [기존 고정 명령표](deployment-log.md#고정-버전의-전환조회복구-명령)와 [복구 경계](deployment-log.md#복구-경계와-결과-판정)를 따른다.

## 검증과 남는 한계

root 도구 설치·권한/사용자 관리자 연결·사용자 사본 전체 manifest/합성 앱·기존 서비스 불변은 확인했다. root 앱 게시/기동·실제 배선/전환·운영 복구는 아직 미수행이다. 실제 호스트 재부팅, 부하 상태의 p95, 실제 사용자 데이터/화면 수용을 합성 시험으로 대신하지 않는다. 승인 후 관측 결과를 기록하고 미수행은 남긴다. 공유 dist에서 build/typecheck/verify:u1을 실행하지 않는다.

## 사용자 확인

보호 경로의 A/B 사본 검증이 통과하면, 기존 웹·API를 고정 릴리스 경로로 전환하고 두 서비스 재시작을 진행할까요?

- 실제 전환 승인
- 준비 상태 유지

[Answer]: 실제 전환 승인 (사용자 3b040084). A/B 보호 사본 검증 통과를 조건으로 승인했으며 첫 구간 결과를 재확인하기 전 서비스 재시작은 하지 않는다.
