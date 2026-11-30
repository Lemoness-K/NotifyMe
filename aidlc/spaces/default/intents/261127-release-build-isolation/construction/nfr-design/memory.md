<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations
- 2026-11-29T16:09:03Z — 승인된 상세 NFR 19개를 설계 입력으로 읽었다. 현재 main.ts의 상대 webRoot와 HTTP 헬스체크의 DB 확인 응답을 근거로 작업 디렉터리를 고정 릴리스에 묶고, 준비 상태를 경로·해시·응답까지 결합해 판정하는 안을 정리했다. 실제 서비스는 변경하지 않았다.
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
- 2026-11-29T16:09:03Z — 자동 복구 전체 목표 300초를 후보 90초·복구 180초·여유 30초로 배분하는 설계안을 마련했다. 구체 명령과 실제 최악 시간은 다음 설계·격리 리허설에서 확인하며, 무한 재시도나 복구 예산 소진 후의 후보 대기를 허용하지 않는다. 현재 버전의 일관된 복구 후보가 검증되기 전에는 실제 전환하지 않는다.
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
