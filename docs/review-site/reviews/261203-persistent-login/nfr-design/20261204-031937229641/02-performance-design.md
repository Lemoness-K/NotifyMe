---
layout: review
title: "로그인 복원 시간·성능 설계"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-design/performance-design.md"
permalink: "/reviews/261203-persistent-login/nfr-design/20261204-031937229641/02-performance-design/"
---

# 로그인 복원 시간·성능 설계

대응: [NFR3.2·3.3](../nfr-requirements/performance-requirements.md).

복원 조정자는 SDK 준비 시작 시 하나의15초 절대 deadline을 만들고 token 준비·프로필 검증이 남은 예산을 공유한다. 단계별15초를 합산해 무한히 늘리지 않는다. Android도 token await와 OkHttp call이 같은 남은 시간을 사용하도록 native 경계에서 전달한다. UI timer는 background 정지 후 실행을 재개할 때 경과를 재검사한다. 수동 Google 사용자 입력4분과 기존 challenge5분은 복원 예산과 별개다.

한 클라이언트의 중복 시작은 single-flight Promise로 합친다. 시도 종료/재시작에는 generation을 바꾸고 늦은 결과를 버린다. 조회는 필요 시 취소할 수 있지만 cookie 변경은 취소를 부작용 종료로 간주하지 않는 [보안 설계](security-design.md)를 따른다. 인증 결과나 가구 자료를 새 캐시에 보존해 서버 검증을 생략하지 않는다.

기존 주요 API p95≤500ms 목표는 server elapsed로 측정하고 SDK·외부 provider·전체 UI elapsed를 별도로 보고한다. 격리 ARM64 환경에서 synthetic100건, 클라이언트1/5개, cold/warm·성공률·오류·환경을 함께 남긴다. 임시 DB·fake provider 측정은 실제 Firebase 지연의 증거가 아니다. 복원용 새 세션 쓰기·새 polling은 없으므로 새 connection pool·CDN·캐시 서버를 추가하지 않는다.

15초가 지나면 RETRYABLE/안전한 오류로 안내한다. body 파싱이나 네트워크 지연으로 HTTP 변경 결과가 불명확하면 발급을 다시 보내지 않는다. 이 문서는 성능 목표를 달성했다는 보고가 아니다.

## Assumptions & Open Questions

None.
