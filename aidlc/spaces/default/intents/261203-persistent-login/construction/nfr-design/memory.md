<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations

- 2026-12-04T01:56:18Z — 사용자 요청에 따라 탭 간 인증 변경과 전체 저장·통신 실패를 먼저 대조했다. 모든 지속 종료 수단이 실패하고 그 사실도 남길 수 없다면 재시작 뒤 무조건 차단은30일 자동 복원과 양립하지 않을 수 있어 Q-085로 경계를 확인한다. 기존 요구를 임의 완화하지 않았다.
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs

- 2026-12-04T03:18:37Z — 사용자5db7e752의 자율 판단 위임으로 Q-085의 A를 선택하고 source·제품 수용·보안·검증 기준을 명시적으로 정합화했다. 새 로그아웃 key를 과거 로그인 완료가 지우지 않도록 분리하고 미확인 cookie 변경은 시간 경과로 해제하지 않는다. 같은 프로필 복구의 사용성 비용은 ADR-041에 기록했다.
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
