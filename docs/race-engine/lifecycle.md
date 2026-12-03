# Race Engine Lifecycle (`lib/race-engine/state.ts`)

The race engine is a pure, deterministic state machine (`applyEvent(state, event)`) with no I/O, enabling unit testing and deterministic replay from telemetry fixtures.

## States

| State | Entry Condition | Notes |
|---|---|---|
| `WAITING_FOR_GAME` | Initial / `operator_reset` | Clears live session only; never deletes DB history |
| `GAME_CONNECTED` | First `heartbeat` or reconnect after `DISCONNECTED` | Tracks `sessionId` and `source.simulated` |
| `RACE_DETECTED` | *(Reserved)* | Currently transitions directly to `MAPPING_REQUIRED` on `race_detected` |
| `MAPPING_REQUIRED` | `race_detected` | Operator must confirm gate-to-participant mapping |
| `READY` | `operator_confirm_mapping` | Waiting for race movement or countdown |
| `COUNTDOWN` | `operator_mark_countdown` | Operator-only (no verified game countdown signal) |
| `RUNNING` | `frame` with any runner `distance > 0` from `READY`/`COUNTDOWN` | Emits `race_started` |
| `FINISHING` | First `runner_finished` while `RUNNING` | Emits `runner_finished` per gate (idempotent) |
| `COMPLETED` | `race_ended` | Stores `reportedFinishOrder` if present (still provisional) |
| `INVALID` | `operator_invalidate` | Records reason in timeline |
| `DISCONNECTED` | `bridge_lost` | Preserves last known runner state for recovery |

## Delivery & Freshness Guarantees

- **Sequence tracking:** `seq <= lastSeq` is ignored (`duplicate_ignored` or `out_of_order_ignored`); `seq > lastSeq + 1` increments `counters.gaps`. A new `sessionId` resets `lastSeq` to `-1`.
- **Stale detection:** `tick` events mark `stale = true` if `nowMs - lastMessageAtMs > staleAfterMs` while in an active state (`READY`, `COUNTDOWN`, `RUNNING`, `FINISHING`). Next valid telemetry clears `stale` and logs `telemetry_recovered`.
- **Throttled timeline:** `position_changed` is emitted only when the sorted gate order changes, and `timeline` is bounded to `MAX_TIMELINE = 200`.
