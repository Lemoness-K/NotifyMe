---
layout: review
title: "Notify Me 비즈니스 개요"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/business-overview.md"
permalink: "/reviews/261209-theme-presets-settings/reverse-engineering/20261209-030049519029/01-business-overview/"
---

# Notify Me 비즈니스 개요

## 목적과 사용자 가치

가족·동거인이 서로 부탁을 등록하고 누가 요청했는지, 누가 해야 하는지, 이번 회차를 처리했는지 함께 확인하는 서비스다. Raspberry Pi 단일 노드의 저비용 운영과 Android 주 사용, 브라우저의 공유 업무 조회를 전제로 한다. 기준은 `AGENT.md`, `docs/00-master-design.md`, `docs/decision-register.md`다.

## 현재 코드가 제공하는 기능

- Google/Firebase 신원 검증과 별도 서버 세션, 모바일 최초 관리자 후보 설명·동의·확정, 초대 URL 가입.
- Household/Membership별 접근 통제, 관리자 인계·구성원 제거, USER/HOUSEHOLD 설정.
- 요청자·복수 담당자를 가진 시간/장소 Reminder, 반복 규칙과 Occurrence 분리, 완료·완료 검증·건너뛰기·이력.
- 내 할 일/내가 요청한 일/가구 전체, 오늘·예정·기한 초과, 보관·복원·영구 삭제와 최종 확인.
- Android 시간 예약·지오펜스·시스템 알림, FCM 변경 신호와 인증된 재동기화. 브라우저는 업무 UI이며 native background 기능을 가정하지 않는다.
- 운영 백업 암호화·삭제 증거 재적용·복구 활성화, 고정 릴리스 전환/복구 도구.

구현 경계와 소유 파일은 [component-inventory.md](component-inventory.md), API는 [api-documentation.md](api-documentation.md)에 둔다. 이번 조사는 정적 분석이며 기능의 실행 성공이나 최신 운영 반영을 인증하지 않는다.

## 테마 작업의 승인 범위와 열린 정책

`D-123`(4개 선택형 테마)·`D-124`(별도 작업 분리)에 따라 `DS-017`(UI 기준)과 `DS-020`(테마 변경)을 연결한다. 현재 초록색 기본과 A 아이보리/벽돌색, B 흰색/잉크 블루, C 크림색/골든 옐로를 선택 가능하게 만드는 목표다. A/B/C는 `docs/designs/ds017-style-examples.html`의 합성 시안이며 제품 구현은 아니다.

`Q-079`(테마 저장 소유·동기화)는 열려 있다. 기존 USER locale 저장 기능은 재사용 후보지만 테마까지 USER 소유로 결정한 근거가 되지 않는다. 기본값 복원, 로그인 전/계정 전환/저장 실패의 표시, 설치 간 적용 시점은 다음 설계에서 구체화할 대상이다. DIY·자동 보색·시스템 다크모드·외부 의존물은 승인 범위에 자동 포함하지 않는다.

## 유지할 제품 경계

`F-SET-003`(개인 표시 설정), `F-SET-005`(설정 카탈로그), `D-019`(설정 소유), `NFR-UX-001`(반응형), `NFR-UX-002`(터치·키보드), `NFR-UX-003`(색상 외 상태 표현), `NFR-I18N-001`(locale 분리)을 관련 기준으로 보존한다. ‘액션아이템’ 용어 전환, 칸반·AI·포인트·위젯은 이 테마 구현의 확정 요구가 아니다.

`D-118`(관리 마지막 위험 삭제 버튼)은 현재 소스/미리보기의 후속이며 운영 `ui-20261208`과 구분한다. Android 실제 기기 검증 연기도 유지한다.
