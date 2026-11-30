---
layout: review
title: "DS-030 인프라 명세"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/infrastructure-design/infrastructure-specification.md"
permalink: "/reviews/261127-release-build-isolation/infrastructure-design/20261130-023325091854/01-infrastructure-specification/"
---

# DS-030 인프라 명세

## Sources

- [성능 설계](../nfr-design/performance-design.md), [보안 설계](../nfr-design/security-design.md), [동시 작업 설계](../nfr-design/scalability-design.md), [복구 설계](../nfr-design/reliability-design.md), [운영 기록 설계](../nfr-design/observability-design.md), [구성요소](../nfr-design/logical-components.md).
- [확인한 구체안](infrastructure-design-questions.md): 사용자 메시지 b1aa0f8e의 확인과 대응하는 답변 기록을 따른다. 프로젝트 루트의 `docs/decision-register.md` D-070·D-071·D-077·D-104·D-105·D-106, `docs/06-deployment-and-operations.md` §7, `docs/09-feature-design-coverage-and-backlog.md` DS-030·§8.8·§8.9를 유지한다.
- 실제 근거: 기존 사용자 systemd 설정의 허용 속성, Caddyfile의 허용 지시어, 프로세스 실제 경로, 사용 정적 파일 해시, DB 설정의 정규화 비교, 호스트 자원과 현재 바이너리 버전을 읽기 전용으로 확인했다. 과거 CodeKB와 예제 unit을 실제 운영 설정으로 대체하지 않는다.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| 계산 환경 | 기존 ARM64 단일 호스트·사용자 systemd의 notify-me.service와 notify-me-proxy.service 유지 | 새 서버·컨테이너·클라우드·서비스 계정을 추가하지 않는다. |
| 네트워크 | 기존 Tailscale HTTPS → loopback Caddy 3444 → API 3443 유지. 내부 상태 경로 차단 유지 | 주소·인증·노출 범위를 변경하지 않는다. 시험은 별도 임시 loopback 포트다. |
| 저장 | 개발 복사본, 관리자 소유 고정 릴리스, 보호된 전환 기록, 기존 영속 자료를 분리 | 빌드와 복구가 사용 코드·현재 자료를 덮어쓰지 못하게 한다. |
| 환경 | 개발·CI는 작업별 source/의존물/산출물/임시 SQLite/fake 인증. 격리 리허설은 별도 unit 이름·포트·저장 루트. 운영은 고정 릴리스 | 같은 제어 도구의 명시적 대상 설정을 쓰되 시험이 운영 대상을 선택하면 거부한다. |
| 구성 관리 | 저장소 deploy/ds030의 설정 템플릿·검증 명령·제어 도구를 버전 관리하고 검증된 사본만 설치 | 이 단계는 설계다. 완전한 unit·제어 프로그램 구현은 후속 실행 단계 산출물이며 지금 설치하지 않는다. |
| 빌드 자원 | 동시 1개, CPUQuota=100%, MemoryMax=2G, Nice=10을 초기 상한으로 사용 | 4 CPU/약 7.7GiB 호스트에서 사용 서비스와 경쟁을 제한한다. 실제 cgroup 적용 여부와 검사 통과 전에는 빌드를 시작하지 않는다. |
| 저장 공간 입장 조건 | 각 대상 파일시스템에서 새 복사본·의존물·임시 DB·패키징 중간/최종 사본의 최대 동시 증가분 + 1GiB 이상 가용 | 기존 사용/복구 릴리스·백업을 삭제해 공간을 만들지 않는다. 점검 당시 가용 약 6.0GiB는 보장이 아니다. |
| 비용·수명 | 신규 외부 월 비용 0, 기존 CPU·디스크·전력 사용 증가만 발생 | 파일 쓰기는 작업별로 제한하고 자동 보존본 삭제를 제공하지 않는다. 공간 부족은 작업 거부다. |

여러 작업 단위를 새로 만들지 않는다. 이 계획에서 생략한 기능·도메인 설계를 창작하지 않고 승인된 논리 구성요소를 기존 호스트에 대응시킨다.

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| 기존 Node 앱 | API·Node 정적 파일 | 현재 Node v24.21.0과 ARM64 호환성을 확인하고 릴리스 안 runtime/bin/node와 dist/server/main.js 실행 | cwd는 해당 고정 릴리스. dist/web 해석도 같은 릴리스다. |
| 기존 Caddy | 정적 제공·역방향 프록시 | 현재 2.6.2 바이너리의 해시를 고정한 도구 사본, admin off, run --config, --resume 금지 | 관리 포트를 새로 열지 않으며 설정 적용은 한정된 재시작이다. 기존 헤더·라우팅·내부 경로 차단·접속 주소를 복제한다. |
| 기존 SQLite·삭제 기록 | 영속 저장 | 기존 절대 경로와 설정 파일을 유지, journal/schema 변경 없음 | NOTIFY_DATABASE_PATH와 DATABASE_URL은 file URL 표기까지 정규화해 같은 대상을 확인한다. 내용 해시는 읽지 않는다. |
| 기존 인증·키·권위 저장소·백업 | 영속 보안/운영 자료 | 기존 소유권·모드·절대 경로 유지, 릴리스 번들 제외 | cwd 변경 후 상대 경로로 다른 저장소를 만들지 않도록 적용 전 참조 검사한다. |
| systemd·journald | 앱 감독·전환 작업·운영 기록 | 앱은 기존 사용자 관리자 한 곳이 감독. 전환 조정만 별도 로컬 작업 | 이중 앱 감독·새 외부 관측 시스템은 없다. |
| 추가 캐시·큐·검색·CDN·DNS | 해당 없음 | 신규 구성 없음 | 기존 업무 동작·캐시·비동기 처리·네트워크 정책 유지 |

## 경로와 권한

| 대상 | 경로 | 소유·접근·변경 규칙 |
|---|---|---|
| 작업 복사본 | 저장소 .local/ds030/<job>/source | 기존 개발 사용자 소유, 작업마다 독립 node_modules/Prisma/dist. 외부 의존 링크·운영 자료 복사 금지 |
| 시험 자료/증거 | .local/ds030/<job>/fixtures 및 evidence | synthetic 자료만 사용. 출력은 민감값 제외. 사용 경로와 realpath/inode 겹침 거부 |
| 준비 중 릴리스 | /opt/notify-me-release/staging/<job> | 관리자 소유 0700. 비특권 패키징 결과를 안전하게 복사한 뒤 해시/경로/형식 검사. 관리자 권한으로 앱 코드·install hook 실행 금지 |
| 완료 릴리스 | /opt/notify-me-release/releases/<release> | 관리자 소유 디렉터리 0755, 일반 파일 0644, 실행 파일 0755. 서비스 계정 쓰기 불가. 새 ID만 게시하며 기존 ID 덮어쓰기 금지 |
| 확정 선택 | /opt/notify-me-release/selected | 관리자 소유 부모 안의 상대 symlink. 대상은 releases/<release>로만 제한. 동일 파일시스템 원자 교체·파일/부모 fsync |
| 고정 제어/도구 | /opt/notify-me-release/control/<control-id> 및 tools/<tool-id> | 관리자 소유, 코드/바이너리 해시 고정. 후보 앱과 독립. 작업 중 제어 버전 변경 금지 |
| 작업 기록·잠금·설정 사본 | /var/lib/notify-me-release/{jobs,locks,config-snapshots} | 관리자 소유 0700, 파일 0600. 대상별 고정 flock, 영속 journal. 민감값 없는 상태 출력만 운영자에게 제공 |
| 지속 앱 설정 | 기존 notify-me.service.d/80-ds030-release.conf | 실제 적용 승인 뒤 설치. cwd/ExecStart는 selected 경로. 기존 20-operations.conf와 외부 EnvironmentFile 보존 |
| 지속 프록시 설정 | 기존 notify-me-proxy.service.d/80-ds030-release.conf | 고정 Caddy 실행 파일과 selected/ops/Caddyfile 사용. 기존 원본 Caddyfile은 덮어쓰지 않고 보존 |
| 임시 전환 설정 | /run/user/<UID>/systemd/user/<두 기존 unit>.d/90-ds030-transition.conf | 앱/프록시의 구체 릴리스 또는 maintenance 설정을 절대 경로로 고정. 부팅 시 사라짐. 기존 이름 충돌 시 중단 |

NFR1.1·NFR1.3·NFR3.1·NFR3.2: 디렉터리와 파일 권한은 실제 설치 검사 대상이다. 일반 사용자 namespace 생성이 현재 EPERM이므로 파일 모드만 바꾼 같은 사용자 소유 저장소를 보호 경계로 주장하지 않는다. 관리자 소유 릴리스와 기록을 사용하되 개발 사용자와 관리자 자체가 악성이라는 위협까지 해결했다고 주장하지 않는다. 내부 패키지 링크는 실제 해석이 릴리스 안에만 남을 때 허용한다. 외부 symlink·경로 이탈·사용 파일 하드링크·특수 파일·추출 시 덮어쓰기를 거부한다.

## 서비스 설정과 부팅 계약

| 항목 | 지속 설정 | 전환 중 임시 설정 |
|---|---|---|
| 앱 경로 | selected를 통한 cwd·고정 Node·main.js | A 또는 B의 실제 절대 경로로 cwd와 두 실행 파일 고정 |
| 프록시 경로 | selected/ops/Caddyfile, 고정 Caddy 바이너리 | maintenance 또는 A/B의 ops/Caddyfile. root는 해당 릴리스 dist/web의 절대 경로 |
| 환경·권한 | 기존 EnvironmentFile 두 개와 UMask=0077, 기존 영속 대상 보존 | 앱 인증/DB 설정 추가·대체 없음 |
| 감독 | 기존 Restart=on-failure 및 평상시 시작/종료 제한 유지 | TimeoutStopSec=4s, TimeoutStartSec=4s, SendSIGKILL=yes, KillMode=control-group, RestartSec=1s, StartLimitIntervalSec=300s, StartLimitBurst=2를 검증할 초기 전환값으로 적용 |
| 설정 갱신 | 기존 사용자 관리자의 daemon-reload | 두 정확한 unit과 자기 임시 파일만 허용. 다른 drop-in 변경 탐지 시 덮어쓰기 금지 |
| 부팅 | selected만 해석하여 실행. Caddy 자동 저장 구성 재개 금지 | 임시 설정은 /run 아래라 부팅 뒤 존재하지 않아야 함 |

NFR4.1: 임시 4초 종료가 현재 앱의 종료 처리·SQLite 정합을 훼손하지 않는지 반드시 격리 검증한다. 통과 전 운영 준비 완료가 아니다. 평상시 90초 제한을 영구 축소하지 않는다. 전환 종료 시 임시 설정을 제거하고 daemon-reload만 수행해 정상 프로세스를 불필요하게 재시작하지 않는다. 제거 실패는 정리 필요 상태로 남긴다. systemd 설정 출처와 실제 적용 속성을 대조해 상위 우선순위 설정이 임시 값을 무효화하면 전환하지 않는다.

StartLimitBurst는 수동 기동까지 계산한다. 후보 준비 때 기존 작업이 없음을 확인하고 두 대상 unit의 reset-failed를 한 번 수행해 maintenance→B 기동의 예산을 확보한다. 복구 때는 후보 job과 자동 재시작을 종료하고 프록시를 멈춘 상태에서 두 unit의 A 경로를 고정·daemon-reload한 뒤, 대상별 reset-failed를 복구 준비에 한 번만 수행한다. 그 뒤 앱 A 확인→프록시 A 기동 순서로 복구한다. 복구 중간에 카운터를 반복 초기화하지 않는다. 후보/복구 준비 여부와 기동 요청은 journal에 남기며, 재개가 같은 준비를 새 단계로 반복하거나 원래 마감을 늘려서는 안 된다. 구체 순서는 [자동 복구](cicd-pipeline.md#자동-복구와-재개)를 따른다.

## 관리자 제어의 경계

| 책임 | 허용 범위 | 거부·보호 |
|---|---|---|
| 설치·게시 | 고정 루트와 승인된 두 unit의 전용 drop-in, 검증된 도구/릴리스 사본 | 기존 파일 충돌·예상 해시 불일치 시 중단. 소스 패키지를 root로 빌드/실행하지 않음 |
| 전환 조정 | 엄격한 ID 형식의 릴리스/작업, 고정 allowlist 대상, 예상 선택/설정 해시 | 임의 명령·임의 unit·외부 경로·사용자 제공 shell 문법 실행 없음 |
| 사용자 관리자 접근 | 고정 UID와 /run/user/<UID>/bus를 사용하여 기존 사용자 systemctl에 한정된 작업 요청 | root 서비스로 앱을 실행하지 않음. 앱은 기존 사용자 관리자/계정에서 실행 |
| 로컬 작업 수명 | 관리자 systemd의 독립 전환 작업, 같은 작업 재개 최대 1회 | 마감·시도 횟수는 영속 기록 기준. 재시작 시 초기화 금지. 호스트 부팅 시 후보 작업 자동 재실행 없음 |
| 자료 보호 | 전환 도구에는 릴리스/설정/상태 제어만 제공 | DB 초기화·SQL·migration·백업 복원·키 교체 인터페이스 없음. root라는 이유로 자료 접근 권한이 없어졌다고 주장하지 않음 |

관리자 작업의 파일시스템 쓰기 범위는 위 경로와 두 전용 drop-in으로 제한하고 나머지 자료는 읽기 전용 또는 접근 제외로 둔다. 기존 사용자 관리자에서 돌아가는 앱의 DB 쓰기는 유지한다. 정확한 서비스 제약의 지원 여부와 root→사용자 관리자 연결은 리허설로 확인한다. 관리자 설치 승인이 없거나 연결/권한 검사가 불충분하면 실제 설치·전환하지 않는다.

## 자원·상호 격리 검증

| 기준 | 입장·검증 방법 | 실패 처리 |
|---|---|---|
| NFR1.1·NFR1.3 | realpath·파일 정체성·부모 경로·포트·허용 설정 검사, 오염된 운영 설정 부정 사례 | 빌드/시험 시작 전 거부 |
| NFR1.2 | 사용 HTML/참조 asset 해시·서비스 PID/기동 시각/실제 경로·영속 참조를 전후 동일 방법으로 비교 | 대상 미확인·변경을 통과시키지 않음 |
| NFR5.3 | 각 실제 마운트의 가용 공간·사본 최대 증가분·memory 여유 및 cgroup 실제 한계 확인 | 자원 부족·제한 미지원이면 시작하지 않고 근거 기록 |
| NFR3.1 | 서비스 UID로 릴리스 파일/선택/기록 쓰기 거부, bundle allowlist·해시·링크 검사 | 미완성·충돌·변조 릴리스 게시/선택 금지 |
| NFR2.1·NFR2.2 | synthetic 최신 자료 유지, 초기 복구본 기동과 DS-027 화면 보존, 외부 주소/인증 경계 대조 | 자료 이전 필요·복구본 미입증이면 실제 전환 보류 |

## Assumptions & Open Questions

이번 문서는 적용 설계다. 관리자 설치, 제한의 실제 적용, 초기 복구본의 정합·DS-027 확인, 호스트 부팅 시험과 300초 실측은 미수행이다. 현재 사용 중 웹과 메모리에 적재된 API가 동일 빌드라고 가정하지 않는다. 이관 전 재기동 가능한 초기 A와 승인된 B 입력 범위를 입증해야 한다. 이 조건이 충족되지 않으면 기존 공유 경로를 그대로 유지하며 실제 전환을 신청하지 않는다.
