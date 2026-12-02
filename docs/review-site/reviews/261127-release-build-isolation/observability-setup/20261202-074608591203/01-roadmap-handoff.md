---
layout: review
title: "DS-030 로드맵 최종 전달 초안"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/observability-setup/roadmap-handoff.md"
permalink: "/reviews/261127-release-build-isolation/observability-setup/20261202-074608591203/01-roadmap-handoff/"
---

# DS-030 로드맵 최종 전달 초안

## Sources

- [전환 결과 인계](../deployment-execution/roadmap-handoff.md), [버전·복구 명령](../deployment-execution/deployment-log.md), [현재 상태](dashboards.md), [판정·대응](alarms.md), [지표 기준](slo-config.md), [로그](log-queries.md), [기록 연결](tracing-config.md), [이상 징후](anomaly-config.md), [확인된 작성 범위](observability-setup-questions.md).
- DS-030(개발·테스트와 사용 릴리스 분리), D-104(DS-027 보존)·D-105(작업 선택)·D-106(자동 복구/시간), NFR6.1~NFR6.3(상태·정합·인계)의 반환 자료다. 로드맵 원본은 다른 세션의 작업을 보존해 직접 덮어쓰지 않았다.

## 변경과 적용 버전

사용 API·웹은 개발 checkout의 dist에서 root 소유 고정 릴리스 B로 분리됐다. 기존 두 사용자 서비스·환경 파일·DB·계정·키·주소·권위 저장소·백업과 DS-027 화면 파일을 보존했다. 새 외부 서비스·공개 포트·자동 배포 확대는 없다.

| 구분 | 적용 근거 |
|---|---|
| 사용 B | isolated-b-20261201, manifest fb92d5c4c7e52e9a25c11045888dd4e41d22e2536471604831ef2600eada64b5 |
| 복구 A | legacy-a-20261201, manifest 3848054dfd8cbd9c853457434ddd401d56e89ff8fed5a7e00688921cbe13bb16 |
| 제어 | control-readable-20261201, systemd.mjs SHA4a6b6a51bd57847e969c38b29165e3914bd46268864c1c0c4f521bf958e7aa9c |
| 실제 전환 | 2026-12-01T10:00:31.477Z, applied, 2,310ms, pending=false, 정리 완료 |
| 승인된 도구/전환 문서 커밋 | e35b6385dfa9fdec83d1ffa6ad9d40ef8ec8abbd. 기본 도구73e7d2c에 권한/준비 연결 수정 및 정확한 실행 도구 사본 추가 |
| 현재 작업 | 운영 점검 문서 작성 완료 초안, 단계 결과 승인 전 미커밋. 공통 AGENT.md·운영 문서§7.3은 다른 변경을 섞지 않고 공유 작업 공간에 보존 |

실제 앱은 관측 디스크 입력을 보존한 manifest로 식별한다. e35b638이나 검증 소스5a6824b를 실제 앱의 Git 커밋이라고 표시하지 않는다.

## 검증 결과와 한계

- [e35b638 원격 검사](https://github.com/Lemoness-K/NotifyMe/actions/runs/46757228348): Node24.22.3/Linux x64에서 도구51/51·제품244/244·브라우저5/5, 전체 line86.89%로 성공. 운영 ARM64 바이너리를 원격 x64 검사로 대신 입증하지 않는다.
- 이전 분리 ARM64 환경의 typecheck/build·제품244·line86.89%·E2E5/5, 보호 A→B→A 합성 최신 자료 유지 및 실제 root→사용자 관리자 설정 읽기 검사를 구분해 보존했다.
- 2026-12-02T07:42:28.920Z 현재 복합 확인 통과: 실제 B 경로/Node·웹 해시·API204/내부404·설정6개·영속 참조·80 로드/90 부재. 두 PID와 NRestarts=0도 확인했다.
- 공유 dist의 build/verify:u1·운영 DB 내용 시험·migration/복원·계정/키 재생성·호스트 재부팅·실제 운영 실패 유도·운영 부하 시험은 하지 않았다.
- 이번 단계는 기존 로컬 조회/기록/판정 안내를 작성했다. 새 자동 감시·외부 통보·로그 보존 변경을 설치한 것이 아니다.

## 복구와 공간

A는 전체 의존물·Node·manifest와 함께 보호 경로에 있다. 최신 합성 자료를 유지하는 복구 기동 검사는 통과했으나 이번 실제 후보는 성공했으므로 실제 운영 실패 복구 성공을 주장하지 않는다. 수동 recover는 자동 감독자 종료·상태 대조·새 root 소유 manual-recovery 승인과 같은 대상 잠금이 필요하다. DB·키·백업을 과거로 덮어쓰지 않는다.

자기 사용자 준비 bundle2개만 manifest 보관 후 정리했으며 보호 A/B·원래 설정·이전 제어·root staging은 남겼다. 현재 여유는 약1.76GiB다. 어떤 새 작업이든 최대 동시 증가량+1GiB 기준을 다시 적용하며 다른 세션 자료를 정리하지 않는다.

## 로드맵 세션의 잔여 작업

1. 원래 주소에서 실제 로그인·기존 목록·DS-027 화면을 사용자가 확인한다. 결과 승인이나 자동 해시 검증으로 이를 대신하지 않는다.
2. 이번 운영 점검 문서 결과를 검토/승인한 뒤 이 세션 소유 문서만 저장한다. 공통 문서 변경과 추적표 DS-030/D-105/D-106/Q-081의 과거 상태는 이 근거와 연결해 로드맵 세션에서 정합화한다.
3. 실제 재부팅·운영 실패 유도·부하 p95는 미수행으로 유지한다. 시행이 필요하면 별도 구체 범위/승인으로 진행한다.
4. 공간이 부족하면 새 작업을 거부한다. root staging 중복 사본 정리는 보존 근거·대상·별도 관리자 절차가 준비된 경우의 후속 선택이며 이번에 자동 실행하지 않았다.

## Assumptions & Open Questions

실제 경로 분리와 전환 결과는 승인 완료다. 운영 점검 문서 단계 결과와 전체 작업 종료는 아직 승인 전이다. 제품의 다른 열린 Q·DS를 닫거나 새 정책을 확정하지 않는다.
