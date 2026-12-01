---
layout: review
title: "DS-030 전환 도구 구현·검증"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-execution/implementation-review.md"
permalink: "/reviews/261127-release-build-isolation/deployment-execution/20261201-101944185988/05-implementation-review/"
---

# DS-030 전환 도구 구현·검증

## Sources

- [실제 전환 기록](deployment-log.md), [시험 결과](smoke-test-results.md), [서비스 상태](health-check-report.md), [권한 보완](runtime-readability-and-activation.md), [부분 준비 이어가기](partial-preparation-recovery.md), [로드맵 인계](roadmap-handoff.md).
- DS-030·D-104~D-106 및 승인된 배포 구성·복구 기준을 유지한다. 이번 변경은 제품 기능 추가가 아니라 기존 승인된 전환을 안전하게 실행하기 위한 도구 결함 수정이다.

## 구현과 시험의 대응

| 변경 | 목적·검증 |
|---|---|
| deploy/ds030/lib/preparation-health.mjs | 준비 검사 HTTP 연결을 재사용하지 않고 본문을 끝까지 소비한다. 5초 제한·최대64KiB·정확한 상태 코드 판정을 둔다. 시험5개로 새 연결 사용·404의 명시적 기대값·리다이렉트/오류 응답·연결 끊김·시간 초과를 검증했다. 본문 크기 경계의 별도 시험은 없으며 무조건 재시도하거나 상태를 성공으로 바꾸지 않는다. |
| deploy/ds030/lib/systemd.mjs | root의 엄격한 umask 아래 사용자 관리자가 비밀 없는 unit 설정을 읽도록 새 디렉터리0755·파일0644를 명시한다. 기존 비공개 부모 권한·journal0600은 유지한다. FD에 고정한 O_NOFOLLOW 경로 처리와 단일 regular file/이전 해시 검증으로 symlink를 거부한다. |
| tests/ds030/runtime-readable.test.mjs | 수정 전 새 사례3개가 실패한 뒤 수정했다. 최종4개 시험은 엄격한 umask·기존 부모 권한 보존·부모 symlink·같은 내용의 파일 symlink 거부를 다룬다. |
| tests/ds030/preparation-health.test.mjs | 새 연결·정상 응답·잘못된 상태·시간 초과·연결 끊김의 판정을 검증한다. |

전체 `node --test tests/ds030/*.test.mjs` 결과는 **51/51 통과**다. 제품 코드는 이번 도구 보완에서 바꾸지 않았고 공유 dist의 build·verify:u1은 실행하지 않았다. 기본 도구 커밋73e7d2c 원격 성공은 이전42개 시험에 해당한다. 이후 수정51개를 원격 검사가 이미 확인했다고 주장하지 않는다. 현재 수정본은 단계 결과 승인 전 미커밋 상태다.

## 실제 실행 도구의 고정 근거

아래 도구의 정확한 바이트는 이 문서 옆 `source-snapshots/<파일명>.source`에 보관한다. 과거 실행을 추적하는 자료이며 현재 환경에서 그대로 재실행하라는 절차가 아니다. private 프로파일·계획·환경 파일·DB·감사 원문은 포함하지 않는다. 사람이 읽는 이 문서만 검토 페이지에 게시한다.

| 파일 | SHA-256 |
|---|---|
| prepare-approved-apps.mjs | e1319b496ac8226606e00f650d7e9dc4454bfb24b8eda6bf86195bbe220b30d0 |
| resume-approved-apps.mjs | 367954dfece9dcf21dfe764dd47a453e79a7270664e4cdcf46688a546d3e5bf8 |
| activate-initial-release.mjs | b0c30dffc968ae82c8c7f878f11026f576d96fe1a97e21bcd221010edd79731b |
| check-protected-runtime.mjs | 2bcc695c0b0e013173bc075ba1686630f8e861fe5936d4fc8ad6fb1a28526fc6 |
| check-applied-release.mjs | e9ac918372618e765099d5b3db36372a1707e3fc8a51e579454e519d209d8c3b |
| archive-user-bundles.mjs | 56bf58ee2715172a3b7683c9c086994172787282b14a62b701df83fa6b094d1f |

첫 준비 도구는 A-stage 후 EPIPE로 중단됐다. 이어가기 도구가 정확한 A 대기 상태·고정 manifest·승인을 대조한 뒤 A 게시→B 인수/게시를 완료했다. 전환 도구는 새 제어 버전 설치→실제 root 소유 미기동 unit의 사용자 관리자 읽기 증명→영구 설정→사전 검사까지 수행했다. 대상 잠금을 놓은 다음 승인된 B 작업을 시작했고, 별도 관찰은 읽기만 했다. 실제 전환·정리 성공은 root 소유 완료 결과 및 별도 읽기 전용 검사로 대조했다.

## 준비 사본 정리

사용자 소유 준비 bundle 두 개는 원본/보호 manifest 일치·모든 파일 소유권·실제 프로세스 미사용을 확인하고 manifest와 정리 기록을 보관한 뒤 제거했다. 결과는 archivedUserBundles=2, protectedReleasesRetained=2, operatingFilesChanged=false다. root 소유 사용 B·복구 A·이전 제어·원래 설정·데이터는 유지한다. root staging의 중복 인수 사본은 이번 정리에 포함하지 않았다. 정리 후 파일시스템 가용 공간은 약2.3GB(사용92%)다.

## Assumptions & Open Questions

실제 호스트 재부팅·운영 실패 유도·부하 p95는 미수행이다. 실제 서비스 성공을 모든 실패 조건의 복구 검증으로 확대하지 않는다. 사용자 로그인·기존 자료·DS-027 화면 확인과 운영 관측, 승인 후 이 세션 소유 변경 저장·원격 검사가 남아 있다.
