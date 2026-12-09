---
layout: review
title: "Reverse Engineering Timestamp"
source_path: "aidlc/spaces/default/codekb/toyproj_notify_me/reverse-engineering-timestamp.md"
permalink: "/reviews/261209-theme-presets-settings/reverse-engineering/20261209-030049519029/09-reverse-engineering-timestamp/"
---

# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-09 (Asia/Seoul; 영속 시각의 제품 기준은 UTC)
- Commit: 63acbc1ebd82a58862fefd55f28f7005def0409d
- Intent: 261209-theme-presets-settings
- Repo: toyproj_notify_me (unrecorded project-root repo)
- Breadth: 사용자가 선택한 Full rescan, Standard 정적 구조·계약 분석. 이번 결과로 9개 문서를 전면 대체하는 재스캔이다.
- Snapshot source: git:025f9f825173702a090de8530d310f4f45cb607d
- Snapshot store generation: sha256:8e5b915c7fc768a36f173a70f353631c391574d645027a2d943a18bf142b91e1
- 검증 범위: 앱 구조·주요 구현·계약·테마 영향면의 static reading. test/build/application/native/production 명령 실행 없음. 깊이·미개봉 제외는 intent의 developer-scan.md에 구분했다.
- Mermaid: 단순 flowchart/sequenceDiagram의 선언·참조·edge·fence를 수동 검사했고 텍스트 대체를 제공했다. renderer 실행 없음.

## Scope of Analysis

```yaml
scope_version: 1
kind: full
intent: 261209-theme-presets-settings
fingerprint: 025f9f825173702a090de8530d310f4f45cb607d
analyzed:
  paths:
    - ./
  components:
    - Shared Web UI
    - Authentication
    - Household and Settings
    - Reminder Work
    - Installation and Notifications
    - Android Platform
    - Persistence and Recovery
    - Release Tooling
    - Verification Harness
shallow:
  paths:
    - docs/decisions/
    - docs/interviews/
    - docs/review-site/
    - android/app/src/main/res/
```
