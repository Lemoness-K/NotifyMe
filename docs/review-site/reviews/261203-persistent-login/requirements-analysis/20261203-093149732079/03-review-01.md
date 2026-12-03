---
layout: review
title: "Review 01"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/inception/requirements-analysis/reviews/review-01.md"
permalink: "/reviews/261203-persistent-login/requirements-analysis/20261203-093149732079/03-review-01/"
---

## Review

**Verdict:** READY
**Reviewer:** aidlc-product-lead-agent
**Date:** 2026-12-03T09:26:43Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261203-persistent-login/inception/requirements-analysis/requirements.md > FR1.1·FR1.2; docs/01-product-requirements.md > PR-AC-073 | 새 일반 세션을 발급 시각부터 ‘30×24시간 이내’ 또는 ‘최대30일’로만 정의해 정상 상황의 실제 수명이 정해지지 않았다. 현재12시간을 그대로 발급해도 이 상한과 만료 전/정확히/후 테스트를 모두 만족할 수 있으므로, 선택한30일 개선을 구현했는지 QA가 구별하기 어렵다. | 정상적인 새 명시적 로그인에서는 `expiresAt = issuedAt + 30×24시간`임을 요구사항과 제품 수용 기준에 명시하고, 발급 시각과 만료 시각의 차이가 정확히30일인지 검증한다. 로그아웃·권한 회수·저장 삭제·외부 신원 무효화에 의한 조기 종료와 기존12시간 세션의 호환은 별도 예외로 유지한다. | New |

### 검토 근거

- D-109의 개인 기기 웹·Android 최대30일 선택과 조기 로그아웃/회수, D-099의 최초 관리자 후보10분을 요구사항 및 기존 답변표와 대조했다. 위젯·공유 모니터·전체 기기 세션 UI는 제외돼 있다.
- 웹 자동 복원 부재·기존 서버12시간·Android 보호 저장 복원 시도라는 승인된 분석과 연결된다. 신원/가구 검증, 복원 중 로그아웃·계정 전환, 늦은 응답,401과 일시 장애, 초대·최초 설정 보존에 구체적인 시험 사례가 있다.
- `python3 .local/roadmap-review-20261203/check-login-requirements.py`를 실행해 `PASS: 23 FR/NFR ids, provenance metadata, 5 canonical criteria/trace rows, new links and fences`를 확인했다. 5개 기능 그룹·13개 하위 기능·5개 비기능 키가 traceability 목록과 일치하고 각 항목의 Type·Origin·Status·출처/도출 근거와 검증 연결을 확인했다.
- 앱 build·제품 테스트·운영 접근은 실행하지 않았다. 현재 요구사항의 검증 계획을 실행 통과로 간주하지 않는다.

### Summary

로그인 유지의 범위·실패 경계·보안·기존 온보딩 보존은 다음 설계 단계로 넘길 수 있다. 정상 새 세션의 수명을 정확히30일로 명시하는 위 한 건은 기존12시간 구현이 새 수용 기준을 통과하지 않도록 정리할 필요가 있다.
