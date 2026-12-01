---
layout: review
title: "DS-030 실제 서비스 전환 기록"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-execution/deployment-log.md"
permalink: "/reviews/261127-release-build-isolation/deployment-execution/20261201-101944185988/02-deployment-log/"
---

# DS-030 실제 서비스 전환 기록

## Sources

- [배포 구성](../deployment-pipeline/cd-config.md), [배포 전략](../deployment-pipeline/deployment-strategy.md), [환경 목록](../environment-provisioning/environment-inventory.md), [전환 승인안](service-transition-plan.md), [기본 시험](smoke-test-results.md), [서비스 검증](health-check-report.md).
- DS-030·D-104·D-105·D-106, FR1.1·FR2.1~FR2.3·FR3.1~FR3.3·FR4.1~FR4.3·FR5.1~FR5.2·FR6.1~FR6.2를 대조한다. infra 계획에서 Build and Test가 생략된 점을 유지하고 없는 결과를 만들지 않았다.

## 실행 결과

**실제 B 전환 성공(applied), 정상 확인 2,310ms, 정리 완료.** 사용자 3b040084가 조건부 실제 전환을 승인했고 23c95489가 관리자 터미널의 결과를 전달했다. root 소유 결과 파일과 실제 프로세스/응답을 재확인했다. 완료 확인 시각은 2026-12-01T10:00:31.477Z(19:00:31 KST)이며 별도 읽기 전용 검증은 10:05:01Z에 통과했다.

| 항목 | 실제 값 |
|---|---|
| 작업·승인 | initial-b-20261201 / ds030-initial-20261201 / 사용자3b040084 |
| 선택·사용 버전 | isolated-b-20261201 |
| 제어 버전 | control-readable-20261201 |
| API | PID699282, 실제 cwd /opt/notify-me-release/releases/isolated-b-20261201 |
| 프록시 | PID699311, 보호된 Node/Caddy·릴리스 Caddyfile 사용 |
| 영구 배선 | selected→releases/isolated-b-20261201, 두 기존 unit의80 설정 로드 |
| 감독 작업 | inactive, pending=false |
| 정리 | cleanupRequired=false, 실제90 임시 설정 제거·80 영구 설정만 로드 |
| 시간 | journal T0→정상 확인2,310ms, 총300초 목표 이내. 빌드·복사 준비 시간과 구분 |
| 자료/설정 | 기존 영속 참조·주소·설정6개 내용/소유권/모드 유지. DB migration·복원·계정/키 재생성 없음 |

사용 중인 API/웹은 개발 checkout의 dist를 참조하지 않는다. 서비스 UID가 쓰지 못하는 root 소유 보호 사본을 사용한다. 실제 API는 관측 디스크 산출물을 새로 기동한 버전이며 전환 전 메모리 API와 같다고 주장하지 않는다. 앱의 Git 커밋은 미확정이고 아래 manifest가 실제 적용 버전의 근거다.

## 입력과 완성본 고정

| 대상 | 식별/해시 |
|---|---|
| 관측 입력 | legacy-disk-20261201. 공유 소스를 재빌드하지 않은 dist/실행 의존물 고정 |
| 입력 digest | 3a09ebc551142d8805b91fe295ea1cf5e197897ccb848b4ffd04acb877e89433 |
| 복구 A manifest | 3848054dfd8cbd9c853457434ddd401d56e89ff8fed5a7e00688921cbe13bb16 |
| 사용 B manifest | fb92d5c4c7e52e9a25c11045888dd4e41d22e2536471604831ef2600eada64b5 |
| 각 릴리스 | 19,821개 파일, 독립 Node/의존물·동일 DS-027 웹 |
| Node24.21.0 ARM64 | 0f8949d1028f6d61506b2d5bc57e7e6fe893d7b1997509b7847294fc9c616584 |
| Caddy2.6.2 ARM64 | 1955f14ab56204f3d8663942d06b8a20e85f906e0a4732c2f0bcf346003f8c4d |
| 현재 systemd.mjs | 4a6b6a51bd57847e969c38b29165e3914bd46268864c1c0c4f521bf958e7aa9c |
| 현재 프로파일 | 0913789141d9eb74275d72c444a47444a1343b31498baff6eb2115e542661c90 |

기본 도구 커밋73e7d2c의 원격 검사는 통과했다. 이후 임시 설정 읽기 권한 수정은 별도 제어 버전으로 설치했고 로컬 도구51개 시험과 실제 root→user 읽기 확인을 통과했다. 수정 source 및 이번 실행 도구는 [구현 검토](implementation-review.md)에 해시와 검증 범위를 구분한다. 승인 전 미커밋 코드를 원격 검사가 통과한 커밋이라고 표시하지 않는다.

## 준비와 실패 이력

- 고정 검증 소스5a6824b의 독립 ARM64 제품244·lines86.89%, E2E 재확인5/5 통과. 제품 화면/기준/시간 제한을 낮추지 않았다.
- 첫 manifest 크기 제한 거부는 서버 실행 의존물로 입력을 좁혀 해결했다. 4MiB 제한은 유지했다.
- 합성 준비의 migration 실패/시간 초과·브라우저 경로·TLS 설정 문제와 성공한 보호 앱 A→B→A를 [시험 기록](smoke-test-results.md)에 구분했다.
- 실제 준비의 A-stage 이후 EPIPE는 [정확한 부분 상태 이어가기](partial-preparation-recovery.md)로 처리했다. A를 중복 복사하거나 승인 기록을 초기화하지 않았다.
- root 임시 설정0600/부모0700의 읽기 문제는 재시작 전에 재현·수정했다. [보완 버전과 실행 순서](runtime-readability-and-activation.md)를 따랐고 기존 제어 버전은 보존했다.
- 공유 dist에서 build/typecheck/verify:u1을 실행하지 않았다. DS-027 UI·다른 세션의 미커밋 소스·데이터를 변경하지 않았다.

## 고정 버전의 전환·조회·복구 명령

이번 begin은 이미 완료됐으므로 반복하지 않는다. 현재의 조회/복합 확인은 다음 설치된 제어를 사용한다.

```sh
sudo /opt/notify-me-release/tools/node24-21-caddy2-6-2-arm64/node /opt/notify-me-release/control/control-readable-20261201/release-control.mjs status --job initial-b-20261201
sudo /opt/notify-me-release/tools/node24-21-caddy2-6-2-arm64/node /opt/notify-me-release/control/control-readable-20261201/release-control.mjs verify --job initial-b-20261201 --release isolated-b-20261201
```

사용자 터미널의 결과 관찰은 읽기만 했고 자동 작업의300초 마감을 늘리거나 다른 begin을 실행하지 않았다.

## 복구 경계와 결과 판정

A는 /opt/notify-me-release/releases/legacy-a-20261201에 전체 의존물/Node/manifest와 함께 보존했다. A→B→A 합성 최신 자료 유지와 보호 소유권을 확인했다. 이번 실제 전환에서는 후보가 성공했으므로 운영 자동 복구를 실행하지 않았다.

운영 DB·삭제 기록·백업·키·계정을 과거로 되돌리지 않는다. 별도 수동 recover는 자동 controller 종료와 새 root 소유 manual-recovery 승인(id·release=A)을 확인한 뒤 같은 대상 잠금에서 수행한다. 이번 성공의 승인으로 향후 모든 수동 대응을 포괄 승인하지 않는다.

```sh
sudo /opt/notify-me-release/tools/node24-21-caddy2-6-2-arm64/node /opt/notify-me-release/control/control-readable-20261201/release-control.mjs recover --job initial-b-20261201 --to legacy-a-20261201
sudo /opt/notify-me-release/tools/node24-21-caddy2-6-2-arm64/node /opt/notify-me-release/control/control-readable-20261201/release-control.mjs verify --job initial-b-20261201 --release legacy-a-20261201
```

## Assumptions & Open Questions

호스트 재부팅, 실제 운영 실패 유도/자동 복구, 부하 상태의 p95, 사용자의 전환 후 실제 로그인/자료·DS-027 화면 수용 확인은 미수행이다. 영구 배선의 로드와 실제 경로 검증으로 부팅 시험을 대신하지 않는다. 관측 설정과 최종 인계는 다음 운영 관측 작업으로 연결한다.
