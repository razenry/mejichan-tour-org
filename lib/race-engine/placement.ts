import type { RaceSessionState } from "@/lib/race-engine/state";

/**
 * Provisional placement from observed race data.
 *
 * Hard rules (see docs/race-engine/placement-rules.md once written, and the telemetry report):
 *  - A live position (`curOrder`/`distance`) is NEVER a placement. Only runners observed
 *    finishing are ranked.
 *  - A game-provided `finishOrder` is accepted as the preferred source, but its validity in
 *    live races is UNRESOLVED, so the result is always PROVISIONAL and needs the operator.
 *  - Anything uncertain becomes an explicit issue instead of being silently guessed.
 */
export type PlacementSource = "game_reported_order" | "observed_finish_sequence";

export type PlacementIssueCode =
  | "MISSING_RUNNER" // expected gate never appeared in telemetry
  | "NOT_FINISHED" // runner was not observed finishing
  | "ORDER_INCONSISTENT" // observed finish sequence contradicts live rank at finish
  | "ORDER_MISMATCH" // game-reported order differs from observed finish sequence
  | "REPORTED_ORDER_INVALID" // reported order has duplicates / unknown gates
  | "REPORTED_ORDER_INCOMPLETE" // reported order does not cover all expected runners
  | "HEURISTIC_SOURCE"; // order derived from observation order, not a game result

export interface PlacementIssue {
  code: PlacementIssueCode;
  severity: "block" | "review" | "info";
  gate?: number;
  message: string;
}

export interface ProvisionalPlacement {
  gate: number;
  rank: number;
  source: PlacementSource;
}

export interface ProvisionalResult {
  status: "PROVISIONAL";
  source: PlacementSource | "none";
  placements: ProvisionalPlacement[];
  /** Expected gates that could not be ranked. */
  unplaced: number[];
  issues: PlacementIssue[];
  /** True when the operator must look at this before confirming. */
  needsReview: boolean;
  /** True when no automatic path can produce a complete ranking (manual entry required). */
  blocked: boolean;
}

function finalize(
  source: ProvisionalResult["source"],
  placements: ProvisionalPlacement[],
  unplaced: number[],
  issues: PlacementIssue[],
): ProvisionalResult {
  return {
    status: "PROVISIONAL",
    source,
    placements,
    unplaced,
    issues,
    needsReview: issues.some((i) => i.severity === "block" || i.severity === "review"),
    blocked: issues.some((i) => i.severity === "block"),
  };
}

export function top3(result: Pick<ProvisionalResult, "placements">): ProvisionalPlacement[] {
  return result.placements.filter((p) => p.rank <= 3).sort((a, b) => a.rank - b.rank);
}

export function computeProvisionalPlacement(
  state: Pick<RaceSessionState, "runners" | "reportedFinishOrder">,
  expectedGates: number[],
): ProvisionalResult {
  const issues: PlacementIssue[] = [];
  const expected = [...new Set(expectedGates)].sort((a, b) => a - b);

  for (const gate of expected) {
    if (!state.runners[gate]) {
      issues.push({
        code: "MISSING_RUNNER",
        severity: "block",
        gate,
        message: `Gate ${gate} was expected but never appeared in telemetry`,
      });
    }
  }

  // --- Observed finish sequence (always computed, used as primary or as cross-check) ---
  const finished = expected
    .map((g) => state.runners[g])
    .filter((r) => r !== undefined && r.finished && r.finishSeq !== null)
    .sort((a, b) => a.finishSeq! - b.finishSeq!);

  const observed: ProvisionalPlacement[] = finished.map((r, i) => ({
    gate: r.identity.gate,
    rank: i + 1,
    source: "observed_finish_sequence",
  }));

  let inconsistent = false;
  for (let i = 0; i < finished.length && !inconsistent; i++) {
    for (let j = i + 1; j < finished.length; j++) {
      const a = finished[i].curOrderAtFinish;
      const b = finished[j].curOrderAtFinish;
      if (a !== null && b !== null && a > b) {
        inconsistent = true;
        issues.push({
          code: "ORDER_INCONSISTENT",
          severity: "review",
          gate: finished[j].identity.gate,
          message:
            "Observed finish sequence contradicts the live rank at the moment of finish " +
            "(runners may have finished within the same telemetry frame)",
        });
        break;
      }
    }
  }

  const unfinished = expected.filter((g) => state.runners[g] && !state.runners[g].finished);
  for (const gate of unfinished) {
    issues.push({
      code: "NOT_FINISHED",
      severity: "block",
      gate,
      message: `Gate ${gate} was not observed finishing`,
    });
  }

  // --- Game-reported order (preferred when valid and complete) ---
  const reported = state.reportedFinishOrder;
  if (reported && reported.length > 0) {
    const unique = new Set(reported);
    const unknown = reported.filter((g) => !state.runners[g]);
    if (unique.size !== reported.length || unknown.length > 0) {
      issues.push({
        code: "REPORTED_ORDER_INVALID",
        severity: "review",
        message: "Game-reported finish order has duplicate or unknown gates and was ignored",
      });
    } else if (!expected.every((g) => unique.has(g))) {
      issues.push({
        code: "REPORTED_ORDER_INCOMPLETE",
        severity: "review",
        message: "Game-reported finish order does not cover every expected runner and was ignored",
      });
    } else {
      const placements: ProvisionalPlacement[] = reported
        .filter((g) => expected.includes(g))
        .map((gate, i) => ({ gate, rank: i + 1, source: "game_reported_order" as const }));

      if (
        observed.length === expected.length &&
        observed.some((o, i) => o.gate !== placements[i].gate)
      ) {
        issues.push({
          code: "ORDER_MISMATCH",
          severity: "review",
          message: "Game-reported finish order differs from the observed finish sequence",
        });
      }
      // Reported order supersedes observation problems that it fully resolves.
      const remaining = issues.filter(
        (i) => i.code !== "NOT_FINISHED" && i.code !== "ORDER_INCONSISTENT",
      );
      return finalize("game_reported_order", placements, [], remaining);
    }
  }

  // --- Fall back to the observed finish sequence ---
  if (observed.length > 0) {
    issues.push({
      code: "HEURISTIC_SOURCE",
      severity: "review",
      message: "Order is derived from the order finishes were observed, not from a game result",
    });
  }
  const placed = new Set(observed.map((o) => o.gate));
  return finalize(
    observed.length > 0 ? "observed_finish_sequence" : "none",
    observed,
    expected.filter((g) => !placed.has(g)),
    issues,
  );
}
