---
layout: review
title: "DS-030 배포 전략과 환경별 승격 기준"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-pipeline/deployment-strategy.md"
permalink: "/reviews/261127-release-build-isolation/deployment-pipeline/20261130-054733760071/02-deployment-strategy/"
---

# DS-030 배포 전략과 환경별 승격 기준

## Sources

- [확인한 구현 범위](deployment-pipeline-questions.md), [CI 구성](../../construction/ci-pipeline/ci-config.md), [통과 기준](../../construction/ci-pipeline/quality-gates.md), [인프라 명세](../../construction/infrastructure-design/infrastructure-specification.md), [전환 설계](../../construction/infrastructure-design/cicd-pipeline.md).
- [기존 커밋의 실제 CI 결과](../../verification/ci-run-50c77bc.md). DS-030(개발/사용 릴리스 분리), D-070·D-071(격리·테스트 우선), D-077(systemd), D-104(DS-027 화면 수용), D-105·D-106(분리·자동 복구/5분)을 유지한다.
- 사용자 메시지 55ec39f0가 도구/테스트 작성 범위를 확인했다. 실제 관리자 설치·서비스 전환 승인을 대신하지 않는다.

## 전략과 승격

기존 단일 호스트/systemd/Caddy의 명시적 재기동 전환이다. 미검증 B와 확정 selected를 분리한다. 무중단이나 분산 blue/green을 보장하지 않으며 일시 503·복구 중 연결 중단과 실제 영향 시간을 기록한다.

| 환경 | 입력/실행 | 통과·승인 조건 |
|---|---|---|
| 도구 단위 시험 | 합성 파일·가짜 적용부·테스트 전용 프로세스/잠금 | 현재 25개 통과. 이번 단계 검토 |
| 커밋 CI | GitHub 호스팅 x64·새 의존물·synthetic fixture | 기존 앱 검사/80%와 도구 테스트. 이번 변경은 승인/반영 후 실제 run 확인 |
| 로컬 격리 build | 승인 파일 manifest와 독립 source | 실제 자원 한계·별도 의존물/자료·사용 대상 전후 불변. 현재 미수행 |
| 실제 비운영 리허설 | 별도 unit/포트/루트·synthetic DB·Caddy/systemd | 다음 환경 준비에서 적용부를 구성하고 취소/실패/재개·권한·부팅·시간 검증 |
| 사용 릴리스 | 고정 ARM64 A/B·기존 주소/계정/자료 | A 정합/DS-027·B 입력/manifest·자료 호환·복구 근거와 구체 관리자 변경의 별도 승인 |

## 전환 순서

1. 고정 계획/profile/도구/manifest/설정 해시·직전 세대·A 준비를 검사한다. 미완성·변조·기존 작업·입증 부족은 시작 전에 거부한다.
2. 독립 작업이 대상 flock을 유지하고 boot/T0/시도·마감을 journal에 남긴다. 임시 설정의 실제 적용과 maintenance 503 확인 뒤 B 앱→B 프록시를 적용한다.
3. 로컬 health 204, 실제 PID/cwd/실행 파일/포트, Node/Caddy 정적 해시·영속 참조를 함께 확인한다. 프록시의 내부 health 차단도 확인한다.
4. 검증 증거를 먼저 저장한 뒤 selected=B를 확정한다. 임시 설정 정리는 정상 프로세스를 재시작하지 않는다. 정리 실패를 표시한다.
5. 실패 시 후보 잔여 작업을 먼저 종료하고 검증된 A로 복구한다. 불확실/초과·외부 변경은 성공으로 기록하지 않는다. DB 복원으로 버전을 맞추지 않는다.

## 시간·중단

| 구간 | 예산·재개 |
|---|---|
| 후보 | 90초, 명령 누적 30·확인 60. 세 재기동 명령 각 최대 8초 |
| 복구 | 실패 즉시 최대 180초, 명령 60·확인 120. 전체 T0+270초 안에 확인을 끝내 여유 확보 |
| 마무리 | 30초. T0+300초 초과/미확인을 통과로 쓰지 않음 |
| 작업 중단 | 같은 boot/T0·세대·시도를 유지해 최대 1회 재개. B 미확정이면 A 복구만 이어감 |
| 호스트 재부팅 | /run 설정 소멸·selected만 부팅. 후보 자동 재실행 없음. 실제 부팅 시험은 미수행 |

가짜 시계 시험에서 300000ms 확인과 300001ms 초과를 구분했다. 경계에서 확인돼도 정리 시간이 없으면 정리 필요로 표시한다. 실제 fsync·스케줄링·종료 지연은 아직 실측하지 않아 논리 예산을 실제 5분 달성으로 표현하지 않는다.

## 최초 이관과 보존

현재 사용 경로는 공유 checkout이며 웹과 API 메모리가 같은 빌드였다고 가정하지 않는다. A는 현재 화면 보존·실제 재기동·자료 호환이 검증된 묶음이어야 한다. 기존 HEAD나 API 메모리를 복구본으로 삼지 않는다.

initial 계획은 원본 PID·실행/cwd·바이너리/프록시 경로/해시와 initialBaselineAcknowledged를 요구한다. 초기 selected=A·지속 drop-in 설치도 실제 적용 승인에 포함한다. 혼합 원본의 동일성을 주장하지 않고 별도로 입증한 A와 원본 현황을 제시한다. 원본 구성 비상 복귀는 재기동 가능성·파일 불변을 재확인한 별도 대응이다.

다른 세션의 미커밋 작업은 자동 편입/수정하지 않는다. DB·계정·키·권위 볼륨·백업·주소·DS-027을 유지한다. 제품 feature flag나 자동 배포 확대는 없다.

## Assumptions & Open Questions

입력/초기 A, 비운영 실제 적용부·관리자 설치·ARM64/부팅/300초 증거는 다음 단계의 미완료 과제다. 현재 운영 적용 준비 완료가 아니다.
