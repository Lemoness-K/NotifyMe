---
layout: review
title: "DS-030 운영 상태 확인과 기록 명세"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/infrastructure-design/monitoring-design.md"
permalink: "/reviews/261127-release-build-isolation/infrastructure-design/20261130-023325091854/02-monitoring-design/"
---

# DS-030 운영 상태 확인과 기록 명세

## Sources

- [성능 설계](../nfr-design/performance-design.md), [보안 설계](../nfr-design/security-design.md), [동시 작업 설계](../nfr-design/scalability-design.md), [복구 설계](../nfr-design/reliability-design.md), [운영 기록 설계](../nfr-design/observability-design.md), [구성요소](../nfr-design/logical-components.md).
- [확인한 구체안](infrastructure-design-questions.md): 사용자 메시지 b1aa0f8e의 확인과 대응하는 답변 기록을 따른다. 프로젝트 루트의 `docs/decision-register.md` D-070·D-071·D-077·D-104·D-105·D-106, `docs/06-deployment-and-operations.md` §7, `docs/09-feature-design-coverage-and-backlog.md` DS-030·§8.8·§8.9를 유지한다.
- 실제 근거: 기존 사용자 systemd 설정의 허용 속성, Caddyfile의 허용 지시어, 프로세스 실제 경로, 사용 정적 파일 해시, DB 설정의 정규화 비교, 호스트 자원과 현재 바이너리 버전을 읽기 전용으로 확인했다. 과거 CodeKB와 예제 unit을 실제 운영 설정으로 대체하지 않는다.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| 전체 전환 경과 | root 보호 journal의 boot ID·UTC·단조 T0/종료, 로컬 작업 로그 | 최초 서비스(프록시 포함) 재시작부터 정상 B 또는 복구 A 확인까지 300초 이내 | NFR4.3·NFR6.1. 재시작 순서로 사용자 영향 시간을 숨기지 않음 |
| 후보/복구 예산 | 같은 journal의 단계별 경과·남은 시간 | 후보 90초, 복구 180초, 마무리 30초. 조기 실패 즉시 복구 | 후보 기다림이 복구 시간을 소모하지 않게 함 |
| 릴리스 정합 | selected·manifest·실제 PID/cwd/실행 파일·포트 소유자·Node/Caddy 응답 해시 | 모든 항목이 기대 A 또는 B와 일치 | NFR6.2. 상태 코드 하나의 거짓 정상 방지 |
| 영속 대상 연결 | 허용 경로 정규화와 기존 로컬 /internal/health | 기존 대상과 일치, 204. DB 내용 조회/해시 없음 | NFR2.1. 다른 DB로 잘못 기동한 상태 거부 |
| 빌드 영향 | 전후 HTML/asset SHA-256·PID/기동 시각·경로·영속 참조 | 변경/미확인 0건 | NFR1.2. 개발 작업이 사용 서비스를 바꾸지 않았다는 증거 |
| 응답 시간 | 분리된 동일 synthetic 부하의 원본 시간 표본 | 기존 p95 500ms 이하, 기준/후보 동일 조건 | NFR5.2. 운영 서비스에 부하를 보내지 않음 |
| 자원 입장 | 각 작업 직전 free/df와 예상 최대 증가분, cgroup 실제 속성 | 정한 한계·디스크 1GiB 잔여 여유 충족 | NFR5.3. 부족 상태에서 빌드·게시 시작 거부 |

## Alerts

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| 사전 검사 거부 | 경로·해시·권한·공간·복구본 불충분 | 경고 | 명령 종료 결과·로컬 작업 기록. 현재 서비스 유지 |
| 후보 실패, A 복구 완료 | B 기동/정합 실패 후 A 정상 판정 완료 | 경고 | journald와 상태 명령. B 적용 성공으로 집계하지 않음 |
| 복구 실패·시간 초과 | A 정상 미확인 또는 300초 초과 | 오류 | 실패 종료 상태·journald·보호된 수동 복구 안내 |
| 외부 변경·기록 불확실 | 기대 세대/설정 해시 불일치·journal 손상 | 오류 | 추가 변경 중단·현재 관측 상태·수동 안내 |
| 정상 확정 뒤 정리 실패 | B 정상/선택 확정 후 임시 설정 제거 실패 | 경고 | 정리 필요 표시. 건강한 B를 종료하지 않음 |

새 외부 알림·메일·메신저·유료 관측 서비스는 추가하지 않는다. 로컬 실패가 자동으로 사람에게 전달됐다고 표현하지 않는다. 운영자는 기존 systemd 상태와 journald 또는 상태 명령으로 확인한다.

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| 승인된 전환의 복합 정상 확인 경과 | 새 B 또는 복구 A 확인이 300초 이내 | 각각의 전환 1회. 경계 300초는 이내, 초과·미확인은 실패 |
| 개발 작업의 사용 대상 불변 | 확인 가능한 모든 전후 항목 불변 | 각각의 분리 build/검증 작업 |
| 릴리스 정합 | 선택·실행 앱·두 정적 제공 경로·영속 참조 일치 | 확정/복구 판정 시점. 지속 가용성 100% 보장으로 일반화하지 않음 |
| 사용자 화면 수용 | DS-027 보존을 사용자 확인으로 별도 기록 | 실제 적용 승인 후 확인. synthetic 자동 통과로 대체하지 않음 |

## Logs & Tracing

| 항목 | 구체 구성 |
|---|---|
| 집계 | 기존 앱/프록시 사용자 journald + 별도 관리자 전환 작업 journald. 새 수집기/대시보드 없음 |
| 상관관계 | job ID·release ID·control ID·manifest hash·target ID·generation으로 패키징/전환/복구 연결 |
| 보호 기록 | /var/lib/notify-me-release/jobs/<job>/journal.json. 원자적 기록과 fsync, 마지막 선택/단계/마감/시도 횟수 보존 |
| 진단 시간 | UTC와 단조 T0/경과, boot ID 병기. 같은 부팅의 재개는 원래 마감 유지. 부팅 변경은 정상 boot 선택 확인과 별도 판정 |
| 출력 최소화 | 오류 분류·안전한 경로/해시·단계/결과만 기록. 환경 전체·비밀·원본 업무 요청/응답·개인 식별자 제외 |
| 기록 손실 | journal 쓰기 불능이면 새 전환 거부. 전환 중이면 이미 관측된 상태와 복구 시도 결과를 가능한 journald에 남기고 수동 대응으로 끝냄 |
| 보존 | 기존 journald 정책 유지. 릴리스/복구 증거 자동 삭제 없음. 개인 자료가 포함된 운영 로그를 공개 검토에 복사하지 않음 |

## 확인 명령과 정상 판정

아래는 후속 구현의 명령 계약이다. 제어 도구는 아직 설치되지 않았으며 이 문서 작성에서 실행하지 않았다. <control-id>/<job>/<release>는 실제 승인 자료의 고정 값으로 치환하고 자유로운 shell 입력으로 해석하지 않는다.

| 목적 | 명령 또는 확인 방식 | 합격 조건 |
|---|---|---|
| 기존 서비스 상태 | systemctl --user show notify-me.service notify-me-proxy.service --property=ActiveState,SubState,MainPID,WorkingDirectory,ExecStart,ActiveEnterTimestamp | 기대 실행 파일/경로·프로세스와 일치. 단순 active만으로 합격하지 않음 |
| 사용자 운영 로그 | journalctl --user -u notify-me.service -u notify-me-proxy.service --since <시작시각> | 필요한 범위만 로컬 확인. 공개 인계 자료는 민감값 제거 |
| 전환 작업 상태 | sudo /opt/notify-me-release/control/<control-id>/release-control status --job <job> | 실제 선택/프로세스/진행 기록을 읽어 applied·rolled-back·rejected·manual-required·not-run 구분 |
| 전환 작업 로그 | sudo journalctl -u notify-me-release-<job>.service --since <시작시각> | 작업/버전/단계/경과/실패 원인이 재구성됨 |
| 복합 확인 | sudo /opt/notify-me-release/control/<control-id>/release-control verify --job <job> --release <release> | 로컬 health 204, PID/cwd/절대 경로·포트, manifest/내용 해시, Node와 Caddy HTML/asset, 설정과 영속 참조 모두 일치 |

확인기는 로컬 loopback을 직접 조회한다. HTTPS를 쓰는 실제 API의 기존 인증서/검증 방식과 Host/SNI 조건을 보존하고 무조건 인증서 검증을 해제하지 않는다. 운영 DB 연결 확인은 기존 health 내부 동작만 사용한다. 업무 API 자동 호출·실제 로그인·새 공개 health는 없다. 실제 기기에서 기존 주소/로그인/화면을 확인하는 사용자 수용 검사는 별도다.

## 인계 결과

NFR6.3: 최종 결과는 변경 파일·입력 revision/승인 소스 해시·릴리스/control/tool 해시·실제 적용 환경/버전·검증 명령/결과·미수행·복구본과 설정 근거·DS-027 사용자 확인·잔여 작업을 담는다. 현재 단계에는 실행 결과가 없으므로 운영 적용 버전은 미적용이다. 문서 승인·패키징 완료·격리 검증·운영 전환 완료를 구분한다.

## Assumptions & Open Questions

현재 명령 계약과 지표는 구현·실측 전이다. 상태 코드/경로/시간의 거짓 성공 부정 사례와 수동 안내 명령은 격리 검증해야 한다. 실제 부팅 시험·외부 제공자 연결·사용자 화면 수용은 미수행으로 남는다.
