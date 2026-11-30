# DS-030 승인된 CI 구성의 실제 실행 결과

## Sources

- 승인 입력: 50c77bc017000615892d82e66aa5449f89bfe247, 원격 master. 사용자 메시지 7742a762의 단계 승인 뒤 승인된 설정/기록만 반영했다.
- [GitHub 실행 46350800031](https://github.com/Lemoness-K/NotifyMe/actions/runs/46350800031), [verify-u1 작업](https://github.com/Lemoness-K/NotifyMe/actions/runs/46350800031/job/141623618633). gh run view의 완료 상태와 실제 작업 로그를 읽기 전용으로 확인했다.
- [승인 당시 구성 점검](../construction/ci-pipeline/ci-config.md), [검증 범위](../construction/ci-pipeline/quality-gates.md). 승인 당시 문서의 미수행 표시는 그 시점의 기록이며 본 문서가 후속 실제 실행을 연결한다.

## 실행과 결과

| 항목 | 실제 결과 |
|---|---|
| 실행 계기 | 해당 커밋 push |
| 작업 환경 | GitHub 호스팅 ubuntu-24.04, Linux x86_64, Node v24.22.3 |
| 작업 시작/완료 | 2026-11-30T04:03:18Z → 04:05:09Z |
| 전체 상태 | success |
| 새 조건/기록 | 호스팅 실행기 확인·입력/환경 기록 통과 |
| 기존 준비 | npm ci·Caddy·Chromium 준비 통과 |
| npm run verify:u1 | 04:04:21Z → 04:05:06Z, success |
| typecheck·build | verify:u1의 선행 명령 통과 |
| Vitest | 파일 35개, 테스트 244개 통과 |
| 전체 lines coverage | 86.89%, 기존 80% 기준 충족 |
| 브라우저 E2E | 5개 통과, 22.2초 |

## 적용 범위와 남은 검증

이 결과는 위 커밋의 호스팅 x64 검증이다. 개발 호스트의 미커밋 소스/화면을 임의로 편입하지 않았으며 그 상태가 통과했다는 뜻이 아니다. CI의 Node v24.22.3과 현재 사용 호스트의 v24.21.0도 구분한다. 호스팅 산출물을 ARM64 릴리스로 복사하지 않는다.

현재 사용 웹/API의 실제 적용 버전은 변경하지 않았다. 분리 복사본의 로컬 불변 검사·고정 ARM64 패키지·제어 도구·초기 A·권한/부팅·300초 리허설·실제 서비스 전환 승인은 후속 작업이다. 공유 checkout의 build·verify:u1은 실행하지 않았다.

## Assumptions & Open Questions

실행 실패나 누락 항목은 없었다. 운영 적용 준비 완료로 확대 해석하지 않는다. 다음 배포 구성과 환경 준비에서 승인된 기준과 미수행 목록을 이어받는다.
