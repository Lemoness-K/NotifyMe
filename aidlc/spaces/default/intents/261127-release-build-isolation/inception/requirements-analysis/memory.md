<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
- 2026-11-28T03:02:08Z — 사용자의 실제 요청 원문은 앞 단계 evidence.md에 보존했다. project-description에는 제목만 있으므로 DS-030·§8.8·§8.9와 실제 요청·승인된 작업 방식을 요구사항 근거로 함께 기록한다.
- 2026-11-28T03:02:08Z — 요구사항은 기존 데이터·주소·DS-027 보존, 격리 build 검증, 고정 릴리스·명시적 전환·복구와 결과 반환으로 한정한다. 경로·권한·중단 허용 시간·복구 목표의 구체값은 후속 NFR·인프라 설계에서 확정하고 전환 전까지 열린 조건으로 유지한다.
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
- 2026-11-28T03:02:08Z — 백로그 직접 입력이 200000자 한도를 넘었다. 사용자의 DocumentKB 처리 승인과 통상적 읽기 방식 변경 위임을 받아 원문 사본을 등록했다. 추출이 잘렸음을 확인하고 대상 절은 보존된 사본에서 범위별로 읽어 revision을 명시한 내부 발췌를 document-input으로 처리했다. 원본 문서는 변경하지 않았다.
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
- 2026-11-28T07:56:28Z — 6개의 기능 그룹을 탐색용으로 두고 독립 판정 가능한 15개 하위 동작과 NFR 6개를 정의했다. 고정 릴리스 식별·불완전 준비·경로 별칭·실패/복구는 승인된 격리/보존 요구에서 도출했고 별도 자동 배포·데이터 이전·신규 제품 기능은 제외했다. 기존 제품 ID를 재사용하지 않고 이 intent의 27개 FR/NFR 키를 정확히 목록화했다.
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
