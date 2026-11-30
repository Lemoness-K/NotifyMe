---
layout: review
title: "DS-030 관리자 설치·전환·복구 준비"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/environment-provisioning/installation-and-recovery.md"
permalink: "/reviews/261127-release-build-isolation/environment-provisioning/20261130-083047997041/03-installation-and-recovery/"
---

# DS-030 관리자 설치·전환·복구 준비

## Sources

- [인프라 명세](../../construction/infrastructure-design/infrastructure-specification.md), [배포 구성](../deployment-pipeline/cd-config.md), [복구 절차](../deployment-pipeline/rollback-runbook.md), [확인 범위](environment-provisioning-questions.md).
- DS-030·D-104·D-105·D-106과 NFR1.1·NFR2.1·NFR2.2·NFR3.1·NFR3.2·NFR4.1~NFR4.4를 적용한다. 이 문서는 실행 허가나 실제 운영 적용 결과가 아니다.

## 현재 중단 조건

현재 세션에는 비대화형 관리자 인증이 없다. 따라서 아래 `/opt`·`/var/lib`·운영 drop-in 설치와 실제 전환 명령은 실행하지 않았다. 비밀번호를 파일·채팅으로 받지 않는다. 관리자 인증을 해결한 뒤에도 초기 A와 후보 B의 입력·완성본·정상 기동·DS-027·자료 적합성 증거 및 구체 적용 승인이 필요하다.

현재 웹과 메모리에 적재된 API가 같은 빌드라고 가정하지 않는다. 검증용 고정 커밋 5a6824b는 사용자가 수용한 현재 웹을 대체할 후보로 선택한 것이 아니다. 다른 세션의 미커밋 파일도 후보에 자동 포함하지 않는다. A/B가 확정될 때까지 다음 값은 비워 두며, 빈 값을 임의로 채워 실제 적용하지 않는다.

| 고정할 항목 | 지금 상태 | 승인 자료 |
|---|---|---|
| 제어 버전·도구 버전 | 환경 준비 코드 검토 뒤 결정 | 제어 파일별 SHA-256, Node/Caddy SHA-256, 아키텍처 |
| 초기 복구본 A | 미확정 | 원본 입력·별도 의존물·현재 DS-027 보존·합성 최신 자료로 정상 기동 |
| 후보 B | 미확정 | 명시 파일과 해시·독립 전체 검증·ARM64 기동·영속 참조 호환성 |
| 작업 ID·세대·승인 ID | 실제 적용 승인 때 확정 | from/to·선택·설정 해시·해당 사용자 승인 연결 |
| 관리자 설치 증거 | 미수행 | 서비스 UID 쓰기 거부, 관리자→사용자 관리자 연결, 실제 설치 파일·설정 해시 |

## 설치 전 준비와 안전한 입력 인수

빌드는 일반 사용자로만 수행한다. 앱 코드·의존성 설치 hook·Prisma migration을 관리자 권한으로 실행하지 않는다. 기존 DB·삭제 기록·계정·키·권위 저장소·백업은 번들과 시험에 복사하지 않는다. Node/Caddy는 이미 확인한 바이너리 사본의 해시를 고정한다.

관리자는 승인한 제어 파일 목록과 바이너리를 새 고정 버전 디렉터리에 복사하고, **복사된 관리자 소유 사본의 해시를 승인 문서의 고정 값과 다시 비교한 뒤에만 실행한다.** 저장소 도구에 `sudo`를 붙이는 방식은 거부된다. 승인된 해시 목록도 관리자 소유로 고정하며, 사용자 소유 목록을 나중에 다시 읽어 검사를 통과시키지 않는다. 기존 경로/버전 충돌이나 예상 해시 불일치 시 덮어쓰지 않고 중단한다.

관리자 소유 경로 준비 명령의 형태는 다음과 같다. `CONTROL_ID`, `TOOL_ID`, `JOB_ID`는 승인 문서에 들어갈 엄격한 식별자이며 지금은 실행하지 않는다.

```sh
sudo /usr/bin/install -d -o root -g root -m 0755 /opt/notify-me-release
sudo /usr/bin/install -d -o root -g root -m 0755 /opt/notify-me-release/releases
sudo /usr/bin/install -d -o root -g root -m 0700 /opt/notify-me-release/staging
sudo /usr/bin/install -d -o root -g root -m 0700 /var/lib/notify-me-release
sudo /usr/bin/install -d -o root -g root -m 0700 /var/lib/notify-me-release/jobs /var/lib/notify-me-release/locks /var/lib/notify-me-release/config-snapshots
```

제어 파일은 `control/CONTROL_ID/release-control.mjs`와 필요한 `lib/{files,import,systemd,transition}.mjs`만 0644로 설치한다. 시험용 `rehearsal.mjs`는 운영 제어에 설치하거나 가져오지 않는다. Node/Caddy는 `tools/TOOL_ID/{node,caddy}`에 0755로 설치한다. 모든 부모 디렉터리와 파일은 root 소유이며 group/other 쓰기를 허용하지 않는다. 원본 사용자 소유 실행 파일을 root 실행 경로로 사용하지 않는다.

Caddy 기동은 정상/점검 화면 모두 `--adapter caddyfile`을 명시한 검토된 템플릿을 사용한다. 현재 운영 명령에 이 옵션을 추가하는 변경은 아직 하지 않았다. systemd의 Job 빈 값은 작업 없음으로 정규화하되, 속성 누락이나 실제 진행 중 job은 정상으로 처리하지 않는다.

프로파일은 `/var/lib/notify-me-release/profile.json`에 0600으로 설치한다. 실제 사용자/UID/home, 보호된 Node/Caddy 경로·해시, 기존 DB/삭제 기록 절대 참조, 기존 EnvironmentFile 두 개와 필요한 기존 영속 참조만 기록한다. 내용은 검토 페이지나 로그에 공개하지 않는다. 기존 설정 파일은 안전한 관리자 소유 사본과 해시로 보존하며, 내용/소유권/모드를 바꾸지 않는다.

`stage`는 root 소유 승인 계획의 `importSource`만 받는다. 경로는 기존 작업공간의 `.local/ds030/JOB/bundle`로 제한하며 CLI로 임의 경로를 받지 않는다. 승인 manifest 해시와 모든 파일 해시를 대조한다. 각 경로 구성요소를 열린 디렉터리 아래 `O_NOFOLLOW`로 읽고, 일반 파일·단일 링크·크기를 검사한다. 새 private staging에만 복사하고, 실패하면 자기 미완성 사본을 제거한다. 상대 내부 의존 링크는 새 사본 안에서 재구성하고 최종 번들을 다시 검증한다. 관리자 소유 목적지 부모는 설치된 도구가 검사한다.

## 최초 이관의 별도 승인 범위

초기 A를 게시하고 기동 가능성을 증명한 뒤에도 다음 변경은 실제 서비스 전환 승인에 명시해야 한다.

- 현재 운영 PID·기동 시각·cwd·실행 파일·Caddy 설정·웹 asset·영속 참조의 다시 확인.
- `selected`의 초기 A 지정과 두 기존 unit의 `80-ds030-release.conf` 설치. 기존 unit 본문·20-operations.conf·EnvironmentFile·원본 Caddyfile 보존.
- 기존 사용자 관리자의 `daemon-reload`와 앱/프록시 재시작. 현재 공유 경로에서 고정 경로로 옮기는 첫 재시작 자체가 실제 변경이다.
- 최초 이관 실패 시 기존 설정 복원 경계와, 검증된 A 경로로 복구할 조건. 오래된 웹·DB·키·계정으로 되돌리는 작업은 포함하지 않는다.

설치 후 서비스 UID로 릴리스·selected·제어 도구·기록 쓰기가 거부되는지 확인하고, root에서 고정 UID의 사용자 관리자에 연결되는지 검증한다. 미확인 상태에서는 전환 명령을 시작하지 않는다. 권한을 0777로 풀거나 커널 정책·전역 sudo 설정을 완화하는 우회는 하지 않는다.

## 확정된 A/B 이후의 명령 순서

아래 경로의 `TOOL_ID`·`CONTROL_ID`·`JOB_ID`·`A_ID`·`B_ID`는 모두 승인 문서와 보호 계획의 값으로 고정한다. 운영 명령을 실행하기 전에 실제 값이 채워진 명령표를 다시 검토한다.

```sh
sudo /opt/notify-me-release/tools/TOOL_ID/node /opt/notify-me-release/control/CONTROL_ID/release-control.mjs stage --job JOB_ID
sudo /opt/notify-me-release/tools/TOOL_ID/node /opt/notify-me-release/control/CONTROL_ID/release-control.mjs publish --job JOB_ID
sudo /opt/notify-me-release/tools/TOOL_ID/node /opt/notify-me-release/control/CONTROL_ID/release-control.mjs plan --job JOB_ID
sudo /opt/notify-me-release/tools/TOOL_ID/node /opt/notify-me-release/control/CONTROL_ID/release-control.mjs begin --job JOB_ID --from A_ID --to B_ID
sudo /opt/notify-me-release/tools/TOOL_ID/node /opt/notify-me-release/control/CONTROL_ID/release-control.mjs status --job JOB_ID
sudo /opt/notify-me-release/tools/TOOL_ID/node /opt/notify-me-release/control/CONTROL_ID/release-control.mjs verify --job JOB_ID --release B_ID
```

`plan` 출력은 실행 성공을 뜻하지 않는다.

시작은 독립된 관리자 systemd 작업에 넘긴다. 첫 재시작부터 후보 90초·복구 180초·최종 확인/정리 30초 이내 계약을 유지한다. 일반 상태 확인은 남은 시간을 늘리지 않는다. 연결이 끊긴 뒤에는 먼저 `status`와 독립 작업 상태를 확인한다. 같은 작업이 실행 중일 때 다른 `begin`/`resume`을 겹쳐 실행하지 않는다.

## 자동 복구와 수동 대응

후보가 실패하면 후보의 잔여 job/프로세스를 종료하고 A의 구체 경로를 설정한다. A 앱 정상 확인 뒤 A 프록시를 기동한다. DB·삭제 기록·백업·키는 되돌리지 않는다. 자동 재개는 같은 boot/T0/작업/세대에서 1회까지이며 미확정 B를 처음부터 재시도하지 않는다.

`manual-required`는 성공이 아니다. 자동 작업을 멈추고 종료를 확인한 뒤 실제 프로세스·선택·설정·잔여 job을 대조한다. 별도 수동 복구 승인을 root 소유 `manual-approval.json`에 저장하고 `scope=manual-recovery`·새 승인 ID·복구 대상 A를 고정해 `recover --job JOB_ID --to A_ID`를 실행한다. 같은 대상 잠금을 취득하고 같은 수동 승인 ID로 재실행하지 않는다. 자동 복구의 300초를 초기화한 성공으로 기록하지 않는다.

선택과 정상성이 확인됐고 자기 작업의 잔여 임시 설정만 제거할 때 `cleanup --job JOB_ID`를 사용한다. 다른 작업의 설정 차이나 해시 불일치를 덮어쓰거나 삭제하지 않는다. 확정된 selected와 정상 프로세스를 정리만을 위해 재시작하지 않는다.

## 적용 후 확인과 복구 근거

프로세스의 실제 cwd/실행 파일/argv와 대기 소켓, API health, HTML과 참조 JS/CSS 해시, Caddy 실제 설정과 내부 경로404, 기존 영속 참조를 함께 확인한다. 환경값·업무 내용은 출력하지 않는다. 사용자에 의한 평상시 로그인·DS-027 화면 확인은 합성 시험과 구분해 기록한다.

복구 근거에는 보호된 A 전체 manifest·실행 의존물·고정 실행 파일·초기 정상 증거, 최신 자료의 합성 호환 확인, 기존 설정 내용/권한 보존, 대상 잠금·기록과 구체 복구 결과가 필요하다. 현재는 실제 관리자 설치와 운영 복구 성공이 미확인이다.

## Assumptions & Open Questions

실제 호스트 재부팅은 사용 중인 호스트를 멈추므로 미수행이다. 시험 서비스만 재시작한 것으로 실제 boot 때 `/run` 소멸·사용자 관리자 자동 시작·root 소유 설정 읽기·실제 자료 연결을 모두 검증했다고 주장하지 않는다. 초기 A/B·관리자 접근·적용 승인이 갖춰지기 전에는 운영을 현상 유지한다.
