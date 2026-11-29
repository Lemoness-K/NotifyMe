---
layout: review
title: "DS-030 보안과 실사용 자료 분리 기준"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-requirements/security-requirements.md"
permalink: "/reviews/261127-release-build-isolation/nfr-requirements/20261129-152906786419/02-security-requirements/"
---

# DS-030 보안과 실사용 자료 분리 기준

문서 상태: 상세 운영 기준 제안. 각 행의 Status는 이 단계 승인 전 `Proposed`이며, 상위 결정의 승인 또는 실제 검증 통과와 구분한다. Type은 NFR이고, Derived는 승인된 상위 요구에서 필요한 조건을 도출했다는 뜻이다. 이 문서 작성으로 서비스·설정·데이터·공유 dist를 변경하지 않았다.

## Sources

- [상위 요구사항](../../inception/requirements-analysis/requirements.md): 이 intent의 NFR1~NFR6와 FR1~FR6. 상위 문서의 승인 이력과 현재 결정 등록부를 함께 적용한다.
- `docs/decision-register.md`: D-070(환경 분리·개발 루프), D-071(테스트 우선), D-077(systemd), D-104(DS-027 화면 수용), D-105(릴리스 분리), D-106(자동 복구와 시간 목표).
- `docs/09-feature-design-coverage-and-backlog.md`: DS-030·§8.8·§8.9. `docs/06-deployment-and-operations.md` §7의 현재 배치·제약과 §7.2의 후속 운영 기준.
- [확인된 답변](nfr-requirements-questions.md): 사용자 메시지 82f2c780의 자동 복구 선택과 60ec5e76의 요약 확인. 실제 서비스 전환 승인은 별도다.
- `aidlc/spaces/default/codekb/toyproj_notify_me/technology-stack.md`: 현재 기술 구성 참고. 현재 실행 버전의 확정 증거로 단독 사용하지 않는다.

## 보호 대상과 위협

보호 대상은 기존 SQLite·계정·인증 설정·키·권위 볼륨·백업과 DS-027을 포함한 사용 릴리스다. 주요 실패는 작업 복사본이 사용 경로로 귀착하는 경우, 비밀·DB를 묶어 배포하는 경우, 필요 이상 권한 부여, 로그·검토 문서 노출, 잘못된 상태 확인으로 배포 성공을 주장하는 경우다. 새 인증·권한 모델이나 공개 포트는 추가하지 않는다.

## 상세 기준

| ID | Type | Origin | Status | 기준·도출 근거 | 판정·검증 |
|---|---|---|---|---|---|
| NFR3.1 | NFR | User | Proposed | 릴리스·검증 복사본·테스트 fixture에 운영 DB·계정 자료·키·비밀·백업을 포함하지 않는다. 상위 NFR3과 FR3.3, 사용자 보존 조건을 적용한다. | 필요한 실행 산출물만 선택하는 목록을 설계하고 경로 이탈·symlink·hardlink·예상 밖 파일을 점검한다. synthetic 비밀/DB 혼입, 상위 경로 탈출, 누락된 실행 의존성 사례에서 준비가 실패하거나 안전하게 제외되며 현재 릴리스는 유지돼야 한다. 비밀 내용 자체를 출력해 검사하지 않는다. |
| NFR3.2 | NFR | Derived | Proposed | 런타임 비밀·영속 자료는 기존 보호 위치와 접근 권한으로 유지하고, 검증 환경은 그 자격 증명을 읽거나 요구하지 않는다. 상위 NFR2·NFR3의 보존·분리를 충족하려면 릴리스 경로 변경이 권한 확대를 일으켜서는 안 된다. | 실제 설정안의 소유자·그룹·읽기/쓰기 권한·서비스 사용자를 대조하고 synthetic 권한 거부 사례를 검증한다. 무관한 전역 설정·권한을 바꾸지 않으며 후보가 권한을 필요로 하면 범위와 이유를 전환 계획에 명시한다. |
| NFR3.3 | NFR | Derived | Proposed | 상태 확인·오류·게시 문서에는 비밀·정확한 개인정보·DB 내용이 없어야 하고 로컬 헬스체크를 외부에 새로 노출하지 않는다. 상위 NFR3 및 D-077을 유지하는 조건이다. | 검증에는 임시 DB와 fake 인증을 쓰고, 운영 증거에는 경로·해시·버전·안전한 상태만 기록한다. 민감값이 섞인 synthetic 오류를 주입해 마스킹/제외를 확인한다. Caddy·Tailscale의 기존 접근 경계와 로컬 헬스체크 비공개를 대조한다. |

## 복구 확인과 개인정보 경계

자동 확인은 프로세스·로컬 헬스·선택 릴리스·웹/API 정합과 영속 대상 연결 상태의 확인이다. 실사용 업무를 생성·수정하거나 실제 계정으로 자동 테스트하는 행위는 포함하지 않는다. 기존 로그인·목록·DS-027 화면의 확인은 승인된 전환 후 사용자 확인으로 구분한다. 상태 확인 방법과 반환할 안전한 정보는 다음 설계에서 고정한다.

## Assumptions & Open Questions

새로운 개인정보 제공·외부 사업자·공개 네트워크 확대는 없다. 실제 권한·복사 목록·안전한 확인 명령은 인프라/배포 설계에서 구체화하며, 실제 비밀이나 DB 내용의 열람으로 대체하지 않는다. 보안·전환 검증은 미수행이다.
