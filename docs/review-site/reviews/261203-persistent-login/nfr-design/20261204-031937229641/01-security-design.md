---
layout: review
title: "로그인 유지 보안 설계"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-design/security-design.md"
permalink: "/reviews/261203-persistent-login/nfr-design/20261204-031937229641/01-security-design/"
---

# 로그인 유지 보안 설계

## Sources

[승인 보안 기준](../nfr-requirements/security-requirements.md), [기능 흐름](../functional-design/functional-spec.md), [Q-085의 위임에 따른 선택](nfr-design-questions.md)을 따른다. 대응: NFR1.1/1.2, NFR2.1/2.2/2.3. 아래는 구체 설계이며 구현·실기기 검증 결과가 아니다.

## 신원과30일 세션

기존 Firebase bearer와 HttpOnly opaque cookie의 issuer/subject/authTime 대조·활성 사용자·가구/역할 인가를 유지한다. `src/server/auth.ts`의 일반 발급 상수를30×24시간으로 바꾸고 발급 기준 시각을 한 번 캡처한다. 최초 관리자 확정도 같은 발급 경계를 사용한다. 기존 DB expiresAt/endedAt은 재작성하지 않는다. 후보10분·challenge5분·최근 proof 검사는 별개다. `/me` 복원은 세션을 생성·연장하지 않는다. 현재 모델에 필요한 속성이 이미 있으므로 새 DB 테이블 없이 시작하며 실제 migration 차이가 생기면 구현 전에 호환 검토한다.

## 웹 SDK와 초기 복원

`src/web/client.ts`에 한 Firebase 초기화 경계를 둔다. 기존 `getAuth` 인스턴스를 재사용하고 `setPersistence(auth, browserLocalPersistence)` 완료와 `authStateReady()`를 기다린 뒤 현재 사용자를 판정한다. `openSession`의 무조건 inMemory 선택을 이 경계로 통합한다. 원문 자격을 직접 localStorage에 넣지 않는다. SDK가 인증 저장을 소유하며 앱이 저장하는 것은 아래의 비밀 없는 종료/작업 표식뿐이다.

일반 시작은 종료 표식·저장 역량·SDK 초기 상태를 확인한 뒤 캡처한 사용자로 token을 얻어 `/me`를 검증한다. 성공 시에만 업무를 표시한다. 사용자/시도 변경 시 결과를 버린다. SDK 저장 실패는 자동 복원을 차단하고 제한 안내와 수동 로그인 화면을 제공한다. 수동 로그인도 안전한 cookie 변경의 전제 조건이 충족돼야 발급하며, 저장이 제한되면 장기 유지 성공을 표시하지 않는다. 제공자 persistence만 실패하고 아래 조정 저장/잠금은 가능하면 명시 로그인에 한해 SDK inMemory 대체를 허용한다. 이를30일 기기 저장으로 안내하지 않는다.

## 같은 출처의 인증 변경 직렬화

Web Locks의 고정 원본별 exclusive lock으로 challenge 발급→명시 Google 증명→일반/후보 발급→최초 확정/취소와 서버 로그아웃의 cookie 변경을 직렬화한다. Google 사용자 입력 대기4분은 복원15초 예산과 다르다. 단순 Promise mutex·BroadcastChannel만으로 탭 간 순서를 보장하지 않는다. `steal`로 잠금을 빼앗지 않는다.

잠금 안에서 첫 cookie 변경 전에 localStorage에 비밀 없는 작업 기록 `{version, operationId, kind}`를 쓰고 읽어 확인한다. 이 기록에는 token·cookie·계정/가구 식별자·proof를 넣지 않는다. 지원 여부나 기록의 안전한 저장을 확인할 수 없으면 잠금 없는 발급으로 우회하지 않는다. 기록은 한 작업만 소유하며 모든 관련 경로가 같은 조정자를 사용한다. 다른 탭은 작업 중 보호 화면과 새 인증 변경을 대기시키고 완료 신호 뒤 자체 `/me`를 검증한다.

fetch가 실제 HTTP 응답 headers를 수신해 cookie 부작용이 처리되는 경계를 지난 뒤에만 해당 작업의 기록을 정리한다. HTTP 오류 status도 headers 수신과 업무 성공을 구분한다. body JSON 파싱 실패가 cookie 적용 전이라는 뜻은 아니다. headers 수신 전 네트워크 오류·중단·탭 종료는 UNCERTAIN이다. UI15초 deadline은 화면을 오류/재시도로 바꾸지만 cookie 변경 작업의 잠금/기록을 안전하게 끝난 것으로 처리하지 않는다. API 계층에 headers 수신 결과를 오류 본문 파싱과 별도로 식별할 수 있는 경계를 둔다.

Web Lock이 다시 잡혀도 이전 작업 기록이 남아 있으면 새 발급을 차단한다. document 종료 시 잠금이 해제될 수 있으므로 잠금 재획득은 이전 응답의 안전한 종료 증거가 아니다. 원래 소유자가 응답 경계와 종료를 확인한 경우만 기록을 정리한다. 소유자가 사라진 미확인 기록을 timeout·시간 경과·새 시도 번호로 자동 해제하지 않는다. 세션의 `/me` 성공만으로 옛 cookie 응답이 앞으로 오지 않는다고 판정하지 않는다.

소유자를 잃은 미확인 작업은 현재 프로필에서 자동 복구하지 않는다. 즉시 사용이 필요하면 별도 브라우저의 새 프로필처럼 cookie 저장소가 분리된 환경을 안내한다. 기존 프로필 복구는 모든 관련 브라우저 프로세스를 완전히 종료하고 사이트 자료를 정리한 뒤 시작하는 사용자 절차로 남기며, 앱 안에 무조건 기록을 지우는 버튼을 만들지 않는다. 브라우저별 절차는 배포 전 검증하고 검증되지 않은 단순 ‘탭 닫기’로 대체하지 않는다.

## 로그아웃은 먼저 차단하고 각각 정리

사용자 선택 즉시 메모리 세대를 무효화하고 보호 자료·대기 쓰기를 닫는다. 잠금 대기 전에 고유한 종료 의사를 별도 append-only localStorage key로 저장·재읽기한다. 각 로그아웃은 새로운 비밀 없는 ID를 사용한다. 단일 boolean을 읽고 지우는 경쟁으로 새 종료 의사를 잃지 않도록 한다.

새 명시적 로그인은 시작할 때 존재한 종료 key 집합만 캡처한다. 성공 후 그 집합만 정리하며 도중에 추가된 key는 지우지 않는다. 이후 새 key가 하나라도 남거나 현재 시도가 바뀌면 활성화하지 않는다. storage event·SDK 신원 변경 신호는 즉시 이전 자료를 닫고, 재활성화에는 현재 서버 검증을 요구한다. 표식은 새 로그인 성공 시 정리하므로 주기 쓰기를 추가하지 않는다. 저장 고갈·삭제·변조는 정상 장기 복원으로 처리하지 않는다.

서버 종료·SDK signOut·기기 종료 표시를 각각 시도하며 한 실패가 다른 정리를 생략하지 않게 한다. 서버 취소가 미확인이어도 지속적인 종료 표식 또는 제공자 자격 삭제가 확인되면 로컬 종료가 가능하다. 모든 지속 수단과 서버 종료가 실패하면 STORAGE_BLOCKED, 현재 보호 화면 차단·미완료·복구 안내다. 재시작 보장을 주장하지 않는다(D-111). ‘서버 종료 완료’는 서버 수락일 때만 표시한다.

## Android 경계

`NativeApi`·`ProtectedState`가 원문 자격을 소유하고 `CookieJar.NO_COOKIES`를 유지한다. 공유 UI의 signedIn은 힌트이며 `/me`를 통과해야 한다. 프로세스 공통 generation을 종료 선택 즉시 무효화하고 발급·저장·응답 반영 직전에 캡처한 신원/세대와 대조한다. 늦은 native 응답은 cookie를 자동 반영하지 않고 검증된 현재 시도만 보호 저장한다.

비밀 없는 종료 표식은 KeyStore 암복호화와 분리한 앱 내부 metadata 저장으로 시도한다. commit·재읽기 실패를 숨기지 않는다. `clearSession`은 보호 자격 정리 실패에도 Firebase signOut·기존 schedule/cache/geofence 정리를 각각 계속 시도하고 결과를 합산한다. 서버 종료용 이전 자격 snapshot은 메모리에만 두고 대상이 다른 새 세션에 쓰지 않는다. 원문을 영속 재시도 큐나 bridge에 반환하지 않는다. 실제 plugin 인스턴스들이 같은 generation·변경 잠금을 공유해야 한다.

## 입력·전송·운영 경계

기존 TLS·HttpOnly/Secure/SameSite·CSRF/Origin·nonce/proof·no-store·XSS 방어를 완화하지 않는다. 새 공개 인증 제공자·권한 API는 추가하지 않는다. 과거 클라이언트는 새 조정 절차를 따르지 않으므로 배포 시 모든 기존 웹 탭을 닫고 새 버전으로 진입하는 절차가 필요하다. legacy와 새 탭 혼재까지 안전하다고 주장하지 않는다. Android는 대상 앱 버전의 검증을 별도 수행한다.

## 기술 근거와 한계

[Firebase 저장과 탭 동기화](https://firebase.google.com/docs/auth/web/auth-state-persistence), [authStateReady API](https://firebase.google.com/docs/reference/js/auth.auth#authauthstateready), [Web Locks 종료 규약](https://www.w3.org/TR/web-locks/#termination-of-locks), [Fetch 표준](https://fetch.spec.whatwg.org/)을 대조했다. 이는 SDK·표준 계약 확인이며 해당 버전/실기기 성공 증거는 아니다. 승인 후 코드 계획은 실제 설치 SDK 타입과 브라우저의 headers/cookie 경계를 회귀 검증해야 한다. 중요한 선택은 [ADR-041](../../../../../../../docs/decisions/ADR-041-persistent-login-coordination.md)에 기록한다.

## Assumptions & Open Questions

None.
