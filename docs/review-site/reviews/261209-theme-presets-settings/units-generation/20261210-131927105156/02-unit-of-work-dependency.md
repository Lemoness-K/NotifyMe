---
layout: review
title: "테마 개발 단위의 의존 구조"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/units-generation/unit-of-work-dependency.md"
permalink: "/reviews/261209-theme-presets-settings/units-generation/20261210-131927105156/02-unit-of-work-dependency/"
---

# 테마 개발 단위의 의존 구조

## 범위와 단일 원본

[승인된 구성 계획](decomposition-plan.md)과 [단위 정의](unit-of-work.md)의 U1·`u1-account-themes`·kind `service`·규모 M을 유지한다. [도메인 컴포넌트](../domain-design/components.md)·[결정 색인](../domain-design/decisions.md)의 내부 소유와 참조 방향을 보존한다. 아래 YAML이 이번 intent의 단위 집합과 직접 의존 간선의 기계용 원본이다.

```yaml
units:
  - name: u1-account-themes
    kind: service
    depends_on: []
```

노드 하나·간선 없음이다. 미선언 대상·자기 의존·순환이 없고, 현재 단위의 코드나 테스트가 아직 없는 다른 새 단위를 필요로 하지 않는다. 다른 intent의 U1 또는 기존 서버/UI 모듈을 이 YAML에 별도 단위로 추가하지 않는다.

## 의존 관계도

```mermaid
flowchart TD
  U1["U1 · 계정별 네 프리셋 테마"]
```

텍스트 대체: 이번 변경은 기존 실행 앱에 포함되는 통합 단위 U1 하나다. 새 단위 간 호출·빌드·테스트 의존 간선은 없다. Mermaid는 선언 노드·따옴표·fence를 대조했으며 이 관계도에 간선은 없다. 실제 렌더러 검증 결과로 확대하지 않는다.

## 기존 경로와 내부 통합 지점

| 통합 지점 | 소유와 검증 경계 |
|---|---|
| 기존 본인 설정 조회·수정 | 인증된 본인 설정·revision·멱등성·부분 수정과 오류를 U1의 서버/UI에서 함께 연결한다. 정확한 필드·값·호환·오류 계약은 후속 계약 설계다. |
| 순수 식별 정의와 UI 표현 | 서버 validator/catalog와 UI가 같은 순수 프리셋 식별 원천을 사용한다. 서버가 CSS·DOM·React를 가져오지 않는 참조 경계를 후속 계약·기능 설계에서 검증한다. |
| 서버 원본과 화면 상태 | 서버 USER 설정, UI 확인값, 현재 폼 임시 선택, 진행 중 요청을 구별한다. 로그인·재조회·계정/폼 전환에서 적용 권한과 보존 범위를 검증한다. |
| 기존 저장과 migration | 논리 UserSettings 및 실제 User.settingsRevision·User.timeZone·기존 locale를 보존한다. 실제 DB 변경·업그레이드·구버전 복구 방법은 후속 설계·임시 migration 검증에 연결한다. |
| 기존 업무 화면 | 상태/버튼 구분·D-118 삭제 확인·기존 등록/완료를 보존하고 네 테마의 실제 공유 UI 회귀를 같은 단위에서 확인한다. |

이 지점들은 U1 내부 또는 기존 앱과의 연결이다. 새로운 단위 간 HTTP·이벤트·공유 DB 경계를 추가하지 않는다. Firebase·SQLite·React·기존 인증은 기존 저장소의 실행/검증 의존성이며 새 개발 단위가 아니다. 기준 상태와 U1의 변경을 격리 작업본에서 조립해 실제 HTTP·임시 SQLite·UI의 연결된 결과를 확인해야 한다.

기존 기준 상태는 [고정 소스 선별과 manifest](unit-of-work.md#격리-검증의-기준-소스)로 정한다. 공유 checkout의 HEAD나 미커밋 전체를 자동으로 검증 기준으로 삼지 않는다. 이 기준 선정과 소스 조립은 후속 구현 준비이며 현재 단계에서 실행하지 않는다.

## 병렬성·첫 통합 결과·순서의 구분

단위 집합이 하나이므로 병렬 실행 가능한 새 단위 묶음은 없다. U1 안의 독립 조사나 검토는 파일 소유를 나눌 수 있지만, 이를 서로 의존하지 않는 구현 단위로 표기하지 않는다. 다른 작업자의 미완료 변경을 빌드·테스트의 숨은 선행 조건으로 삼지 않는다.

현재 classic의 `skeleton: off`를 유지한다. 별도 skeleton 의식을 켜거나 초기 설계 검토를 실제 통합 성공으로 취급하지 않는다. U1 자체는 합성 사용자 선택→실제 HTTP/임시 SQLite 저장→재조회 적용과 실패·계정 분리를 함께 검사할 수 있는 통합 결과여야 한다.

이 문서는 의존 관계만 정의한다. 추천 구현·출시 순서·중요 경로·검증 명령 선택은 Delivery Planning의 후속이다. 현재는 단위 구성 문서 검사이며 실제 빌드·제품 통합·운영 배포가 완료됐다는 뜻이 아니다.
