---
layout: review
title: "DS-030 릴리스·데이터·권한 경계 설계"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/construction/nfr-design/security-design.md"
permalink: "/reviews/261127-release-build-isolation/nfr-design/20261130-005204962048/02-security-design/"
---

# DS-030 릴리스·데이터·권한 경계 설계

## Sources

- 승인된 [성능 기준](../nfr-requirements/performance-requirements.md), [보안 기준](../nfr-requirements/security-requirements.md), [운영 규모 기준](../nfr-requirements/scalability-requirements.md), [복구 기준](../nfr-requirements/reliability-requirements.md), [운영 기록 기준](../nfr-requirements/observability-requirements.md), [기술·검증 기준](../nfr-requirements/tech-stack-decisions.md).
- [사용자가 확인한 설계 요약](nfr-design-questions.md). 프로젝트 루트의 `docs/decision-register.md` D-070·D-071·D-077·D-104·D-105·D-106, `docs/09-feature-design-coverage-and-backlog.md` DS-030·§8.8·§8.9, `docs/06-deployment-and-operations.md` §7.
- 현재 구성 근거: `src/server/main.ts`, `src/server/http.ts`, `src/server/config.ts`, `package.json`, `deploy/u1/`. 예제 서비스 설정은 실제 사용 설정과 구분한다.

## 패키징과 경로 검증

NFR3.1·NFR1.1: 허용 목록으로 웹/API 산출물, 실행 의존 파일, 입력 revision·변경 범위 식별자, 도구 버전, 파일 해시 manifest만 묶는다. DB·계정·키·환경 비밀·백업·로그·다른 세션 작업은 제외한다. 입력 revision만으로 미커밋 화면을 설명하지 말고 승인된 소스 범위의 해시를 함께 기록한다. 입력 자체에 비밀이 있으면 공개 기록으로 복사하지 않는다.

외부를 가리키는 심볼릭 링크, 경로 이탈, 장치 파일, 사용 파일과 동일한 inode/하드링크, 사용 의존 디렉터리 공유를 거부한다. 패키지 관리자가 만든 내부 링크는 실제 해석 결과가 독립 릴리스 안에 남는 경우만 허용한다. 검증 전 추출 경로도 같은 제한을 적용한다. 릴리스는 서비스 계정이 수정하지 못하게 하고, 검증 완료 뒤 동일 파일시스템의 원자적 이름 변경으로 공개한다. 기존 릴리스 ID와 충돌하면 덮어쓰지 않는다. 완성 표시·manifest 검증이 없는 후보는 선택하지 않는다.

## 실행 권한과 비밀

NFR3.2: 기존 인증·TLS·쿠키·보안 헤더·외부 주소와 권한 경계를 보존한다. 실행 비밀은 기존 보호된 외부 설정에서 공급하며 번들에 넣지 않는다. 개발/테스트는 synthetic 자료와 가짜 제공자만 사용한다. 사용 DB 경로, 실제 인증/외부 제공자 설정이나 사용 포트가 들어오면 시험을 중단한다. 운영 설정을 시험용으로 읽거나 복사해서 재사용하지 않는다.

전환 작업은 대상 서비스/프록시 설정과 자기 릴리스·진행 기록만 변경할 권한을 갖는다. DB 초기화·이전·백업 복원 권한과 명령은 이 작업의 인터페이스에서 제외한다. 기존 영속 저장소·키·권위 볼륨·백업의 소유권과 모드는 바꾸지 않는다. 정확한 소유자·모드·서비스 변경 권한은 다음 인프라 설계에서 실제 사용자 서비스 기준으로 명시한다.

## 상태 확인과 기록의 보안

NFR3.3·NFR6.2: 기존 loopback /internal/health의 204/503을 사용한다. 현 구현은 DB 접근 가능성을 확인하지만 릴리스 식별 증거는 아니므로 PID·경로·해시를 추가 대조한다. Caddy의 /internal/* 외부 차단을 유지하고 새 공개 상태 경로를 만들지 않는다. 실제 사용자 로그인이나 업무 API를 자동 검증에 사용하지 않는다.

manifest·진행 기록은 서비스가 쓸 수 없는 로컬 보호 경로에 두고 원자적으로 갱신한다. UTC·경과 시간·작업 ID·릴리스 ID·오류 분류만 운영 로그에 남긴다. 환경 전체, 토큰, DB 내용, 원본 요청·응답, 개인 식별자를 기록하지 않는다. 상세 경로가 필요한 로컬 복구 자료와 공개 검토 문서를 구분한다. 기존 제품의 입력 검증·접근 통제·암호화·보안 헤더를 변경하지 않는다.

## Assumptions & Open Questions

새 외부 서비스·개인정보 수집·공개 네트워크 노출은 없다. 실제 권한·Caddy 실행 옵션·실행 비밀 경계의 재확인은 다음 단계의 적용 전제다. 통제 구현·운영 비밀 접근·실제 전환은 미수행이다.
