<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs. Add observations at the review step, not by editing here directly.

## Interpretations

- 2026-11-30T02:29:05Z 사용자 b1aa0f8e의 구체안 확인을 기록한 뒤 표 중심의 인프라·관측·전환 문서 3개와 상세 기준 19개 추적을 작성했다.

- 2026-11-30T01:07:25Z 승인된 복구 설계를 실제 사용자 서비스 경로·권한·Caddy admin off와 대조했다. 프록시 재시작도 최초 재시작부터의 300초 안에 포함하는 구체안을 준비한다. 현재 서비스·DB·공유 dist는 변경하지 않았다.
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs

- 2026-11-30T02:32:21Z 전환용 StartLimitBurst가 maintenance/B 기동으로 소모돼 A 복구를 막을 수 있는 경로를 보완했다. 후보/복구 준비에서 대상 unit만 한정 초기화하고, 복구는 프록시 중지→A 경로 고정→제한 초기화→앱 A 확인→프록시 A 순서로 진행한다. 원래 마감·후보/복구 시도 제한은 유지한다.

- 2026-11-30T02:29:05Z 평상시 기동/종료 제한은 유지하고 유한한 전환 상한은 임시 drop-in에만 둔다. Caddy admin off를 보존해 한정 재시작으로 적용하며 client timeout 이후 systemd job 종료 확인도 복구 예산에 포함한다.

- 2026-11-30T01:07:25Z 일반 사용자 namespace probe가 EPERM으로 실패하므로 같은 UID의 chmod만으로 릴리스 쓰기 방지를 주장하지 않는다. 관리자 소유 저장소와 한정 제어 도구를 설계하며 실제 관리자 설치·서비스 변경은 후속 승인 대상으로 둔다.
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
