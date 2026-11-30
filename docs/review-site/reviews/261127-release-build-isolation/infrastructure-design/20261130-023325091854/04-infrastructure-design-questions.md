---
layout: review
title: "DS-030 인프라 설계의 확인 내용"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/infrastructure-design/infrastructure-design-questions.md"
permalink: "/reviews/261127-release-build-isolation/infrastructure-design/20261130-023325091854/04-infrastructure-design-questions/"
---

# DS-030 인프라 설계의 확인 내용

## Sources

- 승인된 [성능 설계](../nfr-design/performance-design.md), [보안 설계](../nfr-design/security-design.md), [동시 작업 설계](../nfr-design/scalability-design.md), [복구 설계](../nfr-design/reliability-design.md), [운영 기록 설계](../nfr-design/observability-design.md), [구성요소](../nfr-design/logical-components.md). 사용자 메시지 2d649299가 해당 설계를 승인했다. 승인된 설계 문서는 0d5743f1cd92c37f6089ebdd742b36583c1c53cd로 원격 master에 반영했다.
- 프로젝트 루트 `docs/decision-register.md`의 D-070·D-071·D-077·D-104·D-105·D-106, `docs/06-deployment-and-operations.md` §7, `docs/09-feature-design-coverage-and-backlog.md` DS-030·§8.8·§8.9. 이 질문 파일은 새 제품 정책을 정의하지 않는다.
- 2026-11-30 읽기 전용 재확인: systemctl --user show, systemd-analyze --user unit-paths, 허용 항목만 추린 Caddyfile·unit 읽기, 정적 파일 SHA-256, 프로세스 실제 경로·허용 DB 설정의 정규화 비교, df/free/du, 현재 바이너리 버전. 환경 파일 전체·개인 데이터는 출력하지 않았다.

## 확인한 현황과 설계 판단

| 항목 | 확인 사실 | 설계 영향 |
|---|---|---|
| 실행 환경 | ARM64 4 CPU, 메모리 약 7.7GiB, swap 없음, 점검 당시 가용 디스크 약 6.0GiB. systemd 259, Node v24.21.0, 기존 Caddy 2.6.2 | 새 클라우드·컨테이너·DB 없이 기존 호스트를 사용한다. 수치는 순간 관측값이며 작업 직전에 다시 검사한다. |
| 현재 실행 | notify-me.service PID 585087, proxy PID 520981. API 실행/cwd와 Caddy root는 여전히 공유 checkout/dist | 분리 전 공유 dist의 build·verify:u1 금지를 유지한다. |
| 현재 파일 | index·JS·CSS의 SHA-256은 앞선 확인과 동일 | DS-027을 보존할 기준 자료로 유지하되 재기동 가능한 복구본의 증거로 단독 사용하지 않는다. |
| 프록시 제어 | Caddy admin off, ExecReload 없음, run --config이며 --resume 없음 | 관리 포트를 새로 열지 않고 한정된 재시작으로 설정을 적용한다. 프록시 재시작도 총 300초에 포함한다. |
| 기본 대기 | 두 서비스의 시작/종료 기본 상한 각각 90초, Restart=on-failure | 후보 명령 총 30초·확인 총 60초를 지키는 전환용 상한을 설계하고 격리 시험으로 입증한다. 기존 90초를 그대로 합산하지 않는다. |
| 영속 경계 | 사용 DB의 두 설정은 경로 표기 차이를 정규화하면 같은 기존 SQLite를 가리킴 | cwd를 바꿔도 DB·삭제 기록·권위 저장소·비밀 경로는 기존 절대 대상을 유지한다. |
| 쓰기 방지 | 현재 서비스에는 파일시스템 읽기 전용 격리가 없음. 일반 사용자 namespace 생성 probe는 EPERM | 같은 사용자 소유 파일의 chmod만으로 서비스 쓰기 금지를 보장하지 않는다. 관리자 소유 고정 저장소를 설계하고 앱 계정은 읽기/실행만 한다. namespace 제한을 해제하지 않는다. |

추가 사용자 정책 질문은 없다. 이미 승인된 단일 호스트·자동 복구·5분 기준을 구체적인 경로와 운영 책임으로 옮긴다. 아래는 문서화할 설계안이며 관리자 설치·서비스 변경을 지금 실행한다는 뜻이 아니다. 최초 이관은 현재 공유 경로에서 출발하므로, 기존 화면을 보존하고 재기동 가능한 복구 릴리스와 승인된 소스 입력 범위를 먼저 입증해야 한다. 증거가 부족하면 실제 이관을 보류한다.

## Consolidated Summary Confirmation

- 개발·테스트는 저장소의 `.local/ds030/<작업>/source`에서 독립 소스·의존물·생성물·synthetic DB/인증과 임시 loopback 포트를 사용한다. 공유 dist와 실사용 포트 3443/3444는 건드리지 않는다. 빌드는 한 번에 하나, CPU 1개 상당·메모리 최대 2GiB를 초기 상한으로 두고 적용 가능성과 충분한 여유를 먼저 검증한다. 디스크는 필요한 작업/후보 공간에 1GiB 여유까지 없으면 시작하지 않는다.
- 고정 릴리스는 `/opt/notify-me-release/releases/<버전>`, 확정 선택은 `/opt/notify-me-release/selected`, 보호된 작업 기록은 `/var/lib/notify-me-release`로 설계한다. 이 경로와 설치된 제어 도구는 관리자 소유로 두고 기존 앱 계정은 릴리스 읽기/실행만 한다. 새 계정·서비스용 비밀·DB 이전·외부 서비스를 만들지 않는다.
- 릴리스에는 웹/API·독립 실행 의존물·고정 Node 실행 파일·manifest를 담고, Caddy 바이너리와 제어 도구도 입력 해시를 고정한다. 비밀·실사용 자료·다른 세션 변경은 임의로 포함하지 않는다. 실제 사용 화면을 보존하는 복구본과 후보의 입력 범위·호환·기동을 먼저 입증하며, 현재 Git HEAD를 복구본으로 간주하지 않는다.
- 기존 사용자 systemd의 웹/API 서비스와 프록시는 유지한다. 지속 설정은 확정 선택만 가리키고 후보 시험은 `/run/user/<UID>/systemd/user/`의 임시 설정으로 절대 경로를 고정한다. 부팅 때 임시 설정이 사라지면 확정 버전으로 실행하며 Caddy의 저장 설정 자동 재개는 사용하지 않는다. DB·계정·키·권위 저장소·백업·주소와 외부 접근 경계는 그대로 둔다.
- 전환 제어는 관리자 소유의 한정된 도구와 독립 로컬 작업으로 수행하고, 대상 잠금·세대·기대 설정 해시로 중복/오래된 작업을 막는다. 관리자 권한으로 앱 코드나 패키지 설치 스크립트를 실행하지 않는다. 설치·전환에 필요한 관리자 권한과 변경 대상은 나중의 실제 적용 승인에 명시한다.
- Caddy는 관리 기능을 켜지 않고 일시 503 설정 → 후보 앱 → 후보 프록시 순으로 제한된 재시작을 수행한다. 총 300초는 첫 서비스 재시작 요청부터 측정해 프록시 시간도 포함하며 후보 90초·복구 180초·마무리 30초를 유지한다. 명령 취소 뒤에도 남는 systemd 작업이 후보를 뒤늦게 적용하지 못하게 취소/종료 확인을 포함한다. 중단 뒤에는 같은 마감과 작업 기록으로 복구만 제한 재개한다.
- 기존 로컬 health 204와 PID·실제 경로·manifest/해시·Node/Caddy 정적 응답·영속 대상 연결을 함께 확인한다. 300초 경계·기동 실패·중단·동시 요청·복구 실패·부팅 기본값은 분리 환경에서 시험한다. 최초 이관은 검증된 초기 복구 릴리스가 준비된 뒤에만 가능하며, 복구 시 DB를 과거 사본으로 되돌리지 않는다.
- 이번 문서는 표 중심의 인프라 명세·운영 관측 설계·빌드/시험/전환 절차와 개별 기준 추적으로 작성한다. 실제 명령·권한·정상 판정·복구 방법을 포함하되 지금 실행하지 않는다. 실제 적용 버전·수행 검증·미수행·사용자 화면 확인·복구 근거·잔여 작업은 후속 실행 결과로 따로 남긴다.

이 내용대로 구체적인 인프라 설계 문서를 작성할까요?

- Looks correct
- Request changes

[Answer]: Looks correct
