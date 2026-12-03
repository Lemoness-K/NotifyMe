---
layout: review
title: "로그인 복원 관측과 운영 인계"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-requirements/observability-requirements.md"
permalink: "/reviews/261203-persistent-login/nfr-requirements/20261203-232524465169/05-observability-requirements/"
---

# 로그인 복원 관측과 운영 인계

원천은 [NFR5 문서·운영 안내와 NFR2 비밀 보호](../../inception/requirements-analysis/requirements.md)다. 아래 행은 Type=NFR, Origin=Derived, Status=Approved(원천 상세화)다. 기존 journald·테스트 결과·사용자 오류 안내를 활용하고 새 외부 분석/수집 서비스를 추가하지 않는다.

| ID | 요구·합격 기준 | 검증·기록 |
|---|---|---|
| NFR5.1 | 제품 수용 기준·세션 보안·설정 소유·테스트·운영 가이드·도움말·백로그를 실제 변경과 함께 갱신한다. 새 사용자 checkbox/가구 설정을 만들지 않는다. 새 구현·시험·실기기·배포의 상태를 별도 기록한다. | PR-AC-071~075와 DS-032의 구현/검증 링크 대조. 사용자는 웹 로그인→재방문→로그아웃→재방문, Android 로그인→재실행→로그아웃→재실행을 확인. DS-033은 후속 |
| NFR5.3 | 복원 시도·성공/일시 실패/재인증 필요/서버 종료 미확인/저장 차단을 구분할 수 있는 결과와 소요 시간을 시험 증거에 남긴다. 운영 로그는 기존 로그 경로와 고정 오류 분류만 사용하며 자격·cookie·제공자 원문·이메일·가구/업무 내용·정확한 위치 노출은0건이다. | 합성 비밀 문자열을 주입해 서버·UI 오류·native/bridge 로그와 URL을 검사. 예외 객체·header 전체 출력 금지. 임시 시도 번호는 상관관계용 비밀 없는 값이고 새 영속 사용자 추적 키를 만들지 않음 |

SLI는 검증된 복원 성공률(성공/유효 자격·정상 연결의 시도), 보호 검증 지연(p95), timeout·무효·저장 실패·서버 종료 미확인의 개별 건수다. 분모와 표본 환경을 명시하며 오류를 성공률에서 숨기지 않는다. 로그인 자체가 필요한 사용자와 장애를 구분하고 새 월간 가용성 보장은 만들지 않는다.

배포 후 권한 누출·로그아웃 후 재활성화·계정 자료 혼합·비밀 노출은1건이라도 출시 차단/사고 대응 대상이다. p95>500ms 또는 복원15초 초과 사례는 환경·외부 의존을 포함해 원인을 분석한다. 새로운 상시 경보·dashboard·tracing 인프라는 추가하지 않으며 기존 운영자가 확인할 명령·안전한 오류 문구를 후속 설계/가이드에 명시한다.

## Assumptions & Open Questions

None.
