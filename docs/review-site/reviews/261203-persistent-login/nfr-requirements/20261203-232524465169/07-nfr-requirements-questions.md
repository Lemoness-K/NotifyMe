---
layout: review
title: "로그인 유지 품질 기준의 결정 확인"
source_path: "aidlc/spaces/default/intents/261203-persistent-login/construction/nfr-requirements/nfr-requirements-questions.md"
permalink: "/reviews/261203-persistent-login/nfr-requirements/20261203-232524465169/07-nfr-requirements-questions/"
---

# 로그인 유지 품질 기준의 결정 확인

## Sources

기준은 [승인 요구사항](../../inception/requirements-analysis/requirements.md), [기능 명세](../functional-design/functional-spec.md), D-108의 기술 판단 위임과 D-109의 개인 기기30일 정책이다. 이 단계는 품질 목표와 검증 조건을 구체화하며 실행 결과를 보고하지 않는다.

## 기존 결정과 모호성 분석

30일은 정상 신규 발급의 정확한 경과 시간이고 자동 복원은 연장하지 않는다. 서버 미확인 종료와 로컬 종료를 구분하며, 인증 변경 부작용이 불명확하면 새 발급을 차단한다. 기존 운영·기기·가구 경계는 그대로다. 공유 기기·전역 로그아웃·가용성 계약을 추가하지 않는다.

새 기술 값은 측정된 성능이 아니라 검증 목표로 표시한다. 복원 시도15초 제한은 무한 대기를 막기 위한 기술 예산으로 제안하며 인증 변경의 종료 증거로 사용하지 않는다. 외부 인증 제공자를 포함한 실제 지연은 별도 측정한다. 저장·동시성 수단의 실현 가능성은 NFR Design에서 입증해야 한다.

## 추가 질문

None.

새 제품 결정을 요구하는 모순은 발견하지 않았다. 위 목표를 기존 플랫폼에서 충족할 수 없으면 후속 설계에서 근거와 영향 범위를 제시하고 요구를 임의로 낮추지 않는다.
