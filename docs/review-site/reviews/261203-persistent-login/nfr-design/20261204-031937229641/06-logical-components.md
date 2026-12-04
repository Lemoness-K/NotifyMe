---
layout: review
title: "로그인 복원의 논리 구성요소와 실패 경계"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-design/logical-components.md"
permalink: "/reviews/261203-persistent-login/nfr-design/20261204-031937229641/06-logical-components/"
---

# 로그인 복원의 논리 구성요소와 실패 경계

기존 공유 UI·Firebase·서버·native 경계를 확장한다. 별도 Unit/Domain Design은 맞춤 계획에서 생략됐으며 새 도메인이나 서비스 배포 단위를 만들지 않는다.

| 구성요소 | 소유·연결 | 실패 영향·격리 |
|---|---|---|
| 클라이언트 AuthCoordinator | 초기15초 deadline, local generation, 현재 신원·상태·single-flight; 공유 UI의 표시/요청 허용 판단 | 실패 시 보호 UI 비활성. 서버 권한을 대신하지 않음 |
| WebAuthAdapter | SDK 초기 준비·LOCAL 저장·token supplier·원본별 Web Lock과 작업 journal·종료 key 집합 | 같은 브라우저 profile/origin의 탭에 영향. 다른 기기/profile의 세션은 종료하지 않음 |
| NativeAuthAdapter | 프로세스 공통 세대/변경 잠금, 기존 FirebaseAuth·OkHttp·ProtectedState·독립 종료 metadata | 원문 자격은 native 내부. bridge에 상태/안전한 오류만 반환. 저장 하나의 실패가 나머지 정리를 막지 않음 |
| 기존 SessionService | issuer/subject/authTime·expiry/endedAt·사용자 상태 검증과 일반30일 발급 | 단일 Pi API/SQLite. 기존 회수·초대·최초 확정 경계 보존 |
| 기존 household/installation 서비스 | Membership/role·기기 binding/schedule/cache/geofence 정리 | 가구 소실은 해당 scope에 한정; 독립 기기 전역 종료 아님 |
| 기존 검증·운영 경로 | 독립 작업 복사본·임시 DB·fixed release·기존 로그/테스트 | 개발 산출물을 사용 서비스 경로에 쓰지 않음 |

인증 결과는 adapter→coordinator의 캡처된 신원·시도에만 전달한다. 종료 선택은 먼저 coordinator를 무효화한 뒤 지속 종료·서버 정리를 수행한다. 기존 Component 파일의 구현 분리는 코드 계획에서 실제 재사용 경계에 맞춰 정하며 범용 인증 framework를 만들지 않는다.

추적 대상 NFR1.1~NFR5.3은 각 전문 설계의 해당 해결책과 [traceability.json](traceability.json)에 연결한다. 표의 분리는 책임 경계이지 새 마이크로서비스·새 DB를 뜻하지 않는다.

## Assumptions & Open Questions

None.
