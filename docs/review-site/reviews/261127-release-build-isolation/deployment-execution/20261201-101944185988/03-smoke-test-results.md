---
layout: review
title: "DS-030 전환 검증 결과"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-execution/smoke-test-results.md"
permalink: "/reviews/261127-release-build-isolation/deployment-execution/20261201-101944185988/03-smoke-test-results/"
---

# DS-030 전환 검증 결과

## Sources

- [배포 구성](../deployment-pipeline/cd-config.md), [배포 전략](../deployment-pipeline/deployment-strategy.md), [환경 목록](../environment-provisioning/environment-inventory.md), [실제 전환 기록](deployment-log.md), [서비스 상태](health-check-report.md).
- FR2.1~FR2.3·FR3.1~FR3.3·FR4.1~FR4.3·FR5.1~FR5.2·NFR1~NFR6 및 DS-030·D-104~D-106을 대조한다. 코드/실행 환경/미수행을 구분한다.

## 검증 행렬

| 대상·환경 | 결과 |
|---|---|
| 기본 도구73e7d2c 원격 Linux x64/Node24.22.3 | [실제 CI46433366459](https://github.com/Lemoness-K/NotifyMe/actions/runs/46433366459) 성공: 도구42·제품244·E2E5·lines86.89% |
| 고정 소스5a6824b 독립 ARM64 | 이전 단계 typecheck/build·35파일244건·lines86.89% 통과 |
| 동일 소스 ARM64 E2E | 최초4/5·첫 사례75초 초과 이력 유지. 진단20.5초 통과 후 계측 없이 전체5/5·71.558초 통과. 원인 미확정이며 판정/시간 제한 불변 |
| 관측 디스크 A/B 사용자 사본 | 전체 파일/manifest 검증과 합성 A→B→A 최신 자료 유지 통과 |
| root 보호 A/B 실제 앱 | protectedReleases=true·rehearsal=false·4개 확인 통과·운영 fingerprint 불변(probeTag bb9290de) |
| 준비용 HTTP 새 연결 | 새 소켓, 기대404 구분, redirect/500·reset·기한 거부 등5건 통과 |
| root/user 읽기 회귀 | 구현 전3건 실패 재현. umask077·새 파일0644/디렉터리0755·기존 부모 보존·부모/파일 symlink 거부 포함 |
| 최종 도구 전체 | node --test tests/ds030/*.test.mjs: **51/51 통과**, 1.974초. 제어 systemd.mjs SHA4a6b6a51… |
| 실제 root 작성 설정 읽기 | root 설치 도구의 미기동 단위에서 UID1001 관리자 읽기 확인, 해당 단위 MainPID0·inactive·자기 파일 정리 |
| 실제 전환 | initial-b-20261201: applied/B·2,310ms·controller inactive/pending=false·verified=true·cleanupRequired=false |
| 추가 읽기 전용 검증 | API/프록시 실제 경로·소켓·정적 해시·영속 참조·기존 설정6개·80 로드/90 제거 확인. 재시작 없이 통과 |

실제 적용 버전은 [고정 manifest와 제어 버전](deployment-log.md#입력과-완성본-고정)으로 식별한다. 제품 검증 소스5a6824b를 현재 사용 화면의 Git 커밋이라고 주장하지 않는다. control-readable-20261201의 로컬51건은 원격73e7d2c CI와 별도다.

## 합성 및 경계 보존

운영 DB·실사용 계정·제공자 자격 증명은 fixture에 넣지 않았다. 독립 사본/HOME/TMPDIR/캐시/고정 라이브러리·폰트와 별도 포트를 사용했다. 현재 사용자 데이터 내용은 자동 시험으로 조회하지 않았다.

현재 API/프록시는 root 보호 B에서 실행하며 DS-027 HTML/JS/CSS 해시를 유지한다. 기존 환경 파일/단위/20 설정/Caddyfile6개의 내용/소유권/모드를 보존했다. DB migration·복원·계정/키 재생성·새 외부 서비스/공개 포트·호스트 재부팅은 실행하지 않았다. 공유 dist를 쓰는 build/typecheck/verify:u1도 실행하지 않았다.

## 실패 이력과 재현 근거

manifest 크기 초과, 합성 migration 실패/ETIMEDOUT, 전역 브라우저 경로 및 시험 TLS 문제는 별도 시도로 남겼다. 완료된 합성 fixture를 해시/입력과 연결해 재사용했고 시간 제한을 늘리거나 실패를 성공으로 바꾸지 않았다.

실제 A stage 후 fetch/EPIPE는 [새 연결과 정확한 상태 이어가기](partial-preparation-recovery.md)로 해결했다. root0600/0700의 사용자 관리자 읽기 문제는 [권한 수정·실제 읽기 증명](runtime-readability-and-activation.md)으로 해결했다. root 보호 앱 기동과 실제 서비스 전환을 구분해 기록했다.

프로젝트 내부 evidence에는 diagnostic/full-recheck, legacy/protected-runtime-check, user-manager-reader-check, applied-release-check JSON과 합성 trace가 있다. root 공개 결과는 deployment-outcome.json/initial-transition-ready.json이며 비밀/업무 내용은 포함하지 않는다. 원본 trace·private 설정·stage diary는 게시하지 않는다.

## Assumptions & Open Questions

실제 운영 후보 실패/rollback·호스트 재부팅·부하 p95는 미수행이다. 성공한 전환의2.31초를 모든 조건의 시간 보장으로 확대하지 않는다. 사용자의 전환 후 실제 로그인·기존 자료·실기기 UI 확인도 자동 시험과 별도다.
