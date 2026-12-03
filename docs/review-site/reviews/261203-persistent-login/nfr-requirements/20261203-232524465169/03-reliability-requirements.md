---
layout: review
title: "로그인 복원 신뢰성과 검증 요구사항"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-requirements/reliability-requirements.md"
permalink: "/reviews/261203-persistent-login/nfr-requirements/20261203-232524465169/03-reliability-requirements/"
---

# 로그인 복원 신뢰성과 검증 요구사항

원천은 [NFR3·NFR4](../../inception/requirements-analysis/requirements.md)와 [기능 명세](../functional-design/functional-spec.md)다. 아래 모든 행은 Type=NFR, Origin=Derived, Status=Approved(승인 원천 상세화)다. 제품 동작의 실패를 실제 통과로 기록하지 않는다.

| ID | 요구·합격 기준 | 확인 방법 |
|---|---|---|
| NFR3.1 | 기존 TDD, TypeScript typecheck·관련 UI/unit·임시 SQLite integration, Kotlin 변경 시 JVM 검증과 전체 line coverage≥80%를 유지한다. 30일 fake-clock·브라우저 저장·native 재실행은 서로 다른 증거다. | 먼저 의미 있는 실패를 확인하고 구현 후 관련 회귀 수행. fresh 설치와 기존 의존 복사를 구분. DS-031 전체 U1 실패1/2와 fresh npm 미확인을 인계하고 요구를 낮추지 않음 |
| NFR3.4 | 네트워크/제공자 일시 실패는 무효 자격과 구분하고 자격을 불필요하게 지우지 않는다. 시작 복원 실패는 보호 자료를 숨긴 RETRYABLE, 확정 무효는 REAUTH_REQUIRED다. 사용자가 재시도1회를 선택하면 새 검증 시도1회이며 무한 자동 재시도는0회다. | 401/503·오프라인·불명확 오류·지연 응답·중복 시작·언마운트·초대/최초 설정·상이 계정·만료 중 쓰기 matrix; 저장 성공으로 거짓 처리0건 |
| NFR4.1 | build/verify:u1은 DS-030 독립 작업 복사본에서만 수행한다. 고정 사용 릴리스의 대상·manifest/asset hash·실행 경로/PID·DB 대상은 검증 전후 동일해야 한다. 운영 연결을 감지하면 시험 중단. | synthetic fixture·임시 DB, 별도 포트/설정·예산 기록. 환경 파일 전체·DB 내용·자격 증명은 출력하지 않음 |
| NFR4.2 | 실제 서비스 전환은 대상 버전·검증 근거·웹/API 일치·복구 절차와 별도 승인이 있어야 한다. 재시작 뒤 기존 유효 세션과 저장 만료는 유지하고 종료 세션은 되살리지 않는다. 새 schema가 필요하면 마이그레이션·rollback 호환을 먼저 입증한다. | 고정 후보에서 이전12시간/신규30일/종료 상태를 합성 데이터로 전환·복구 시험. 실제 적용 후 사용자의 웹/앱 재진입·로그아웃 확인은 별도 기록 |

가용성은 기존 단일 Pi·가정망·Firebase 의존 경계를 유지하며 새 월간 SLA나 오프라인 업무 읽기 보장을 추가하지 않는다. 연결 장애 때 인증 경계를 유지하고 회복 후 사용자 재시도로 복원할 수 있어야 한다. 기존 DB·권위 볼륨·보호 키·백업·자동 부팅 정책을 보존한다. 이번 인증 변경 때문에 백업 포맷이나 사용자 데이터 보존 기간을 변경하지 않는다.

## Assumptions & Open Questions

None.
