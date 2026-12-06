---
layout: review
title: "로그인 유지 성능 검증"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/build-and-test/performance-test-instructions.md"
permalink: "/reviews/261203-persistent-login/build-and-test/20261206-144911754534/06-performance-test-instructions/"
---

# 로그인 유지 성능 검증

## Sources

[구현 계획](../code-generation/code-generation-plan.md), [구성요소 검증 명령](../code-generation/unit-test-instructions.md), [기존 측정과 한계](../code-generation/code-summary.md), [NFR3.2/3.3](../nfr-requirements/performance-requirements.md), [NFR5.2](../nfr-requirements/scalability-requirements.md)를 따른다.

## 합성 API와 안정 상태

독립 source에서 프로젝트 내부 TMPDIR로 `.local/persistent-login/performance.mjs`를 실행한다. 기존 임시 HTTPS·SQLite·synthetic provider harness를 사용한다. client1개/5개 각각100건,성공/오류·server/client p95·첫 요청·환경과 입력 hash를 기록한다. server p95≤500ms를 판정하며 외부 Firebase 지연이나 전체 UI 시간으로 확대하지 않는다.

같은 실행의60초 관찰에서 복원 이후 새 인증 요청/세션 생성·갱신0과 expiresAt/endedAt 불변을 기록한다. coordinator 관찰과 실제 Chromium 관찰을 구분한다. 추가 부하 도구·외부 인프라·지속 polling은 만들지 않는다. Native 실제 기기의 OS 지연·메모리·백그라운드 동작은 합성 API 결과로 대신하지 않는다.

## 시간 예산

전체 Vitest에 포함된 coordinator/provider/native budget 경계에서 복원15초·늦은 성공/오류 폐기·resume을 확인한다. 수동 Google 입력 시간과 복원 예산을 혼합하지 않는다. 기존 browser/API hook timeout을 높이지 않는다.

## Assumptions & Open Questions

None.
