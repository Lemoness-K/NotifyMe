---
layout: review
title: "DS-030 기술 유지와 검증 경계"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-requirements/tech-stack-decisions.md"
permalink: "/reviews/261127-release-build-isolation/nfr-requirements/20261129-152906786419/06-tech-stack-decisions/"
---

# DS-030 기술 유지와 검증 경계

문서 상태: 상세 운영 기준 제안. 각 행의 Status는 이 단계 승인 전 `Proposed`이며, 상위 결정의 승인 또는 실제 검증 통과와 구분한다. Type은 NFR이고, Derived는 승인된 상위 요구에서 필요한 조건을 도출했다는 뜻이다. 이 문서 작성으로 서비스·설정·데이터·공유 dist를 변경하지 않았다.

## Sources

- [상위 요구사항](../../inception/requirements-analysis/requirements.md): 이 intent의 NFR1~NFR6와 FR1~FR6. 상위 문서의 승인 이력과 현재 결정 등록부를 함께 적용한다.
- `docs/decision-register.md`: D-070(환경 분리·개발 루프), D-071(테스트 우선), D-077(systemd), D-104(DS-027 화면 수용), D-105(릴리스 분리), D-106(자동 복구와 시간 목표).
- `docs/09-feature-design-coverage-and-backlog.md`: DS-030·§8.8·§8.9. `docs/06-deployment-and-operations.md` §7의 현재 배치·제약과 §7.2의 후속 운영 기준.
- [확인된 답변](nfr-requirements-questions.md): 사용자 메시지 82f2c780의 자동 복구 선택과 60ec5e76의 요약 확인. 실제 서비스 전환 승인은 별도다.
- `aidlc/spaces/default/codekb/toyproj_notify_me/technology-stack.md`: 현재 기술 구성 참고. 현재 실행 버전의 확정 증거로 단독 사용하지 않는다.

## 기술 선택

기존 Node.js·TypeScript·NestJS·React/Vite·Prisma/SQLite·systemd/journald·Caddy·Tailscale 접근 경계·Vitest/Playwright를 유지한다. 정확한 버전은 실제 package/lockfile·실행환경을 확인해 릴리스 입력 증거에 남기며, 과거 CodeKB의 버전만으로 확정하지 않는다. 새 패키지·프레임워크·클라우드·DB 제품·Docker를 도입하지 않는다.

대안으로 공유 dist를 계속 쓰며 작업자 주의만 강화하는 방식은 build가 사용 화면을 바꾸는 문제를 해결하지 못한다. 별도 서버/컨테이너 확대는 첫 작은 결과의 범위를 늘린다. 따라서 기존 단일 호스트 안에서 검증 복사본·고정 릴리스·영속 자료의 경계를 분리하는 승인 범위를 유지한다. 실제 경로·포인터/선택 방식·권한·서비스 변경은 다음 인프라 설계에서 결정하며 아직 구현 선택이 승인됐다고 취급하지 않는다.

## 상세 기준

| ID | Type | Origin | Status | 기준·도출 근거 | 판정·검증 |
|---|---|---|---|---|---|
| NFR1.1 | NFR | User | Proposed | 사용 웹/API의 실제 실행·정적 root와 검증 복사본·산출물·임시 DB·인증·포트를 분리한다. 상위 NFR1·FR2를 상세화한다. | 실제 경로를 해석해 부모/symlink/동일 대상의 별칭까지 대조한다. 겹침·경로 이탈·권한 불확실성을 검출하면 build/검증을 시작하지 않는다. |
| NFR1.2 | NFR | User | Proposed | 별도 복사본의 build·관련 검증 전후 사용 asset hash·서비스 실행 경로·DB 대상이 불변이어야 한다. 상위 FR2.2·NFR1을 적용한다. | HTML과 참조 asset·안전한 서비스 경로·DB 대상을 같은 방법으로 비교한다. 값 변경·대상 미확인·입력 revision 혼합은 통과시키지 않는다. 운영 DB 내용의 해시를 읽어 판정하지 않는다. |
| NFR1.3 | NFR | User | Proposed | 자동 테스트는 임시 SQLite·synthetic fixture·fake 인증/외부 제공자만 사용하며 운영 대상 감지 시 중단한다. 상위 NFR1·FR2.1·D-070을 적용한다. | 잘못된 운영 DB/자격 증명 설정, 별칭 경로, 복사본별 포트 충돌의 부정 사례를 검증한다. 환경 파일 전체·운영 비밀을 복사해 테스트를 구성하지 않는다. |
| NFR5.1 | NFR | User | Proposed | 기존 TDD·전체 TypeScript 검사·관련 unit/API integration·필요 E2E와 전체 line coverage 80%를 유지한다. 상위 NFR5·D-070·D-071을 적용한다. | 잘못된 경로·불완전 후보·복구 실패·시간 경계를 잡는 테스트를 먼저 작성/검토하고 가능한 실패 확인 뒤 구현한다. 검증은 별도 복사본에서 실행하고 명령·입력·결과·미수행을 남긴다. Kotlin 변경 시 해당 JVM 검증을 추가한다. |

## 후속 설계 인계

구현·검증 명령의 실제 옵션과 릴리스 경로는 다음 설계에서 정한다. 사용 서비스가 공유 dist를 참조하는 동안 현재 checkout의 build·verify:u1은 실행하지 않는다. 산출물·DB 격리, 자동 복구·300초 목표, 로컬 관측의 검증을 배포 절차와 연결한다. 준비만 끝난 버전과 실제 적용 버전을 구분해 로드맵에 반환한다.

## Assumptions & Open Questions

기술 변경의 새 가정은 없다. 호환 가능한 이전 릴리스·필수 실행 의존 파일·권한과 실제 경로는 대조·검증이 필요하며 설계 완료/기동 성공으로 간주하지 않는다. 이 단계의 구현·제품 테스트·실제 전환은 미수행이다.
