---
layout: review
title: "DS-030 환경 목록과 설치 상태"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/environment-provisioning/environment-inventory.md"
permalink: "/reviews/261127-release-build-isolation/environment-provisioning/20261130-083047997041/01-environment-inventory/"
---

# DS-030 환경 목록과 설치 상태

## Sources

- [인프라 명세](../../construction/infrastructure-design/infrastructure-specification.md), [배포 구성](../deployment-pipeline/cd-config.md), [확인된 범위](environment-provisioning-questions.md), [설치·복구 준비](installation-and-recovery.md).
- DS-030, D-070·D-071·D-077·D-104·D-105·D-106과 NFR1.1~NFR6.3의 환경별 적용 증거다. 사용자 4f080853이 범위를 확인했다. 관리자 설치·실제 전환 승인은 포함하지 않는다.

## 환경과 소유 경계

| 환경 | 구성·버전 | 이번 변경·상태 |
|---|---|---|
| 사용 API | 기존 사용자 notify-me.service, PID 585087, 2026-11-27 16:25:48 KST 기동, Node v24.21.0·ARM64 | 기존 공유 dist와 기존 영속 참조 유지. 설치·재시작·자료 읽기 시험 없음 |
| 사용 프록시/웹 | 기존 notify-me-proxy.service, PID 520981, 2026-11-25 15:04:08 KST 기동, Caddy 2.6.2·ARM64 | 기존 설정·127.0.0.1:3444·웹 해시·외부 주소 유지 |
| 개발 소스 | 공유 작업공간과 다른 세션의 미커밋 변경 | 수정·커밋 범위를 DS-030 도구/시험/단계 기록으로 한정. 공유 build·typecheck·verify:u1 실행 없음 |
| 고정 검증 입력 | 별도 작업 복사본의 5a6824b6052de1dc510e23ac358c2649ef6d5c99, 명시 입력 117개 | 입력 SHA-256 목록과 전체 digest ad9ac6e46b654f3a7f323e532505fd8911a386431dd0c8abdc48d0509ee228a2. 현재 미커밋/DS-027을 릴리스 후보로 묵시 선택하지 않음 |
| ARM64 검증 작업 | 프로젝트 ds030-work/a1/source와 전용 도구/임시 경로 | 독립 node_modules·생성 Prisma·dist·합성 DB·HOME·npm cache·브라우저·TMPDIR. 최초 깊은 경로에서 설치한 뒤 입력 해시를 다시 대조하며 두 차례 이동했다. 공유 dist 실행 없음 |
| 비운영 리허설 | .local/ds030/rehearsals 아래 자기 작업, ds030-rehearsal-* 전용 사용자 unit, 127.0.0.1:43443·43444 | 운영 이름/경로/제공자 자격 증명 거부. fixture HTTP 앱과 실제 Caddy, 공통 전환 상태기계/기동·복구 순서를 시험. 제품 DB 호환성 증거와 구분 |
| 운영 고정 릴리스 | /opt/notify-me-release, /var/lib/notify-me-release | 읽기 전용 재확인에서 없음. 관리자 인증 필요. 설치·selected·운영 drop-in 미적용 |
| 원격 자동 검증 | GitHub 호스팅 실행기, 승인 커밋 5a6824b | 성공 run 46367146339. 로컬 운영 대상에 접속하거나 자동 배포하지 않음 |
| 신규 외부 환경 | AWS/VPC/보안 그룹/외부 비밀 관리·registry | 해당 없음. 유료 자원·공개 포트·네트워크 정책 변경 없음 |

## 자원과 입장 조건

호스트는 ARM64, CPU 4개, 메모리 약 7.7GiB, swap 없음이다. 시작 전 가용 메모리 약 6.4GiB·동일 마운트 가용 공간 약 6.0GiB를 확인했다. 고정 검증의 예상 최대 작업 증가분은 3GiB로 명시하고 추가 1GiB 여유가 없으면 거부한다. 실제 worker는 cgroup v2의 cpu.max·memory.max와 프로세스 nice를 읽어 CPU 최대 1개·메모리 최대 2GiB·nice 10 적용을 검사한다. 동시 빌드는 고정 flock으로 막는다.

실제 호스트에서 scope의 `Nice=10` 속성이 거부돼 `nice -n 10` 실행으로 바로잡고 회귀 테스트를 추가했다. 부모 scope는 CPU/메모리를 적용하고 worker가 실제 값을 검증한다. 서비스 전용 속성의 파싱 성공을 한계 적용 증거로 삼지 않는다.

설치 중 저장장치의 I/O 대기가 길게 관찰됐다. CPU/메모리 제한이 디스크 지연까지 보장한다고 주장하지 않는다. 무거운 시험을 추가로 겹쳐 시작하지 않고 관찰된 지연·시간 제한 결과를 검증 보고서에 남긴다. 권한·공간·자원 조건 실패 시 운영을 수정해 우회하지 않는다.

## 실제 호스트에서 보완한 경로와 시험 도구

승인한 인프라 명세의 `.local/ds030/<job>/source` 초안은 실제 앱의 숨김 경로 정적 파일 거부와 Unix 소켓 길이 제한에 맞지 않았다. **빌드/시험의 실제 출력은 숨김이 아닌 `ds030-work/<짧은-job>/source`로 보완했다.** 기존 운영 경로·관리자 릴리스 경로·staging 인수 경로는 바꾸지 않았다. `.gitignore`에 이 시험 출력만 추가했다. 다른 미커밋 파일과 제품 HTTP 코드를 변경하는 대신 실행 경로를 바로잡은 구현 보완이다.

브라우저는 호스트 전역에 라이브러리/글꼴을 설치하지 않는다. 기존 `.local/chromium-deps`는 읽기만 하여 필요한 라이브러리 13개와 글꼴 2개의 실제 파일·SHA-256을 고정하고 작업 전용 사본을 만들었다. 전용 fontconfig와 cache, 해당 자식 프로세스의 LD_LIBRARY_PATH만 사용한다. 원본 시험 자원을 수정하거나 실제 사용자 계정 설정을 재사용하지 않는다.

실패한 브라우저 시험의 잔여 자식 프로세스는 실제 cgroup과 작업 경로를 확인해 해당 시험 scope만 종료했다. 새 실행기는 무작위 이름의 ds030-verify-*.scope를 명시하고 성공/실패 뒤 그 scope를 정리한다. 운영 unit이나 다른 작업 범위의 정리는 거부한다.

## 설정과 비밀 참조

사용 중인 DS-027 웹의 전후 비교 기준은 다음과 같다. 마지막 재확인에서도 같은 값과 API/프록시 PID·기동 시각이 유지됐으며 제품 시험 잔여 프로세스는 0개였다. 이 정적 파일 근거를 메모리에 적재된 API의 Git 커밋으로 해석하지 않는다.

| 파일 | SHA-256 |
|---|---|
| index.html | d6f96d3e3420604a41abd76e459875b6a3f44165dee7c754d62ae8bd69e8fd40 |
| assets/index-CQYWdQRW.js | 1dde57ae22339d8e1644112224a21fe62d20f82c977421a4d0edbcc04a862e07 |
| assets/index-CfSltg2k.css | 4047eba896800da240f1c8a9922323a2615a8af074842086a3d526c9514ca9d4 |

사용 환경의 기존 EnvironmentFile 두 개, DB/삭제 기록/운영 저장소의 절대 참조·소유권·모드를 보존한다. 현재 DB 내용이나 계정/인증 자료를 시험에 읽지 않는다. 검증 작업에는 운영 환경값을 상속하지 않고 합성 설정만 사용한다. Caddy 시험 바이너리는 명시된 입력 해시를 대조한 독립 사본이다.

개발 사용자 소유의 리허설 디렉터리는 관리자 소유 운영 릴리스의 보안 경계가 아니다. 운영 root 소유권·서비스 UID 쓰기 거부·관리자→사용자 systemd 연결은 미수행 항목으로 남긴다. 사용자 namespace 제한을 풀거나 sudo/커널 전역 정책을 변경하지 않는다.

## Assumptions & Open Questions

현재 운영에 적용된 Git 커밋은 확정하지 않았다. PID/경로/기동 시각과 웹 asset 해시를 증거로 유지하며, 새 도구 커밋과 혼동하지 않는다. 초기 A·후보 B·DS-027 보존 입력과 실제 관리자 설치·부팅·최종 시간 검증이 갖춰지기 전에는 운영 전환 준비 완료가 아니다. 최종 수행 결과는 [검증 보고서](validation-report.md)에서 관리한다.
