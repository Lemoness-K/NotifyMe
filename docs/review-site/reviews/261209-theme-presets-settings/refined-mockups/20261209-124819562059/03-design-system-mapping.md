---
layout: review
title: "테마와 기존 디자인 체계의 대응"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/refined-mockups/design-system-mapping.md"
permalink: "/reviews/261209-theme-presets-settings/refined-mockups/20261209-124819562059/03-design-system-mapping/"
---

# 테마와 기존 디자인 체계의 대응

## 근거와 리팩토링 경계

[화면 시안](mockups.md)·[상호작용](interaction-spec.md)은 [요구사항](../requirements-analysis/requirements.md), [사용자 이야기](../user-stories/stories.md), [개발 실천](../practices-discovery/team-practices.md)을 구체화한다. D-123의 색감과 D-125의 계정 소유, D-118의 위험 동작 표현을 보존한다. 공유 UI의 기존 CSS·폼·버튼·상태 배지를 활용하며 새 컴포넌트 라이브러리·글꼴·범용 테마 프레임워크는 도입하지 않는다.

제품 코드는 아직 수정하지 않았다. 기존 색상 리터럴은 의미별 CSS 변수로 옮기고 프리셋별 값만 바꾸는 작은 구조를 제안한다. 정확한 registry 위치·공개 enum·API 필드·DB 열은 계약·기능 설계에서 정한다. 아래 current/a/b/c는 합성 시안 식별자이며 최종 API enum 승인이 아니다.

## 공통 역할

| 시안 변수 | 의미·기존 UI 대응 | 보존할 동작 |
|---|---|---|
| `--page`, `--surface` | 페이지·카드/폼 바탕 | 구조·레이아웃 유지 |
| `--text`, `--muted` | 본문·보조 정보 | 의미 있는 문구는 저대비 장식색으로 내리지 않음 |
| `--line`, `--control` | 장식 구분선·조작 경계 | 장식선과 의미 있는 조작 경계를 구분 |
| `--primary`, `--on-primary`, `--primary-border`, `--primary-hover` | 주요 실행 | C에서는 어두운 글자와 별도 경계 |
| `--accent`, `--focus` | 링크/강조·키보드 포커스 | 포커스와 선택을 구분 |
| `--badge`, `--badge-text` | 상태 배지 | 비조작·색 이외 문구 |
| `--selection` | 선택 카드 바탕 | native 체크·선택 문구 병행 |
| 시안의 `--danger` 계열 | 기존 제품의 `--action-danger-*` 역할에 대응 | 기존 제품 이름·관리 마지막·아래 확인 보존 |

실제 제품은 기존 `--action-danger-*` 명명과 관련 버튼 affordance를 우선 재사용한다. 시안의 짧은 변수명을 그대로 복제해 중복 체계를 만드는 것은 목표가 아니다. 자동 보색 계산은 없다. 상태별 의미와 시각 역할을 분리하고 외부 임의 CSS를 저장하지 않는다.

## 프리셋별 후보 값

| 역할 | 현재 기본 | A | B | C |
|---|---|---|---|---|
| page | `#eef4f3` | `#f3eee5` | `#f2f5f7` | `#fff8e9` |
| surface | `#ffffff` | `#fffdf9` | `#ffffff` | `#fffefa` |
| text | `#142b29` | `#332b25` | `#233140` | `#352e23` |
| muted | `#35534f` | `#75675c` | `#5e6e7e` | `#77694d` |
| line | `#becdcb` | `#d9cec1` | `#cbd5df` | `#e0d3b5` |
| control | `#607874` | `#8f7d6c` | `#6c7e91` | `#8b7953` |
| primary | `#175948` | `#99472f` | `#28577b` | `#f3c74c` |
| on-primary | `#ffffff` | `#ffffff` | `#ffffff` | `#352e23` |
| primary-border | `#175948` | `#99472f` | `#28577b` | `#945b0a` |
| primary-hover | `#104435` | `#7b3626` | `#1c405b` | `#e0b03a` |
| accent | `#175948` | `#99472f` | `#28577b` | `#945b0a` |
| badge | `#e7efed` | `#f1e9df` | `#e8eef4` | `#fbefca` |
| badge-text | `#35534f` | `#6b5c50` | `#425a70` | `#665128` |
| selection | `#e7efed` | `#f1e9df` | `#e8eef4` | `#fff1bd` |

모든 테마의 공통 값은 focus `#4b49ad`, danger `#8e281d`, on-danger `#ffffff`, danger-hover `#6d1c14`, danger-focus `#8e281d`다. 합성 시안의 후보 색상이며 실제 제품 적용은 후속 작업이다.

## 글꼴과 간격

기존 시스템 글꼴을 사용하고 외부 배포 글꼴·아이콘 의존물을 늘리지 않는다. 본문·보조 정보·제목의 기존 위계를 유지한다. 여백은 기존 CSS 값을 우선하며 시안에서는 4/8/12/16/24/32 CSS px 단위를 사용한다. 둥근 상태 배지와 사각 버튼을 구분하고 버튼의 경계·눌림·포커스 표현을 유지한다. 44 CSS px는 이 설계의 터치 목표이며 제품 전체의 접근성 적합 선언이 아니다.

## 구현 인계

선택 폼 안의 지역 미리보기와 저장 후 전체 적용을 분리한다. 인증된 본인 설정의 읽기, 누락·미지원 값의 기본 표시를 결정하는 순수 함수, 허용값의 단일 등록과 서버 검증의 대응을 후속 설계에서 정의한다. 공유 배경·문자·폼·버튼·배지부터 역할별로 치환한다. 남은 고정 색상은 용도를 분류하고 업무 상태의 의미를 테마 때문에 변경하지 않는다.

검증은 [접근성 점검표](accessibility-checklist.md)에 분리한다. 실제 앱 화면·ko/en·API/임시 DB·기존 쓰기와 삭제·화면 이동 시 저장 응답을 구현 후 검증한다. Android 고유 UI·DIY·자동 다크모드는 포함하지 않는다.
