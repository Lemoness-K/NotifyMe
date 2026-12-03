---
layout: review
title: "로그인 유지 보안 요구사항"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-requirements/security-requirements.md"
permalink: "/reviews/261203-persistent-login/nfr-requirements/20261203-232524465169/01-security-requirements/"
---

# 로그인 유지 보안 요구사항

## Sources

원본은 [승인 NFR1·NFR2](../../inception/requirements-analysis/requirements.md)와 [기능 명세 W1~W6](../functional-design/functional-spec.md)다. 아래 하위 ID는 이 intent에서만 사용하는 상세 추적 키다. 모든 행은 Type=NFR, Origin=Derived, Status=Approved(승인된 원천의 필수 상세화)이며 단계 승인·구현 완료와 구분한다.

| ID | 요구와 합격 조건 | 근거·필연성 | 검증 방법 |
|---|---|---|---|
| NFR1.1 | 모든 보호 API에서 Firebase issuer/subject/authTime과 유효 opaque 세션, 사용자 상태·가구/역할을 검증한다. cookie만·SDK만·클라이언트 ID만·다른 계정 조합은 보호 자료를 반환하지 않는다. | NFR1, FR2/3; 복원이 기존 인가를 대체할 수 없음 | 합성 proof·임시 SQLite API에서 각 누락/불일치·회수·inactive·membership 제거를 대조 |
| NFR1.2 | 새 정상 세션 만료−발급은 정확히2,592,000,000ms이고 서버 now≥expiresAt에서 거부한다. 기존12시간·endedAt을 보존하고 자동 복원/SDK refresh의 세션 생성·만료 변경은0건이다. 후보10분·challenge5분 유지. | NFR1, FR1/5; 기간·권한 경계 | fake clock의 만료1ms 전/정각/후, 이전 세션, 조기 회수, 일반/후보 발급 API 회귀 |
| NFR2.1 | 웹 인증은 SDK 지원 저장 경계, 서버 cookie는 기존 HttpOnly/Secure/SameSite·CSRF 방어를 유지한다. 앱의 bearer/cookie는 기존 OS 보호 저장과 native 경계가 소유하며 공유 UI·URL·임의 JS 저장소로 원문을 넘기지 않는다. | NFR2, D-024/052; 자격 저장 경계 보존 | HTTP header·CSRF 거부·bridge 반환·로그/저장소를 synthetic 식별자로 검사; SDK 선택은 다음 설계에서 명시 |
| NFR2.2 | 저장 없음·읽기/쓰기 거부·손상/복호화 실패를 구분하고 불명확한 상태에서 자동 복원을 허용하지 않는다. 종료의 지속 효력을 확인하지 못하면 STORAGE_BLOCKED이고 완료를 표시하지 않는다. 종료 후 재시작에서 보호 자료 노출0건. | NFR2, FR2.3/3.2; 화면 차단만으로 종료를 보장할 수 없음 | 저장 실패 주입→종료→재시작, 제공자 정리 실패·서버 응답 유실을 조합; 안전한 복구 수단은 NFR Design에서 입증 |
| NFR2.3 | 이전 시도·계정의 늦은 성공/오류가 현재 신원·자료·cookie를 변경하지 못한다. 같은 원본의 인증 변경은 탭 간 순서가 보장돼야 하고 IN_FLIGHT/UNCERTAIN 중 새 발급은0건이다. timeout·generation 변경은 부작용 종료의 증거가 아니다. | NFR2, FR4.2, BR4.2; UI 응답 폐기만으로 cookie 경합을 막을 수 없음 | 두 탭의 발급/종료 지연·응답 역전·탭 종료/재시작·계정 전환을 실제 cookie 경계와 함께 검증 |

## 위협·데이터·범위

주요 위협은 오래된 자격의 재활성화, 가구 인가 생략, 저장 제한 시 우회, 다른 계정의 지연 응답, 장기 자격 노출이다. 민감 자료는 Firebase 자격·opaque cookie·기기 보호 자료이며 새 수집 목적·외부 분석 전송·보존 저장소는 만들지 않는다. 기존 개인정보·삭제·백업 정책을 유지하며 새로운 법적 적합성 인증을 주장하지 않는다.

XSS 등 기존 웹 공격 방어를 완화하지 않는다. ‘SDK 지원 저장’은 자격 원문을 개발자가 임의 저장해도 된다는 뜻이 아니다. Android의 물리적 저장장치 탈취·공유 기기 정책은 기존 범위를 확대하지 않는다.

## 후속 설계의 필수 증거

SDK 초기 준비와 저장 역량 판별, 서버/제공자 오류 분류, native 보호 상태 실패, 탭 간 직렬화와 중단 복구, 지속 종료 효력의 구체 수단·실패 조건을 NFR Design에서 문서화한다. 플랫폼 제약 때문에 위 합격 조건을 달성할 수 없으면 해결된 것으로 넘기지 않는다.

## Assumptions & Open Questions

None.
