---
layout: review
title: "테마 기능의 사용자"
source_path: "aidlc/spaces/default/intents/261209-theme-presets-settings/inception/user-stories/personas.md"
permalink: "/reviews/261209-theme-presets-settings/user-stories/20261209-102241998093/02-personas/"
---

# 테마 기능의 사용자

## 주 사용자: 자신의 표시 선호를 관리하는 로그인 사용자

- **역할:** 본인 계정의 표시 선호를 선택하는 사람. 가구 업무에서는 요청자나 담당자일 수 있으며 테마 권한은 ADMIN 역할이 아니라 본인 USER 설정 소유에서 나온다.
- **목표:** 읽기 편하고 선호하는 화면을 선택하고, 같은 계정의 앱·웹에 다시 접속해도 저장한 선호를 사용하며, 테마 변경 때문에 기존 업무 조작을 잃지 않는다.
- **불편:** 현재 화면은 담백하지만 단조롭다(D-120). 사용자별 테마 선택·저장은 아직 없다. 상태와 실행·위험 동작의 구별은 기존 개선에서 얻은 가치이므로 유지해야 한다.
- **사용 맥락:** Android가 주 사용처이고 웹 조회도 유지한다(D-101). UI는 공유 웹 화면이며 Android OS 알림·시작 화면은 이번 기능과 별개다.
- **사용 빈도·숙련도:** 개별 빈도·기술 숙련도는 확인하지 않았다. 특정 모델·나이·접근성 장애·가구 크기를 추정하지 않는다. 키보드·터치·반응형과 ko/en은 기존 제품 기준이다.
- **우선순위:** 현재 세 이야기의 공통 주 사용자다. 구성원 간 테마를 통일하는 관리자 persona나 미로그인 테마 저장 기능은 추가하지 않는다.

## 관계와 구분

다른 가족은 같은 유형의 독립 사용자이며 각자의 USER 값이 있다. 사용자 A의 웹·앱은 같은 저장값을 읽지만 사용자 B의 값은 바꾸지 않는다. 같은 기기의 계정 전환에서도 이전 계정의 늦은 응답을 새 계정에 적용하지 않는다. 이를 별도 ‘동기화 관리자’나 새로운 권한으로 모델링하지 않는다.

테마를 처음 설정하는 사람, 기존 값을 다시 읽는 사람, 통신 오류를 겪는 사람은 같은 persona의 상황 차이다. 오류·오프라인 상태를 별도 가상의 사용자 집단으로 만들지 않는다.

## 근거와 연결

[승인된 요구사항](../requirements-analysis/requirements.md), [제품 개요](../../../../codekb/toyproj_notify_me/business-overview.md), [컴포넌트 목록](../../../../codekb/toyproj_notify_me/component-inventory.md), [개발 실천](../practices-discovery/team-practices.md)을 따른다. 실제 결정은 D-123·D-125이며 [질문과 답변](../requirements-analysis/requirements-analysis-questions.md)에 연결된다. 이야기는 [stories.md](stories.md)의 US1.1~US1.3이다.
