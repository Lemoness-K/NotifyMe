---
layout: review
title: "DS-030 로컬 배포 구성과 구현 결과"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-pipeline/cd-config.md"
permalink: "/reviews/261127-release-build-isolation/deployment-pipeline/20261130-054733760071/01-cd-config/"
---

# DS-030 로컬 배포 구성과 구현 결과

## Sources

- [확인한 구현 범위](deployment-pipeline-questions.md), [CI 구성](../../construction/ci-pipeline/ci-config.md), [통과 기준](../../construction/ci-pipeline/quality-gates.md), [인프라 명세](../../construction/infrastructure-design/infrastructure-specification.md), [전환 설계](../../construction/infrastructure-design/cicd-pipeline.md).
- [기존 커밋의 실제 CI 결과](../../verification/ci-run-50c77bc.md). DS-030(개발/사용 릴리스 분리), D-070·D-071(격리·테스트 우선), D-077(systemd), D-104(DS-027 화면 수용), D-105·D-106(분리·자동 복구/5분)을 유지한다.
- 사용자 메시지 55ec39f0가 도구/테스트 작성 범위를 확인했다. 실제 관리자 설치·서비스 전환 승인을 대신하지 않는다.

## 구현 파일

| 파일 | 책임 |
|---|---|
| deploy/ds030/release-control.mjs | 봉인·계획·게시·독립 전환/재개·확인·상태·정리·별도 수동 복구 |
| deploy/ds030/lib/files.mjs | 명시 입력 복사, 경로/링크/비밀 파일 거부, 해시 manifest·원자 JSON·새 ID 게시 |
| deploy/ds030/lib/transition.mjs | 단조 마감·후보/복구 시도·중단 재개·정상 판정 후 확정·실패 결과 |
| deploy/ds030/lib/systemd.mjs | 설치/계정/권한·도구/설정 해시, 정확한 두 사용자 unit 제어, PID/경로/포트/정적 응답/영속 참조 확인 |
| scripts/ds030-verify-isolated.mjs | 실제 사용 대상 식별·독립 복사·자원 제한 확인 후 별도 npm ci/verify:u1·전후 불변 증거 |
| deploy/ds030/templates/*.conf.in | selected 지속 설정과 임시 감독 설정 |
| deploy/ds030/profile.example.json·job.example.json | 보호 설정 구조. 빈 승인과 0 해시라 그대로 실행 불가 |
| tests/ds030/*.test.mjs | 합성 파일·가짜 적용부·테스트 프로세스/파일 잠금의 위험 경로 검사 |
| .github/workflows/u1-app-ci.yml | 기존 앱 검사에 Node 도구 테스트 연결 |
| deploy/ds030/README.md | 입력·명령·보존·설치 전제·미수행 안내 |

[구현·테스트 전체 검토 사본](implementation-review.md)에 실제 파일별 SHA-256과 원문을 싣는다. 다른 세션의 코드·환경·DB·감사/단계 일지는 포함하지 않는다.

## 구성 계약

원격 자동 접속 없이 로컬의 명시적 승인 계획만 실행한다. 새 registry·계정·외부 비밀·제품 feature flag는 없다.

| 대상 | 실제 조건 |
|---|---|
| 빌드 | 명시 job/source/공간 추정/revision/파일 해시로 .local/ds030/<job>/source 생성. 기존 출력 덮어쓰기·사용 dist/의존물/영속 대상 겹침·운영 환경 거부 |
| 자원 | 동시 flock, 실제 CPU 1개·메모리 2GiB·nice 10 적용 확인, 가용 메모리와 추정 증가분+1GiB 디스크 검사 |
| 봉인 | id/revision/architecture/inputDigest 필수. 필수 파일·asset·독립 의존물·전체 파일 해시 목록. 봉인이 실제 기동 증거는 아님 |
| 관리자 제어 | 지정 root 소유 설치/profile/계획·실제 계정/UID·고정 도구 해시·승인·세대·기존 설정 해시 요구. 저장소 사본에 sudo를 붙여도 거부 |
| 게시 | root 소유이며 쓰기 불가인 staging만 읽어 새 ID로 게시. 기존 ID 교체·외부 링크/hardlink/자료·비밀 포함·root 앱 코드 실행 거부 |
| 전환 | 두 기존 unit만 허용. 임시 설정 적용과 maintenance PID/포트/503 확인 뒤 B 앱 시작. 상태 코드 하나로 성공 판정하지 않음 |
| 확정/중단 | 정상 증거 저장 뒤 selected 원자 교체. 동일 boot/T0에서 1회 재개, 미확정 B 반복 금지. 확정 B도 현재 정상 재확인 |
| 수동 대응 | 자동 관리자 작업 종료·별도 root 소유 manual-approval·동일 대상 flock·새 수동 ID. 자동 시간 목표를 초기화하지 않음 |

프로파일·초기 selected·지속 drop-in·고정 도구 설치와 안전한 staging 인수는 다음 환경 준비에서 구체화한다. 예시 값을 운영에 그대로 쓰지 않는다.

## 보안 영향 점검

| 위험 | 구현한 제한 | 남은 증거 |
|---|---|---|
| 관리자 권한 | 고정 경로/소유·계정·도구 해시·명령/unit allowlist, SQL/자료 복원 명령 없음 | 실제 설치 권한·root→사용자 관리자 연결 |
| 변조/경로 이탈 | 명시 해시/목록·완성 검사, 내부 링크만 허용, 덮어쓰기 거부 | 실제 ARM64/native 기동 |
| 자료 오염 | clean 환경·독립 복사·실제 사용 참조·전후 fingerprint | 실제 독립 전체 build·승인 입력 확정 |
| 늦은 후보 기동 | 프로세스 그룹 종료와 별도 systemd job 취소/stop/종료 확인 | 실제 취소·종료 지연 |
| 무한 재시도 | 후보/복구 각 1회·재개 1회·유지된 마감, 불명확한 reset/start는 수동 | 실제 실패/부팅 리허설 |
| 정보 노출 | 환경/비밀/업무 응답 미출력, 고정 결과·오류 분류 | 설치 후 실제 로그 정제 |

구현과 테스트를 직접 대조한 점검이며 운영 적용부의 실제 검증을 대신하지 않는다. 관리자/개발 사용자 자체가 악의적인 경우까지 모두 해결했다고 주장하지 않는다.

## 수행 검증

- 테스트를 먼저 작성해 미구현 모듈의 초기 실패를 확인하고, 구현·오류 보완 뒤 최종 25개를 통과시켰다.
- 실제 worker 종료 뒤 journal 재개, 물리 flock의 동시 요청 거부·작업 종료 후 잠금 해제, 프로세스 그룹 timeout도 시험했다.
- 새 MJS 7개 구문 검사, YAML 파싱·신규 도구 테스트/기존 verify:u1 연결, whitespace 검사가 통과했다.
- 기존 50c77bc CI는 244개·E2E 5개·lines 86.89%다. 이번 미커밋 도구의 원격 실행 결과는 아직 없다.
- 현재 사용 서비스·실제 관리자 권한·ARM64·부팅·300초 실측은 미수행이다. 일반 제품 코드는 변경하지 않았다.

## Assumptions & Open Questions

다음 단계는 안전한 staging 인수/설치, 비운영 unit·포트·루트의 실제 적용부 구성/리허설, 명시 입력·초기 A·고정 ARM64·부팅/시간을 검증해야 한다. 실제 운영 설치/전환은 별도 승인 전이며 적용 준비 완료가 아니다.
