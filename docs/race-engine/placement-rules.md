# Placement & Result Rules (`lib/race-engine/placement.ts`, `lib/race-engine/results.ts`)

## 1. Provisional Placement (`computeProvisionalPlacement`)

- **Live positions are never placements:** `curOrder` and `distance` from `frame` messages are used only for live standings (`liveStandings()`). Runners without an observed finish (`runner_finished`) or valid `race_ended.finishOrder` remain unplaced and block automatic confirmation.
- **Source priority:**
  1. `game_reported_order` (`race_ended.finishOrder`): preferred when unique, valid, and covering every expected gate. Because live-race validity of `FinishOrder` is still **UNRESOLVED** in Hachimi Edge, the result remains `status: "PROVISIONAL"` and still requires operator confirmation.
  2. `observed_finish_sequence`: fallback based on `finishSeq` order, always flagged with `HEURISTIC_SOURCE` (`needsReview: true`).
- **Consistency checks:** Cross-checks `game_reported_order` against `observed_finish_sequence` (`ORDER_MISMATCH`) and checks whether `curOrderAtFinish` contradicts `finishSeq` (`ORDER_INCONSISTENT`). Missing or unfinished expected gates produce `severity: "block"` issues (`MISSING_RUNNER`, `NOT_FINISHED`).

## 2. Official Results & Auditable Corrections (`results.ts`)

- **Confirmation (`confirmResult`):** Refuses if `hasBlockingIssues` is true, if `actor` is blank, or if `order` does not match `expectedParticipantIds` exactly. Produces an immutable `OfficialResult` (`version: 1`, `status: "OFFICIAL"`).
- **Corrections (`applyCorrection`):** Requires a non-empty `actor` and `reason.trim().length >= 3`, and rejects no-op or mismatched participant sets. Never mutates or deletes the previous version—returns `version + 1` plus an append-only `PlacementCorrection` (`fromVersion`, `toVersion`, `reason`, `actor`, `atMs`, `before`, `after`).
- **Standings (`computeStandings`):** Aggregates only the **latest** `version` per `matchId`. Tie-break order: `totalPoints` -> `firsts` -> `seconds` -> `thirds`. Full ties share competition rank (`1, 1, 3`) and set `tied: true`.
