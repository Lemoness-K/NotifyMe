---
layout: review
title: "DS-030 임시 설정 읽기 권한 보완과 승인된 전환 실행"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-execution/runtime-readability-and-activation.md"
permalink: "/reviews/261127-release-build-isolation/deployment-execution/20261201-101944185988/10-runtime-readability-and-activation/"
---

# DS-030 임시 설정 읽기 권한 보완과 승인된 전환 실행

> 이 문서는 준비·승인 당시의 이력이다. 이후 2026-12-01 실제 B 전환이 성공했다. 현재 상태·적용 버전·복구 명령은 [실제 전환 기록](deployment-log.md), 독립 재확인은 [서비스 상태](health-check-report.md)를 우선한다.

## Sources

- [조건부 실제 전환 승인](service-transition-plan.md), [준비 실패와 이어가기](partial-preparation-recovery.md), [기본 시험](smoke-test-results.md), [서비스 상태](health-check-report.md), [적용 기록](deployment-log.md).
- 사용자 3b040084의 실제 전환 승인과 f670f6b6의 보호 사본 게시 결과를 구분한다. DS-030·D-104·D-105·D-106의 앱/자료/주소 보존과 기존 시간 기준을 유지한다. 이번 보완은 전환 도구의 읽기 권한 수정이며 앱 버전·계정·데이터·제품 정책 변경이 아니다.

## 확인한 준비 결과

root 소유 앱 준비 결과 파일과 A/B manifest SHA가 고정 값과 일치했다. `/opt/notify-me-release/releases/legacy-a-20261201`과 `isolated-b-20261201`은 root:root 0755다. 실제 보호 사본을 일반 UID로 기동한 A→B→A 시험에서 정적 응답/내부404·합성 자료 생성·B의 A 자료 조회/최신 자료 추가·A의 최신 B 자료 조회가 통과했다. `protected-runtime-check.json`의 protectedReleases=true, rehearsal=false, status=passed이며 운영 fingerprint는 불변이다.

앱 사본 게시 후 가용 공간은 약 1.1 GiB다. 이후 작업은 작은 제어 코드/설정/기록만 추가하고 앱 사본이나 Node/Caddy를 다시 복사하지 않는다. 실행 전 최소 1 GiB와 소량 작업 여유를 다시 확인한다. 사용 중인 실제 경로 참조 8개도 모두 절대 경로임을 확인했으며 파일 내용이나 실제 업무 자료를 시험에 사용하지 않았다.

## 전환 전에 발견한 제어 도구 문제와 수정

기존 전환 도구는 root가 임시 unit 설정을 0600으로, 새 부모를 0700으로 만들었다. 실제 감독자는 UID1001의 사용자 관리자이므로 root 소유 파일/디렉터리에 이 권한을 적용하면 읽지 못한다. 기존 일반 UID 리허설은 작성자와 독자가 같은 UID여서 이 차이를 충분히 검증하지 못했다. 실제 서비스 재시작 전에 소스 점검과 회귀 시험으로 확인했다.

새 제어 버전은 비밀이 없는 unit 설정만 root 0644·자기가 새로 만드는 디렉터리만 root 0755로 명시한다. coordinator의 umask0077에서도 필요한 읽기 권한을 유지하며, 기존 사용자 전용 부모의 0700 등 권한은 바꾸지 않는다. journal·프로파일 등 비공개 기록은 계속 0600/0700이다. 경로 구성요소를 열린 디렉터리 FD 아래 O_NOFOLLOW로 열고 상대 경로로 파일을 써 부모/파일 symlink를 통한 쓰기 이동도 거부한다. 다른 데이터나 서비스 사용자 쓰기 권한을 넓히지 않는다.

구현 전 새 시험 3개가 실패한 것을 확인한 뒤 수정했다. 이후 연결/해시/복구/기한/잠금 등을 포함한 전체 도구 시험 **51개 모두 통과**했다. 엄격한 umask, 기존 부모 보존, 부모 symlink 거부, 이전 증거와 바이트가 같은 파일 symlink도 거부하는 사례를 포함한다. 일반 UID의 별도 미기동 unit에서 사용자 관리자가 설정의 실제 ExecStart/WorkingDirectory를 읽는 시험도 통과했다. 이 마지막 시험은 root 소유자를 모사한 것이 아니며 실제 root 소유 읽기 검사는 다음 설치 도구에서 수행한다.

## 고정 버전과 변경 경계

| 항목 | 값 |
|---|---|
| 현재 설치된 제어 | control-73e7d2c. 기존 파일을 덮어쓰지 않음 |
| 설치할 보완 제어 | control-readable-20261201 |
| 변경된 systemd.mjs SHA-256 | 4a6b6a51bd57847e969c38b29165e3914bd46268864c1c0c4f521bf958e7aa9c |
| 나머지 제어 파일 | release-control.mjs·files.mjs·import.mjs·transition.mjs는 기존 바이트/해시 유지 |
| Node/Caddy·앱 A/B | 기존 고정 도구/manifest 그대로 유지 |
| 현재 프로파일 해시 | 6ab764fc15fb8539768851bb5c323af8ca4e89b75835ef49724dc0ebb4b5a096 |
| 보완 후 프로파일 해시 | 0913789141d9eb74275d72c444a47444a1343b31498baff6eb2115e542661c90 |
| 프로파일 변경 | controlId만 보완 제어로 변경. 데이터/영속 참조·도구·UID·환경 파일 동일 |
| 작업 계획 변경 | profileHash를 새 값으로 연결. B의 기준선/초기 이관 인정은 보호 사본 및 root 읽기 증거 확인 후에만 true |
| 실행 도구 | intent의 .aidlc-engine/activate-initial-release.mjs |
| 실행 도구 SHA-256 | b0c30dffc968ae82c8c7f878f11026f576d96fe1a97e21bcd221010edd79731b |

이 문서 작성 시 보완 버전의 실제 root 설치·배선·전환은 아직 미수행이다. 실행 도구의 구문 검사 및 일반 UID 거부는 통과했다. 제어 코드 5개는 승인된 해시의 source bytes를 먼저 검증한 뒤 새 root 소유 버전에 쓰며, 저장소 코드나 앱을 root로 실행하지 않는다. 고정 root 사본의 해시를 확인한 실행 도구만 사용한다. 기존 제어/프로파일/작업 내용은 복구 근거로 보존한다.

## 실행 순서와 실패 경계

1. root 설치 도구의 고정 경로/권한·고정 flock·CPU100%·MemoryMax2G·nice10·메모리/공간, 기존 프로파일/계획 SHA와 PID/설정/준비 결과를 검사한다. active/launch/selected/80이 있거나 보호 앱 검사 증거가 바뀌면 거부한다.
2. 새 제어 버전을 설치하고 해시/소유권을 확인한다. 기존 제어 버전을 수정하지 않는다.
3. 엄격한 umask0077에서 root 소유의 별도 `ds030-control-readable-20261201.service` 설정을 만든다. RefuseManualStart=yes를 두고 시작하지 않는다. 사용자 관리자에서 root가 만든 실제 override의 ExecStart/WorkingDirectory·inactive/MainPID0·읽기 권한을 확인한다. 자기 파일만 해시/소유권/기록과 대조해 제거하고 daemon-reload한다. 원래 두 서비스는 재시작하지 않는다.
4. 읽기 검사가 통과한 뒤 보완 프로파일/계획을 연결한다. 기존 설정은 유지하고 고정 80 파일 두 개와 selected=A를 새로 설치한다. 새 프로파일/설정 해시 및 관리자/기준선 사전 검사를 수행한다. 새 입력은 기존 승인과 동일한 A/B·자료·주소를 사용한다.
5. 설정 검사 실패 시 B 기준선 인정을 false로 되돌린다. 실제 작업이 시작되지 않았고 원래 PID/설정이 그대로인 경우에만 자기 새 80/selected를 해시/소유권과 대조해 제거하고 다시 reload한다. 외부 변경이 있으면 임의 복구하지 않고 상태를 보존한다. 구체 제어 보완은 남길 수 있지만 실제 전환을 시작하지 않는다.
6. 사전 검사가 성공하면 root 소유 `initial-transition-ready.json`을 쓰고 설치 도구가 종료돼 대상 flock을 해제한다. **그 다음에만** 새 제어 CLI의 begin을 실행해 독립 관리자 작업으로 B 전환을 시작한다. 잠금을 쥔 설치 도구 안에서 coordinator를 시작하지 않는다.
7. begin 뒤 같은 설치 도구의 --observe는 읽기 전용 상태 조회와 결과 사본 작성만 한다. controller가 종료된 뒤 최신 journal·pending/selected·실제 verify를 대조하고 `deployment-outcome.json`에 최소 결과를 공개한다. 최대420초의 조회 대기는 자동 전환의 원래300초 마감을 늘리거나 재시도하지 않는다. B 적용/A 복구/수동 대응/정리 필요를 구분한다.

검사가 통과하면 이번 실행에는 실제 웹/API 재시작이 포함된다. 후보 실패 시 A 자동 복구를 시도하며 수동 recover는 기존 별도 승인 경계를 지킨다. 데이터 복원·migration·키/계정 재생성·호스트 재부팅·새 공개 포트는 포함하지 않는다.

## 결과 확인과 인계

설치/사전 검사 실패면 begin을 실행하지 않는다. 실제 결과가 applied 또는 rolled-back이고 controller 종료·pending=false·정상 verify·정리 완료가 확인돼야 완료로 집계한다. 시간은 실제 journal의 T0/finished로 계산하며 미확인·시간 초과·수동 필요를 성공으로 바꾸지 않는다. 현재 기존 서비스는 여전히 원래 경로에서 정상 응답한다.
