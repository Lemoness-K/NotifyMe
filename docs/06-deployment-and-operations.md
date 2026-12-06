# 배포 및 운영 설계 (초안)

상태: 초안
기준일: 2026-09-12 (Asia/Seoul)
최근 갱신일: 2026-11-27

이 문서는 가정과 실제 점검 결과를 구분해, 가정용 Raspberry Pi 배포에서 향후 외부 서비스로 확장하기 위한 운영 방향을 기록한다. 이 문서 작성 과정에서는 호스트에 패키지, 서비스, 네트워크 설정 또는 데이터 변경을 수행하지 않았다.

개발 루프의 자동 검증과 환경 분리 기준은 [테스트 전략](./08-test-strategy.md)을 따른다. 아래 단계의 기기·RPi·복구 검증은 매 개발 루프에 반복하는 항목이 아니라 기능 검증 또는 운영 준비 항목이다. 복구 리허설은 백업·복구 변경이나 운영 준비가 필요할 때 별도로 수행한다.

표기 규칙:

- `[확인]`: 2026-09-12에 호스트에서 읽기 전용으로 확인한 값
- `[가정]`: 현재 구현 전까지 임시로 두는 운영 가정
- `[미결정]`: 기술 선택 또는 제품 요구사항 인터뷰가 필요한 항목

> 현재 사용 서비스와 테스트의 실제 분리 상태는 [§7 실행 환경 점검](#7-사용-서비스와-테스트의-실제-분리-상태)을 따른다. 기존 §1~§6의 초기 계획·스냅샷과 구분한다.

## 1. 호스트 스냅샷

| 항목 | 확인 결과 |
| --- | --- |
| 보드 | `[확인]` Raspberry Pi 5 Model B Rev 1.1 |
| CPU/아키텍처 | `[확인]` ARM64 (`aarch64`), Cortex-A76 4코어 |
| 메모리 | `[확인]` 총 7.7 GiB, 사용 가능 약 6.8 GiB |
| Swap | `[확인]` 없음 |
| OS | `[확인]` Ubuntu 26.04.1 LTS (Resolute Raccoon) |
| 커널 | `[확인]` Linux 7.0.0-1017-raspi (ARM64) |
| 루트 저장장치 | `[확인]` microSD (`/dev/mmcblk0`), 약 29.8 GB |
| 루트 파일시스템 | `[확인]` ext4, 약 29 GB 중 22 GB 여유(23% 사용) |
| 부트 파티션 | `[확인]` 약 512 MB, vfat |
| Docker/Compose | `[확인]` Docker와 Docker Compose 모두 설치되어 있지 않음 |
| Node.js/npm | `[확인]` Node.js 24.21.0, npm 11.19.0 (nvm 경로) |
| 시간대/동기화 | `[확인]` `Asia/Seoul`, NTP 동기화 정상(chrony/chronyd active) |
| 네트워크 주소 | 보고서에서 제외. 실제 주소는 운영 시 별도 비밀/환경 설정으로 관리 |

이 스냅샷은 설계 당시의 기준선일 뿐이며, 배포 전에 다시 확인한다. 특히 Ubuntu, 커널, Node.js 버전과 남은 저장공간은 업데이트와 운영 데이터에 따라 달라질 수 있다.

## 2. 현재 운영 범위와 미설치 상태

현재 목표는 Raspberry Pi 서버를 MVP부터 인터넷 HTTPS로 제공하고, 집 안팎의 클라이언트가 상시 연결되어 있다고 가정하는 것이다(`D-011`). Android 앱은 시간·위치 시스템 알림을 제공하고, FCM은 담당자 기기의 변경 동기화를 알리는 비사용자용 신호로 사용한다(`D-046`). Play Store 업로드는 범위에 넣지 않는다.

다음 항목은 이 문서 작성 시점에 아직 설치하거나 변경하지 않았다.

- Docker 및 Docker Compose 설치
- 애플리케이션, 데이터베이스, 리버스 프록시, systemd 서비스
- 설치형 Android 셸, 기기 로컬 예약·지오펜스 및 시스템 알림 연동
- Node 의존성 및 전역 패키지
- microSD 교체 또는 SSD 연결/이동
- 라우터 포트 포워딩, DDNS, 방화벽 설정
- 백업 작업, 모니터링, 외부 알림 연동

## 3. 배포 토폴로지 초안

### 3.1 MVP: 인터넷 접속 배포

`D-057`에 따라 DDNS와 라우터 포트 포워딩을 이용한 목표 구성은 다음과 같다. 실제 도메인과 네트워크 환경은 배포 단계에서 확인한다. 이 설계 문서 작성 과정에서는 라우터나 호스트 설정을 변경하지 않았다.

```text
외부 브라우저 / Android 앱
           |
  인터넷 HTTPS / DDNS
           |
가정용 라우터 (TCP 80/443)
           |
 Caddy (자동 HTTPS ingress)
     |               `-- API reverse proxy --> NestJS API
     `-- React 정적 build                       |-- SQLite
                                               `-- Worker
                                                    `-- FCM ChangeSignal
```

Caddy, React 정적 build, NestJS API, SQLite와 Worker는 Raspberry Pi 5의 Ubuntu에서 실행한다.

공유 Web UI와 Android 셸은 Caddy를 통해 인터넷 HTTPS API를 사용한다. Caddy는 DDNS hostname에 대한 HTTPS 인증서를 자동 발급·갱신하고 HTTP 접속을 HTTPS로 redirect하며, React 정적 build를 제공하고 API 요청을 NestJS로 전달한다(`D-057`). 이를 위해 실제 hostname이 공인 인터넷에서 RPi를 가리키고 외부 TCP 80/443이 Caddy에 도달해야 한다. Android의 정확 알람 접근 상태와 거부 시 부정확 알람 fallback, 백그라운드 위치 권한 및 재부팅 후 재등록을 처리한다(`D-047`). Android 설정에서 force-stop한 동안의 background 알림은 보장하지 않으며, 사용자가 앱을 다시 열면 full sync와 예약 복구를 수행한다(`D-050`). 서버는 이력의 기준 데이터다. FCM은 영향을 받는 설치에 revision 기반 ChangeSignal을 전달하며 사용자 알림으로 표시하지 않는다(`D-046`). Outbox 발송 오류는 24시간 exponential backoff와 TTL로 제한하고 이후 client sync에 맡긴다(`D-049`).

개발 초기에는 단일 Node 프로세스(웹/API와 서버 작업 포함)를 사용할 수 있으나, 서버 작업과 Android 로컬 예약이 같은 알람을 중복 처리하지 않도록 책임 범위와 이벤트 ID를 먼저 정한다. 스케줄 작업이 중복 실행되지 않도록 단일 실행자 또는 분산 잠금 정책도 필요하다.

NestJS API·Worker의 장기 실행 프로세스는 호스트 `systemd` 서비스로 직접 실행한다. 부팅 시 자동 시작하고 비정상 종료 때 `systemd`가 재시작하며, 앱 표준 출력·오류는 `journald`에서 확인한다(`D-077`, `PR-AC-062`, `ADR-038`). 운영자는 서비스 상태와 최근 로그, 로컬 전용 헬스체크, 디스크·메모리 사용량과 백업 결과를 명령으로 점검한다. 헬스체크는 Caddy의 공개 경로에 연결하지 않고 별도 대시보드도 두지 않는다. MVP에는 Docker를 설치하지 않는다.

추후 Docker Compose 이전을 막지 않도록 앱 실행환경과 영속 데이터·설정·비밀값을 분리한다. 구체적인 `systemd` unit, 실행 사용자, 영속 경로, 환경 파일, 헬스체크 주소와 명령은 `DS-008`에서 확정한다. Docker 이전은 별도 변경으로 다루며, 전환 때는 서비스를 멈추고 SQLite backup/restore와 기동 smoke를 검증한다.

MVP 데이터 저장소는 SQLite다(`D-053`). 별도 DB server를 설치하지 않고 SQLite 파일을 RPi의 코드 외부 로컬 영속 경로에 둔다. API와 Worker의 write transaction은 짧게 유지하고 MVP Worker는 하나만 실행한다. 여러 worker·서버 인스턴스나 상용 동시성 요건이 구체화되면 PostgreSQL 전환의 비용과 migration을 다시 평가한다. SQLite DB를 네트워크 파일시스템에 두지 않는다.

알람은 서버의 Asia/Seoul 기준 시각과 다음 실행 시각을 정확히 기록하고, 담당자 Android 기기에 로컬 예약 또는 지오펜스를 등록한다. 반복 알람 생성과 기기 예약 등록은 재시작·재부팅·재시도 때 중복 인스턴스를 만들지 않도록 멱등성을 보장해야 한다. 위치 알림은 지오펜스 진입·이탈과 권한 상태를 기록하며, 시간·위치 조건이 충족되면 Android 시스템 알림을 표시한다. FCM ChangeSignal은 알림을 표시하지 않고 변경된 revision을 fetch해 기기 상태를 reconcile하게 한다(`D-046`).

### 3.2 MVP 외부 경로: DDNS 및 포트 포워딩

외부 브라우저와 Android 앱 모두 같은 Caddy ingress를 사용한다.

```text
외부 브라우저 / Android 앱
    |
DDNS hostname + HTTPS
    |
가정용 라우터(TCP 80/443만 포워딩)
    |
Caddy(자동 HTTPS, 정적 파일 제공, API reverse proxy)
    |-- React 정적 build
    `-- API reverse proxy --> NestJS API --> SQLite / 작업 실행기
```

공개 ingress는 Caddy 하나로 제한한다. 라우터에서는 TCP 80/443만 Caddy로 전달하고 NestJS, SQLite, 관리 포트는 직접 노출하지 않는다(`D-057`). 공인 HTTPS 인증서는 Caddy가 자동으로 발급·갱신한다. 앱 개발 서버를 공인 인터넷에 직접 노출하지 않고 공개 전 인증·인가, 업데이트, 요청 제한, 백업·복구를 검증한다. DDNS 제공자와 hostname은 아직 결정하지 않았으며 실제 설정은 배포 작업에서 수행한다.

## 4. 저장장치·백업 운영 방침

현재 루트가 microSD이므로 다음 위험을 설계에 반영한다.

- DB, 로그, 반복적인 상태 업데이트가 누적되면 microSD 쓰기 수명과 파일시스템 손상 위험이 커진다.
- 전원 차단이나 강제 재부팅 시 DB 파일과 스케줄 상태가 함께 손상될 수 있다.
- 루트 파티션의 여유 공간 22 GB는 초기에는 충분하지만 로그·첨부파일·백업을 같은 파티션에 계속 쌓으면 빠르게 줄어든다.
- Swap이 없으므로 메모리 부족 시 서비스가 불안정해질 수 있다. 무작정 swap을 추가하지 말고 실제 메모리 압박을 관찰한 뒤 결정한다.

권고 순서는 다음과 같다.

1. 안정화 단계에서는 애플리케이션 데이터, 로그, 백업 파일을 코드와 분리된 경로에 두고 로그 보관 기간과 용량 상한을 설정한다.
2. 지속 운영 전에는 USB 3 SSD를 주 저장장치 또는 최소한 DB·데이터 전용 저장장치로 검토한다. 전원 공급이 안정적인 케이스와 안전한 종료 절차를 함께 준비한다.
3. SSD를 사용하더라도 동일 장치에만 보관하지 않는다. 외부 저장장치 또는 다른 호스트로 암호화된 정기 백업을 복사하고, 복호화 key를 백업 본체와 분리해 보관하며 주기적으로 실제 복원을 시험한다.
4. 최소 운영 기준은 일일 DB 백업, 주기적인 전체 백업, 백업 성공/실패 기록이다. 암호화된 운영 백업은 순환 보관하고 보존기간은 최대 30일로 제한한다(`D-058`). 상업화 전에는 오프사이트 백업과 복구 목표(RPO/RTO)를 정한다.
5. 별도 파일·장치·서비스에 보관하는 백업은 암호화하고 key를 백업 본체와 분리한다. RPi 서비스는 수동 잠금 해제 없이 자동 시작한다. 전체 디스크 암호화는 현재 위협 모델에 포함하지 않으며, 운영 DB 암호화는 DB 제품과 구체적인 위험 검토 후 선택한다(`D-025`, `NFR-SEC-006`, `NFR-REL-007`).

SQLite WAL online 백업은 Online Backup API 또는 이에 준하는 일관된 snapshot 방식을 사용한다. 활성 DB의 main file만 임의 복사하지 않는다. 복원은 별도 경로에서 파일 무결성, migration, 앱 기동과 기본 조회를 확인한다. 서비스를 다시 열기 전에 유효한 영구 삭제 tombstone을 복원 snapshot에 재적용해 삭제 항목이 되살아나지 않는지 확인한다([SQLite Backup API](https://www.sqlite.org/backup.html), `D-053`, `D-058`).

현재 SSD 연결, 백업 장치, 백업 스케줄은 준비되지 않았다.

## 5. 운영 및 보안 원칙

- 앱, DB, 작업 실행기는 전용 운영 사용자와 최소 권한으로 실행한다.
- Firebase service account, 세션 signing key, DDNS/TLS 자격증명은 저장소와 문서에 넣지 않는다. 서비스 운영 사용자만 읽을 수 있는 보호된 credential 파일 또는 OS 비밀 저장 방식을 사용한다.
- 인터넷 접근에 대해 사용자 계정을 인증하고 가구 구성원 권한을 서버에서 검증한다. 개인 일정과 집안일 내용은 민감정보로 취급한다.
- RPi OS 기본 시간대는 운영 표시용 `Asia/Seoul`로 둘 수 있지만, 업무 일정 계산은 OS 기본 시간대를 암묵적으로 사용하지 않는다. API/Worker는 household 또는 반복 규칙에 명시된 IANA zone과 UTC instant를 사용하고, NTP 동기화 실패·시계 변경을 감지한다(`D-064`, `D-065`).
- 서비스 재시작 후 미완료 알람, 완료 이력, 반복 일정의 다음 발생 시각이 보존되는지 확인한다.
- 서비스 상태와 오류 로그, 로컬 헬스체크, 디스크 사용량, 메모리, 백업 결과는 명령으로 확인한다. MVP 운영 대시보드는 두지 않는다(`D-077`, `PR-AC-062`).
- 주간 운영 요약과 감지 즉시 생성되는 장애 기록은 각각 선택적으로 활성화하며, 운영 호스트의 명령과 journald에서 확인한다(`D-092`, `D-098`). 외부 수신 채널과 독립 호스트 장애 감지는 후속이다.
- 외부 공개가 필요해지면 라우터와 OS의 방화벽 정책, HTTPS 인증서 갱신, 취약점 업데이트, 로그인 시도 제한을 함께 운영한다.

SQLite 데이터베이스는 선택됐다(`D-053`). Web UI는 React Router + Vite SPA build를 사용한다(`D-054`). API는 Node.js runtime 위에서 NestJS framework로 실행하고(`D-055`), Prisma ORM 7과 better-sqlite3 driver adapter로 SQLite에 접근한다(`D-056`). 외부 ingress와 HTTPS는 Caddy로 정했다(`D-057`). MVP 프로세스 실행과 최소 관측은 `systemd`·`journald`·명령 기반 점검을 사용한다(`D-077`, `PR-AC-062`, [ADR-038](./decisions/ADR-038-systemd-rpi-service-management.md)). 실제 호스트 Node.js 버전과 ARM64 native adapter 호환성은 구현 착수 시 확인한다.

## 6. 단계별 체크리스트

### 단계 0 — 기준선과 결정사항

- [x] 2026-09-12 호스트 스냅샷 기록
- [x] 개인 네트워크 주소와 비밀값을 문서에서 제외
- [x] MVP 알림 방식: Android 시스템 알림 및 기기 로컬 시간·지오펜스 실행
- [x] MVP 클라이언트: 공유 Web UI + 설치형 Android 셸, 인터넷 HTTPS
- [ ] FCM credential/token, target-device routing, ChangeSignal 발행과 foreground fallback 구성 (`D-046`)
- [ ] ChangeSignal Outbox의 24시간 만료, exponential backoff, 남은 시간 기반 FCM TTL 구성 (`D-049`)
- [ ] RPi의 Prisma 7·better-sqlite3 버전과 ARM64 설치 호환성 확인; SQLite 경로, migration 실행과 backup 연동 검증 (`D-053`, `D-056`)
- [ ] 영구 삭제와 30일 tombstone·backup retention 구현, 정상 복구 시 삭제 재적용 및 운영자 전용 실수 삭제 복구 감사 검증 (`D-058`)
- [ ] 계정·가구 종료 구현 전 DELETE_PENDING 재시도, 전체 구성원 접근 회수, household 데이터 정리, 30일 tombstone·백업 복원 절차 검증 (`D-068`; [ADR-036](./decisions/ADR-036-account-and-household-closure.md))
- [ ] 데이터 내보내기를 구현하기 전에 payload, household 권한, 파일 보호·만료 정책 확정 (`D-067`)
- [ ] 별도 보관 백업의 암호화, 분리 key 보관, 복구 절차를 확정 (`NFR-SEC-006`)
- [ ] NestJS 장기 실행 process의 systemd unit을 구성해 부팅 자동 시작·비정상 종료 재시작을 확인하고, 상태·최근 journald 로그·로컬 헬스체크·디스크/메모리·백업 결과 점검 명령을 문서화 (`D-077`, `PR-AC-062`, `NFR-REL-007`)

### 단계 1 — 인터넷 접속 MVP

- [ ] RPi 호환 Node 애플리케이션과 의존성을 설치하고 systemd 직접 실행·journald 로그 경로를 구성 (`D-077`, `ADR-038`)
- [ ] 운영자 전용 Tailscale의 격리 설치에서 모바일 Google 로그인 → 최초 관리자 확인 → 리마인더 저장·재조회를 검증한다. 준비되지 않은 DB와 장애·복원·가구 종료에서 등록이 닫히는지 확인한다 (`D-099`, `PR-AC-058`). [최초 설정과 재설정 절차](./u1-local-run.md#격리-검증과-의도적인-재설정).
- [ ] 개발/운영 설정과 영속 데이터 경로 분리
- [ ] DDNS 제공자·hostname을 선택하고 공인 DNS가 RPi를 가리키는지 확인 (`D-057`)
- [ ] Caddy를 공개 ingress로 구성하고 TCP 80/443 포트 포워딩, 자동 HTTPS 발급·갱신을 검증 (`D-057`)
- [ ] 외부망에서 앱 접속·인증·동기화를 확인하고 DB·NestJS·SSH·관리 포트의 비공개를 검증 (`D-011`, `D-057`)
- [ ] 계정 로그인, 상대방 대상 지정, 생성·수정·삭제·완료 이력 테스트
- [ ] 날짜/시간 및 장소 필드, 반복 알람의 다음 발생 시각 테스트
- [ ] Android 셸이 인터넷 HTTPS의 공유 Web UI를 로드하고 인증서 신뢰가 유지되는지 테스트
- [ ] 앱이 백그라운드·화면 잠금·재부팅 후에도 시간 예약을 복원하고 Android 시스템 알림을 표시하는지 테스트
- [ ] 기본 배터리 최적화 상태에서 지오펜스 진입·이탈, 위치 권한, 위치 서비스 중지 및 기기별 절전 동작을 테스트 (`D-051`)
- [ ] 알림 탭의 상세 화면 이동, 완료 처리, 서버 동기화와 중복 이벤트 방지 테스트
- [ ] 재시작·중복 실행·잘못된 입력·동시 수정 테스트

### 단계 2 — 지속 운영 준비

- [ ] 전용 사용자, 서비스 자동 시작/재시작, 헬스체크와 로그 로테이션 구성
- [ ] microSD 운영 한계를 점검하고 USB 3 SSD 도입 여부 결정
- [ ] 일일 백업과 외부 백업 대상 구성; 암호화된 rolling backup의 최대 30일 보존 적용 (`D-058`)
- [ ] SQLite 일관된 백업 snapshot, migration 적용, tombstone 재적용 및 별도 경로 복원 검증 (`D-053`, `D-058`)
- [ ] 새 장치에서 백업 복원 및 앱 재기동 리허설
- [ ] 디스크·메모리·NTP·백업 실패 알림 방법 결정

### 단계 3 — 인터넷 공개 운영 강화

- [ ] 인터넷 배포의 인증·복구·업데이트 절차 검증
- [ ] FCM signal 전달 진단과 오프라인 복귀 후 재동기화 동작 검증 (`D-046`)
- [ ] 정확 알람 접근 권한 허용·거부·회수 시 기기별 예약 fallback과 설정 바로가기 검증 (`D-047`)
- [ ] 예정 시각부터 24시간 cutoff 전·후의 알람 callback과 부팅 복구 동작 검증 (`D-048`)
- [ ] Android 설정 force-stop 뒤 수동 재실행 시 server full sync와 시간·장소 예약 복구 검증 (`D-050`)
- [ ] 배터리 최적화 예외를 직접 요청하지 않는지, 설치 capability 안내 및 기기별 절전 동작을 검증 (`D-051`)
- [ ] OS 방화벽, 로그인 제한, 보안 업데이트, 감사 로그 점검
- [ ] 공개 환경에서 기능·성능·권한·복구 절차를 점검

### 단계 4 — 상업화 확장

- [ ] 상용화 전 동시성·가용성 요구를 평가하고 필요 시 SQLite→PostgreSQL data migration 전략 검증 (`D-053`)
- [ ] 컨테이너 이미지/CI-CD와 무중단 또는 안전한 롤백 절차 검토
- [ ] 사용자별 테넌시·권한·데이터 삭제/내보내기 정책 정립
- [ ] 외부 알림 공급자, 비용, 전송 실패 재시도와 개인정보 처리 검토
- [ ] 중앙 모니터링, 오프사이트 백업, RPO/RTO 및 장애 대응 문서화

이 체크리스트의 미완료 항목은 실제 설치·변경을 의미하지 않는다. 다음 인터뷰에서 미결정 항목을 확정한 뒤에만 호스트 변경 작업을 별도 승인하고 실행한다.


## 7. 사용 서비스와 테스트의 실제 분리 상태

아래 최초 점검과 §7.1~7.2는 분리 전 조사·설계 이력이다. 2026-12-01 승인된 실제 전환 이후의 상태는 [§7.3](#73-ds-030-실제-전환-결과)을 우선한다.

- 점검 시각: 2026-11-27T18:14:05+09:00
- 계기: 사용자가 DS-027의 바뀐 화면을 실기기에서 확인하고 수용 승인했으나 진행자는 별도 배포를 하지 않았다고 보고했다. 서비스·설정·DB 내용은 변경하지 않고 실제 경로와 정적 응답을 읽기 전용으로 대조했다.
- 결론: **DB·인증·테스트 프로세스는 분리되어 있으나 개발 빌드 산출물과 사용 중인 서비스의 실행·웹 경로는 공유한다.** 완전히 분리된 운영/테스트 구조가 아니다.

| 경계 | 점검 근거 | 판정 |
|---|---|---|
| 사용자 접속 | Tailscale HTTPS 443 → loopback 3444 Caddy → `/api`는 loopback 3443 Node. 실제 3443/3444 listener 확인. 호스트명은 기록하지 않는다. | 별도 사용 서비스가 실행 중 |
| 사용 API | user systemd `notify-me.service`의 WorkingDirectory는 개발 저장소 루트, ExecStart는 그 저장소의 `dist/server/main.js`. target mode이며 2026-11-27 16:25:48 KST 기동. | 개발 checkout의 실행 산출물 공유 |
| 사용 웹 | `~/.config/notify-me/Caddyfile`의 root가 같은 저장소 `dist/web`. Node도 `resolve('dist/web')`를 정적 root로 구성한다. HTTP 3444의 HTML은 현재 `dist/web/index.html`과 바이트 단위 일치. | 개발 build와 사용 화면의 정적 파일 공유 |
| 실제 반영 파일 | 응답의 `index-CQYWdQRW.js`, `index-CfSltg2k.css`를 내려받아 로컬 파일과 SHA-256 일치 확인. 두 파일에 DS-027의 work-detail 표시가 존재하고 수정 시각은 17:40:21 KST. | DS-027 웹 변경은 현재 사용 주소에 이미 반영됨 |
| 사용 DB | 실행 프로세스 환경의 두 DB 설정이 `~/.local/share/notify-me-mobile/notify.sqlite`를 가리킨다. 내용은 읽거나 수정하지 않았다. | 테스트 임시 SQLite와 경로 분리 |
| 자동 테스트 | U1/U3 브라우저 fixture는 저장소 아래 임의 이름의 `.u1-db-*`에 새 SQLite·인증 자료를 만들고 synthetic/local 인증·임의 loopback 포트의 별도 Node를 사용한다. U5도 전용 임시 state/archive 경로를 만든다. | 인증·DB·포트·프로세스 분리 |
| 빌드 경계 | `npm run build`는 저장소의 `dist/server`, Vite outDir `dist/web`을 다시 쓴다. 브라우저 E2E도 동일 `dist/server/main.js`로 테스트 프로세스를 띄우며 정적 파일은 같은 `dist/web`에서 읽는다. | 산출물 비분리; 자동 테스트를 위한 build도 사용 화면을 변경할 수 있음 |
| 과거 격리 경로 | Tailscale 8443 → loopback 3446 매핑은 남아 있으나 점검 시 3446 listener는 없었다. | 경로 설정 존재만으로 테스트 인스턴스 실행 중이라 볼 수 없음 |

이 때문에 DS-027 검증 중 `npm run build`가 사용 중인 정적 파일을 교체했다. 별도 배포 명령·서비스 재시작은 하지 않았지만 웹 화면 반영은 발생했다. 앞선 ‘운영 배포 미수행’은 명시적 배포 명령에만 근거한 부정확한 보고였으며 ‘사용 화면 미반영’의 의미로 사용하면 안 된다. 이번 확인으로 API 전체가 같은 빌드 버전으로 다시 기동됐다고 판정하지 않는다. 서비스 기동보다 웹 파일 생성이 늦어 웹/API가 하나의 고정된 릴리스라는 보장도 없다.

실제 사용자 요청이나 운영 DB를 대상으로 테스트한 근거는 없으며 테스트 DB가 분리된 점은 유지된다. 그렇더라도 shared build의 사용 화면 영향은 별도 사실이다. 이번 조사에서는 서비스 재시작·build·migration·설정 변경을 실행하지 않았다.

### 7.1 분리 전의 작업 제약과 후속 설계

현재 사용 경로가 개발 저장소의 `dist`인 동안 이 checkout에서 `npm run build`, `npm run verify:u1` 또는 동등하게 dist를 다시 쓰는 명령을 무심코 실행하지 않는다. 검증은 사용 서비스가 참조하지 않는 별도 checkout/작업 복사본·산출물에서 수행한다. 데이터 격리뿐 아니라 webRoot·API 실행 파일 경로도 대조한다. 이미 사용 중인 경로의 산출물을 지우거나 테스트 산출물을 복사해 되돌리지 않는다.

영구 해결 후보는 [DS-030](./09-feature-design-coverage-and-backlog.md#ds-030)에서 관리한다. 별도 고정 릴리스 디렉터리와 개발·테스트 build 경로, 명시적인 버전 전환·웹/API 정합성·복구를 검토한다. systemd·Caddy·Tailscale의 현재 사용 서비스와 DB를 건드리는 실제 전환은 이번 점검에 포함하지 않았다. 재점검 시는 서비스의 WorkingDirectory·ExecStart·정적 root·산출물 해시와 테스트 fixture 경로를 대조하되, 환경 파일 전체·인증 비밀·DB 내용을 출력하지 않는다.

### 7.2 DS-030의 전환·복구 운영 기준

자동 상태 확인·배포 실패 시 이전 릴리스 복구와 시간 목표의 사용자 결정은 [D-106](./decision-register.md#확정된-사용자-결정), 원문은 [선택 기록](./interviews/2026-11-29-session-11.md#자동-복구와-시간-목표-선택)을 따른다. 이는 후속 설계·격리 리허설에 적용할 기준이며 위 실제 배치 상태가 이미 변경됐거나 자동 복구가 구현·검증됐다는 의미가 아니다. 구체적인 릴리스·설정·명령·시간 배분·실패 처리와 복구 근거를 준비한 뒤 실제 서비스 전환은 별도로 승인받는다.

운영 기준 상세안은 이 intent의 [데이터 보존·자동 복구 기준](../aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-requirements/reliability-requirements.md), [상태 확인·운영 기록 기준](../aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-requirements/observability-requirements.md), [보안·자료 분리 기준](../aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-requirements/security-requirements.md)에 연결한다. 세부 ID는 원본 요구사항과 동반 추적 파일로 연결하며, 문서 작성·승인과 구현·격리 검증·실제 적용은 구분한다.

### 7.3 DS-030 실제 전환 결과

2026-12-01T10:00:31.477Z(19:00:31 KST), 사용자가 승인한 `initial-b-20261201` 전환은 `applied`로 종료됐다. journal 기준 재시작 구간부터 정상 확인까지 2,310ms이며 감독 작업 종료·pending=false·verify 성공·임시 설정 정리를 확인했다. 준비·복사 시간은 이 시간에 포함하지 않는다.

사용 API의 실제 cwd·Node·실행 파일과 웹 파일은 `/opt/notify-me-release/releases/isolated-b-20261201`에 고정됐다. `selected`도 이 B를 가리킨다. 두 기존 사용자 서비스는 새 영구 80 설정을 로드했고 임시 90 설정은 제거됐다. 프록시는 보호된 Caddy와 B의 Caddyfile을 사용한다. 개발 checkout의 `dist`는 사용 API·웹 경로가 아니다. 개발·테스트 검증은 계속 별도 작업 복사본에서 수행하고, 완성본을 보호 경로로 인수한 뒤 명시적으로 전환한다.

적용 버전은 B manifest `fb92d5c4c7e52e9a25c11045888dd4e41d22e2536471604831ef2600eada64b5`, 제어 `control-readable-20261201`로 식별한다. 실제 앱의 Git 커밋은 미확정이므로 도구 커밋을 앱 버전으로 대신 쓰지 않는다. root 소유 완료 결과와 별도 읽기 전용 검사에서 API204·프록시 내부404·DS-027 HTML/JS/CSS 해시·기존 설정6개·영속 참조 보존을 확인했다. DB 내용을 시험에 사용하거나 migration·복원·계정/키 재생성·주소/공개 포트 변경을 하지 않았다.

복구용 `legacy-a-20261201`은 독립 Node·의존물과 manifest `3848054dfd8cbd9c853457434ddd401d56e89ff8fed5a7e00688921cbe13bb16`로 보호 경로에 보존했다. 합성 자료의 A→B→A 검사는 통과했으나 이번 실제 후보는 성공했으므로 운영 실패에 따른 자동 복구를 실행했다고 주장하지 않는다. 수동 복구에는 별도 승인과 종료 상태 확인이 필요하며 DB·키·백업을 과거로 덮어쓰지 않는다.

상세 조회·복구 명령은 [실제 전환 기록](../aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-execution/deployment-log.md), 변경·검증·한계와 로드맵 전달은 [인계 결과](../aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-execution/roadmap-handoff.md)를 따른다. 사용자 소유 준비 사본 두 개만 manifest 보관 후 정리했으며 사용 B·복구 A는 유지했다. 정리 후 가용 공간은 약 2.3GB다. 실제 사용자 로그인·기존 자료·화면 확인, 호스트 재부팅 시험, 운영 실패 유도·부하 시험은 미수행이다. 운영 관측과 단계 결과 승인은 후속 작업으로 남긴다.


### 7.4 임시 산출물 정리 사전 점검

이 절은 정리 전 조사 이력이다. 이후 사용자 승인에 따른 실제 정리 결과는 [§7.5](#75-승인된-캐시-정리-결과)를 따른다.

2026-12-02 사용자가 다음 작업 전 임시 파일 정리 가능성을 먼저 확인하도록 요청했다. 이 절은 읽기 전용 점검이며 **삭제·서비스 재시작·build·자료 이동은 하지 않았다**. DS-015의 개발 준비 점검과 연결한다.

`df`에서 루트 디스크 여유는 약 1.76GiB, 사용률 94%였다. `/tmp`는 별도 tmpfs로 약 8.8MiB만 사용하고 있어 이를 비워도 루트 디스크 공간은 늘지 않는다. `du`는 할당 공간 기준이며 아래 용량은 정리 후 실측으로 다시 확인할 추정치다.

| 분류 | 대상 | 확인한 할당 용량 | 판단 |
|---|---|---:|---|
| 1차 정리 후보 | `ds030-work/a1/source/node_modules` | 764,841,984 B (약 729MiB) | 격리 검증 작업의 설치 의존물. source·입력 manifest·lockfile·evidence는 보존하고 필요 시 재설치 가능. |
| 1차 정리 후보 | `ds030-work/a1/npm-cache` | 260,292,608 B (약 248MiB) | 위 작업 전용 다운로드 캐시. 재생성 가능. |
| 1차 정리 후보 | `ds030-work/a1/browsers` | 300,257,280 B (약 286MiB) | 위 작업 전용 브라우저 설치. 이후 필요하면 다시 준비. |
| 추가 선택 후보 | `~/.npm/_cacache` | 3,229,741,056 B (약 3.01GiB) | 사용자 전체 npm 다운로드 캐시. 프로젝트 코드·운영 DB는 아니나 다음 설치 시 다시 내려받아야 하며 다른 프로젝트도 사용할 수 있다. |
| 추가 선택 후보 | `~/.npm/_npx` | 2,068,140,032 B (약 1.93GiB) | npx 도구 실행용 설치 캐시. 재다운로드 가능하지만 다른 도구 재설치·실행 지연을 고려해 npm 다운로드 캐시보다 뒤에 검토. |
| 소규모 후순위 | root `coverage/`, `.local/u1-review-coverage`, `.local/u3-preflight` | 합계 약 4.9MiB | 생성된 검증 보고서. 디스크 확보 효과가 작으며 필요한 검증 요약을 먼저 보존. |
| 유지 권장 | `.local/playwright`, `.local/chromium-deps` | 약 698MiB·371MiB | 현재 플랫폼의 브라우저 검증에 사용하는 도구·라이브러리. 1차 정리에서 제외. |
| 당장은 유지 | `.local/u4-jdk`, `.local/u4-gradle`, `.local/gradle-8.14.3` | 약 412MiB·503MiB·146MiB | Android 개발 환경. 재설치 가능하지만 향후 Android 작업에 필요하고 임시 파일만으로 단정할 수 없음. |
| 보존 | `ds030-work/a1/evidence`, 입력/source·plan/manifest, `.local/ds030`의 기록 | evidence 약 9.7MiB | 초기 실패 기록과 최종 재검증·전환/복구 근거를 포함. source 전체·작업 디렉터리 전체를 통째로 삭제하는 안은 제외. |
| 보존 | root 소유 사용 B·복구 A·control/tools, 사용 DB·설정·키·백업 | A/B 릴리스 각각 약 582MiB 등 | 현재 서비스와 복구 자료. 개발 캐시와 구분하며 자동 정리하지 않음. |

1차 후보 세 경로만으로 약 **1.23GiB** 회수 가능성을 확인했다. 회수되면 여유가 약 3GiB가 되지만 다음 작업의 실제 최대 증가량+1GiB 조건은 다시 계산한다. 추가로 npm 다운로드 캐시를 선택하면 약 3.01GiB가 더 대상이 된다. 캐시를 지운 뒤 재설치하면 공간을 다시 사용한다.

확인한 실행 상태: 사용 API는 `/opt/notify-me-release/selected` 아래의 Node/main.js, 프록시도 보호된 tools와 selected의 Caddy 설정을 사용한다. 읽을 수 있는 프로세스의 cwd/exe/maps/fd에서 위 개발 캐시·작업 사본 참조는 찾지 못했다. 이 확인을 모든 관리자/다른 세션의 미완료 작업 부재 증명으로 확대하지 않는다. 실제 정리 직전에 실행 중 설치/테스트·다른 세션의 작업·대상 실경로·소유권을 재확인한다.

`ds030-work/a1/evidence/verification.json`에는 초기 실패가 남지만 `full-recheck-result.json`은 passed다. 따라서 폴더 이름이나 단일 결과만으로 전체 작업을 실패/불필요 자료로 판단하지 않았으며 재현 source와 근거는 보존 대상으로 분류했다. root checkout의 `.u1-db-*` 잔여 네 디렉터리도 11월 19~22일 임시 테스트 경로로 보이나 용량이 작고, 실제 정리 시 다른 자료와의 비연결을 확인한다. `.local/notify-production-release.*`는 과거 입력 사본이므로 고유 변경·보존 근거 확인 전 삭제 후보에 넣지 않았다.

관리자 staging·보호 작업 상태의 추가 크기 확인은 비대화형 sudo에서 인증이 필요해 완료하지 못했다. 이를 빈 디렉터리로 판정하거나 관리자 정리 승인을 요청하지 않았다. 현재 확인한 사용자 소유 후보만으로도 공간 확보 가능성이 있어 보호 영역에 손대지 않는 안을 우선한다.


### 7.5 승인된 캐시 정리 결과

- 실행 시각: 2026-12-02T17:54:52+09:00
- 사용자 승인: “2순위까지 제거 고고잇”. §7.4의 1차 작업 전용 산출물과 2순위 npm 다운로드 캐시만 승인 범위로 해석했다.
- 삭제 대상: `ds030-work/a1/source/node_modules`, `ds030-work/a1/npm-cache`, `ds030-work/a1/browsers`, `~/.npm/_cacache` 네 디렉터리. 각각의 절대 실경로·비심볼릭링크·사용자 소유와 읽을 수 있는 실행 참조를 재확인한 뒤 제거했다.
- 실측 여유: 1.76GiB → 6.00GiB, 약 4.24GiB 증가 (디스크 가용 바이트 전후 차이). 재다운로드·설치 시 일부를 다시 사용하므로 다음 build 계획의 실제 최대 증가량+1GiB 조건은 계속 적용한다.
- 보존 확인: 작업 source/src·package-lock·evidence와 사용/복구 A/B manifest의 전후 SHA-256이 일치했다. 선택 릴리스 경로와 현재 웹 HTML 해시도 동일하며 `~/.npm/_npx`는 남겼다. user systemd의 API/프록시는 같은 PID로 active, NRestarts=0을 확인했다.
- 운영·복구 릴리스, DB·키·백업·권위 저장소·설정·다른 세션 자료 및 .local의 기존 Android/브라우저 개발 도구는 정리 대상으로 삼지 않았다. 서비스 재시작·build·migration은 실행하지 않았다.
- 작업별 상세 증거는 로컬 `.local/roadmap-review-20261202/cache-cleanup-20261202.json`에 기록했다. 이 로컬 기록에는 삭제 경로·용량·보존 해시와 실행 결과가 있으며 사용자 업무 내용이나 인증 비밀은 수집하지 않았다.

### 7.6 DS-032 후보 전환과 복구 준비

로그인 유지 후보는 사용 서비스가 참조하지 않는 `ds030-work/login/source/dist/server`와 `dist/web`에서 함께 검증한다. fixture 전용 `dist/persistent-web`은 제공자 fake build이므로 배포 후보에 포함하지 않는다. 이번 작업은 실제 selected 전환·서비스 재시작·프록시 reload·APK 설치를 실행하지 않는다.

Review-01 후보는 고정 Firebase SDK 내부 persistence/queue 계약에 의존한다. SDK 버전이나 lock이 바뀌면 [설치 browser SDK 계약](../tests/u1/sdk-auth-contract.test.ts)·실제 cookie 다중 탭을 다시 검증하고 [ADR-041](./decisions/ADR-041-persistent-login-coordination.md)의 지원 경계를 확인한다. 합성 transport의 설치 SDK 시험과 fake SDK의 브라우저 시험은 외부 Firebase 서비스 수용을 대신하지 않는다. 전체 coverage와 Android SDK 앱통합은 exact reviewed commit의 기존 CI gate로 별도 확인한다.

Review-02의 Android 후보는 native와 패키징한 웹 자산이 같은 인증 metadata 프로토콜을 사용해야 한다. epoch/generation/revision·status의 필수 필드가 없는 bridge는 안전한 저장 차단으로 처리하며 세대 확인 없는 요청/정리로 우회하지 않는다. APK 빌드와 웹 자산 동기화·기기 재실행은 기존 Android CI/출시 절차에서 함께 확인한다. 로컬 앱 Kotlin 컴파일 시도는 offline AGP/google-services/Kotlin plugin 준비에서 실패해 실제 앱 컴파일0건이며, 순수 JVM 성공으로 대신하지 않는다.

후속 전환 전에는 웹/API가 같은 검증 버전인지와 고정 릴리스 manifest/asset·API/proxy 실행 경로·PID·DB 대상을 대조한다. 실제 active 프록시의 config 경로를 확인하며 과거 홈 디렉터리의 Caddyfile만 읽은 지문으로 현재 config 불변을 대신하지 않는다. 기존 DS-030 전환·복구 절차와 별도 승인을 사용한다.

배포할 때 기존 브라우저 탭을 모두 닫고 새 버전으로 진입한다. 과거 탭은 새 인증 변경 조정에 참여하지 않으므로 혼재를 안전하다고 간주하지 않는다. 사용자 확인은 로그인→재방문→로그아웃→재방문이며, Android는 검증된 앱 버전으로 재실행/종료를 별도 확인한다.

이번 변경은 schema/migration을 추가하거나 기존 session expiresAt/endedAt을 재작성하지 않는다. 복구 후보에서도 기존12시간·새30일·종료 세션의 저장 값으로 검증한다. 미확인 인증 처리로 차단된 브라우저는 분리된 profile을 이용하거나 모든 관련 프로세스를 종료하고 사이트 자료를 정리하는 사용자 절차가 필요하다. 브라우저별 완전 종료·정리 절차와 실제 기기 수용은 배포 전 별도 확인 대상이다.
