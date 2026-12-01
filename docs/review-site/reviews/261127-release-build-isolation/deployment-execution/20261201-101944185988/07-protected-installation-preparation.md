---
layout: review
title: "DS-030 서비스 변경 없는 관리자 설치 준비"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-execution/protected-installation-preparation.md"
permalink: "/reviews/261127-release-build-isolation/deployment-execution/20261201-101944185988/07-protected-installation-preparation/"
---

# DS-030 서비스 변경 없는 관리자 설치 준비

> 이 문서는 준비·승인 당시의 이력이다. 이후 2026-12-01 실제 B 전환이 성공했다. 현재 상태·적용 버전·복구 명령은 [실제 전환 기록](deployment-log.md), 독립 재확인은 [서비스 상태](health-check-report.md)를 우선한다.

## Sources

- [현재 버전·전환·복구 계획](deployment-log.md), [기본 시험과 제한](smoke-test-results.md), [현재 서비스 상태](health-check-report.md), [환경 준비의 설치 경계](../environment-provisioning/installation-and-recovery.md).
- DS-030·D-104·D-105·D-106, FR3.1~FR3.3·FR4.1·FR5.1·FR6.2를 적용한다. 이 문서는 실제 서비스 전환 승인이 아니다.

## 승인할 수 있는 범위와 아직 하지 않는 작업

사용자 af2e4369가 **서비스 변경 없는 보호 설치만 승인**했고, fdbfcff0에서 본인 터미널의 성공 결과를 전달했다. 설치 결과 시각은 2026-12-01T03:43:46.852Z이며 root 소유 결과 파일·실제 코드/도구 해시·원본 설정 보존을 읽기 전용으로 재확인했다. **이 보호 설치는 완료했으므로 아래 명령을 다시 실행하지 않는다.** 서비스 전환은 승인하지 않았고 아직 미수행이다. 현재 작업 세션의 비대화형 관리자 인증도 여전히 불가하다.

설치 스크립트는 새 `/opt/notify-me-release`와 `/var/lib/notify-me-release`에 승인된 제어 파일 5개·고정 Node/Caddy·비공개 프로파일·빈 승인 계획을 설치한다. 기존 설정 6개의 내용을 root 전용 사본에 보존하고 원래 소유자/모드는 별도 목록으로 보존한다. 복사된 해시·신뢰 경로·계정/UID·서비스 UID 쓰기 거부·관리자에서 고정 UID 사용자 서비스 관리자 연결을 검사한다.

**selected 생성, 앱 릴리스 게시, 기존 서비스 설정 변경, daemon-reload, 서비스 시작/중지/재시작, DB 조회/복사/migration, 호스트 재부팅, 포트 개방은 실행하지 않는다.** 준비 계획의 `approval.id`는 비어 있고 `baselineVerified`/`initialBaselineAcknowledged`는 false여서 전환에 사용할 수 없다. 보호 설치 검증을 마친 뒤 실제 서비스 전환 범위를 별도로 확인한다.

## 고정 입력과 검토 결과

| 항목 | 고정 값 |
|---|---|
| 제어 버전 | `control-73e7d2c`, 승인 커밋 73e7d2c의 제어 파일 5개 |
| 도구 버전 | `node24-21-caddy2-6-2-arm64`, [바이너리 해시](deployment-log.md#입력과-완성본-고정) |
| 계정 | junshome, UID 1001. getent 결과와 일치해야 함 |
| 설치 스크립트 | intent의 `.aidlc-engine/install-protected-preparation.sh` |
| 스크립트 SHA-256 | `5ad59a1eca4d5f94ff1e92f6e8ebc357cae3967295f02ebf2c58d9537d1e0d22` |
| 프로파일 SHA-256 | `6ab764fc15fb8539768851bb5c323af8ca4e89b75835ef49724dc0ebb4b5a096` |
| 비공개 입력 | intent의 `.aidlc-engine/installation-inputs/`. 환경값 전체·업무 자료·제공자 자격 증명은 포함하지 않음 |
| 실제 보호 설치 검증 | 통과. root 소유권/모드, 코드·도구 7개 해시, 서비스 UID 쓰기 거부, 사용자 관리자 연결 확인 |

스크립트는 기존 목적지가 있거나 복사 해시가 다르면 중단하며, 기존 목적지를 덮어쓰거나 부분 설치를 자동 삭제하지 않는다. 복사한 Node를 실행하기 전에 코드/도구 해시를 모두 대조한다. root 실행은 환경을 비워 NODE_OPTIONS/NODE_PATH와 앱/제공자 환경을 물려받지 않는다. 업무 앱 코드와 의존물 설치 hook은 실행하지 않는다.

작성한 스크립트를 읽어 위 변경 경계와 복사 대상·해시·명령을 대조했다. 당시 로컬 shell 구문 검사와 일반 권한 거부 시험은 자동 승인 검사가 감사 기록 쓰기로 분류해 차단했고, 우회하거나 검사 설정을 바꾸지 않았다. 이후 사용자 터미널의 보호 사본에서 고정 해시와 shell 구문 검사가 통과한 뒤 설치 본문이 성공했다. 일반 UID로 설치 스크립트 실행을 거부하는 별도 시험은 여전히 미수행이다. 아래 실행 이력은 구문 검사 실패 시 설치 본문을 실행하지 않도록 구성됐다.

## 승인 후 본인 터미널에서 실행할 절차

아래 명령은 실행 이력의 재현용으로 보존한다. 이미 설치했으므로 다시 실행하지 않는다. 실제 보호 사본에서 해시 검사와 `sh -n`이 통과한 뒤 설치 본문이 실행돼 구문 검사 미수행 상태는 해소됐다. 일반 UID로 스크립트 실행을 거부하는 시험은 별도로 미수행이며, 실제 서비스 UID의 보호 경로 쓰기 거부는 확인됐다.

승인 후 저장공간을 다시 확인했다. 현재 일반 사용자 가용 공간은 3,789,471,744 bytes(약 3.53 GiB)다. 이번 보호 설치의 Node/Caddy 원본 크기는 합계 159,299,808 bytes(약 152 MiB)이며 제어/설정 사본은 작다. 이번 설치를 위한 공간은 충분하다. 이후 서비스 전환에서 A/B의 보호 staging과 게시 사본을 모두 함께 보관하면 가용 공간은 대략 1 GiB대로 줄 수 있다. 파일시스템 메타데이터·다른 작업의 증가를 고려해 인수/게시 직전에 실제 여유를 재확인하며, 현재 확인으로 후속 전체 공간을 보장하지 않는다. 이미 준비한 사용자 A/B 사본은 현재 사용량에 포함돼 있다.

아래는 **승인 후 실행이 완료된 명령**이다. 설치 전 확인에서는 목적지가 없었고, 현재는 보호 스크립트와 두 설치 디렉터리가 존재한다. 기존 설치를 덮어쓰거나 같은 명령을 반복하지 않는다.

1. 고정 스크립트를 root 소유 새 사본으로 복사한다. 이 명령은 스크립트 본문을 실행하지 않는다.

```sh
test ! -e /opt/notify-me-ds030-prepare-73e7d2c.sh && test ! -L /opt/notify-me-ds030-prepare-73e7d2c.sh && sudo /usr/bin/install -o root -g root -m 0500 -- /home/junshome/sandbox/toyproj_notify_me/aidlc/spaces/default/intents/261127-release-build-isolation/.aidlc-engine/install-protected-preparation.sh /opt/notify-me-ds030-prepare-73e7d2c.sh
```

2. 보호 사본의 고정 해시 및 shell 구문을 확인한 뒤, 두 검사가 모두 통과할 때만 보호 설치 본문을 실행한다.

```sh
sudo /bin/sh -c 'printf "%s  %s\n" "5ad59a1eca4d5f94ff1e92f6e8ebc357cae3967295f02ebf2c58d9537d1e0d22" "/opt/notify-me-ds030-prepare-73e7d2c.sh" | /usr/bin/sha256sum -c - && /bin/sh -n /opt/notify-me-ds030-prepare-73e7d2c.sh && /bin/sh /opt/notify-me-ds030-prepare-73e7d2c.sh'
```

3. 성공 시 `/opt/notify-me-release/preparation-result.json`이 root 소유 읽기 전용 증거로 생성된다. 제어/도구 ID·프로파일 해시·권한/사용자 관리자 연결·미전환 여부만 포함하며 비밀값은 포함하지 않는다. 다음 작업은 이 결과 파일의 실제 소유권과 내용을 다시 읽고, 현재 API/프록시 PID와 웹 해시·영속 참조·원본 설정 보존을 대조한다.

## 중단·복구와 후속 작업

설치 중 실패하면 성공 결과 파일은 생성하지 않는다. 기존 서비스는 이 절차의 변경 대상이 아니므로 원래 앱/프록시를 재시작하지 않는다. 새 보호 경로의 부분 사본·보존 목록·실패 위치를 조사하고 같은 절차를 무작정 재실행하지 않는다. 기존 데이터/설정 복원이나 root 디렉터리 일괄 삭제를 자동 조치로 하지 않는다.

보호 설치 검증 후에도 실제 A/B의 root 인수/게시 전체 해시·서비스 배선·초기 기준선 인정·구체 전환 승인·실제 결과·부팅/부하 시간 증거가 남는다. 실제 전환 명령과 자동/수동 복구 경계는 [적용 준비 기록](deployment-log.md)에 있다. 설치 준비 승인을 전체 단계 완료나 서비스 전환 승인으로 기록하지 않는다.
