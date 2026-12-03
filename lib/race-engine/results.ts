/**
 * Official results, manual corrections and standings. Pure functions, no I/O.
 *
 * An official result is immutable and versioned. A correction never edits a result in place:
 * it produces a NEW version plus an append-only correction record (who, when, why, before, after).
 * This replaces the destructive `deleteMany` + recreate behaviour of the current /api/results route.
 */

export interface ScoringRules {
  /** Monotonic version incremented each time the operator updates tournament point rules. */
  version?: number;
  /** Points by rank, index 0 = 1st place (supports 1..18 ranks and 0 points). */
  pointsByRank: number[];
  /** Fallback points for ranks beyond `pointsByRank.length`. */
  defaultPoints: number;
  /** Points awarded to DNF (Did Not Finish) runners when marked. */
  dnfPoints?: number;
  /** Points awarded to DQ (Disqualified) runners when marked. */
  dqPoints?: number;
}

export const DEFAULT_SCORING: ScoringRules = {
  version: 1,
  pointsByRank: [10, 7, 5, 4, 3, 2, 1],
  defaultPoints: 0,
  dnfPoints: 0,
  dqPoints: 0,
};

/** Normalize arbitrary persisted JSON into safe ScoringRules without throwing. */
export function normalizeScoringRules(raw: unknown): ScoringRules {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SCORING, pointsByRank: [...DEFAULT_SCORING.pointsByRank] };
  const obj = raw as Record<string, unknown>;
  const list = Array.isArray(obj.pointsByRank)
    ? obj.pointsByRank
        .slice(0, 18)
        .map((n) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.round(n) : 0))
    : [...DEFAULT_SCORING.pointsByRank];
  const defaultPoints =
    typeof obj.defaultPoints === "number" && Number.isFinite(obj.defaultPoints) && obj.defaultPoints >= 0
      ? Math.round(obj.defaultPoints)
      : 0;
  const dnfPoints =
    typeof obj.dnfPoints === "number" && Number.isFinite(obj.dnfPoints) && obj.dnfPoints >= 0
      ? Math.round(obj.dnfPoints)
      : 0;
  const dqPoints =
    typeof obj.dqPoints === "number" && Number.isFinite(obj.dqPoints) && obj.dqPoints >= 0
      ? Math.round(obj.dqPoints)
      : 0;
  const version =
    typeof obj.version === "number" && Number.isInteger(obj.version) && obj.version >= 1
      ? obj.version
      : 1;
  return {
    version,
    pointsByRank: list.length > 0 ? list : [...DEFAULT_SCORING.pointsByRank],
    defaultPoints,
    dnfPoints,
    dqPoints,
  };
}

export function pointsFor(
  rank: number,
  rules: ScoringRules = DEFAULT_SCORING,
  status: "finished" | "dnf" | "dq" = "finished",
): number {
  if (status === "dnf") return rules.dnfPoints ?? 0;
  if (status === "dq") return rules.dqPoints ?? 0;
  if (!Number.isInteger(rank) || rank < 1) return 0;
  return rules.pointsByRank[rank - 1] ?? rules.defaultPoints;
}

export interface OfficialPlacement {
  participantId: string;
  rank: number;
  points: number;
}

export type ResultOrigin = "telemetry_confirmed" | "manual";

export interface OfficialResult {
  matchId: string;
  version: number;
  status: "OFFICIAL";
  origin: ResultOrigin;
  placements: OfficialPlacement[];
  confirmedBy: string;
  confirmedAtMs: number;
  /** Immutable snapshot of the point rules applied when this version was confirmed. */
  appliedScoringSnapshot?: ScoringRules;
}

export interface PlacementCorrection {
  matchId: string;
  fromVersion: number;
  toVersion: number;
  reason: string;
  actor: string;
  atMs: number;
  before: OfficialPlacement[];
  after: OfficialPlacement[];
}

export type Outcome<T> = { ok: true; value: T } | { ok: false; error: string };

function validateOrder(order: string[]): string | null {
  if (order.length === 0) return "order is empty";
  if (new Set(order).size !== order.length) return "order contains a duplicate participant";
  if (order.some((id) => !id)) return "order contains an empty participant id";
  return null;
}

function toPlacements(order: string[], rules: ScoringRules): OfficialPlacement[] {
  return order.map((participantId, i) => ({
    participantId,
    rank: i + 1,
    points: pointsFor(i + 1, rules),
  }));
}

export function confirmResult(input: {
  matchId: string;
  /** Participant ids, first place first. Gate -> participant mapping happens before this call. */
  order: string[];
  expectedParticipantIds: string[];
  origin: ResultOrigin;
  actor: string;
  atMs: number;
  rules?: ScoringRules;
  /** Provisional result still has blocking issues (e.g. a runner not observed finishing). */
  hasBlockingIssues?: boolean;
}): Outcome<OfficialResult> {
  const bad = validateOrder(input.order);
  if (bad) return { ok: false, error: bad };
  if (!input.actor.trim()) return { ok: false, error: "actor is required" };
  if (input.hasBlockingIssues) {
    return { ok: false, error: "result has blocking issues; resolve them or enter placements manually" };
  }
  const expected = new Set(input.expectedParticipantIds);
  if (input.order.length !== expected.size || input.order.some((id) => !expected.has(id))) {
    return { ok: false, error: "order must contain exactly the expected participants" };
  }
  const appliedRules = normalizeScoringRules(input.rules ?? DEFAULT_SCORING);
  return {
    ok: true,
    value: {
      matchId: input.matchId,
      version: 1,
      status: "OFFICIAL",
      origin: input.origin,
      placements: toPlacements(input.order, appliedRules),
      confirmedBy: input.actor.trim(),
      confirmedAtMs: input.atMs,
      appliedScoringSnapshot: appliedRules,
    },
  };
}

export function applyCorrection(
  current: OfficialResult,
  newOrder: string[],
  meta: { reason: string; actor: string; atMs: number; rules?: ScoringRules },
): Outcome<{ result: OfficialResult; correction: PlacementCorrection }> {
  const reason = meta.reason.trim();
  if (reason.length < 3) return { ok: false, error: "a correction reason is required" };
  if (!meta.actor.trim()) return { ok: false, error: "actor is required" };

  const bad = validateOrder(newOrder);
  if (bad) return { ok: false, error: bad };

  const currentIds = current.placements.map((p) => p.participantId);
  const sameSet =
    newOrder.length === currentIds.length && newOrder.every((id) => currentIds.includes(id));
  if (!sameSet) {
    return { ok: false, error: "correction must reorder the same participants as the current result" };
  }
  if (newOrder.every((id, i) => id === currentIds[i])) {
    return { ok: false, error: "correction does not change any placement" };
  }

  const appliedRules = normalizeScoringRules(meta.rules ?? current.appliedScoringSnapshot ?? DEFAULT_SCORING);
  const after = toPlacements(newOrder, appliedRules);
  const next: OfficialResult = {
    ...current,
    version: current.version + 1,
    placements: after,
    confirmedBy: meta.actor.trim(),
    confirmedAtMs: meta.atMs,
    appliedScoringSnapshot: appliedRules,
  };
  return {
    ok: true,
    value: {
      result: next,
      correction: {
        matchId: current.matchId,
        fromVersion: current.version,
        toVersion: next.version,
        reason,
        actor: meta.actor.trim(),
        atMs: meta.atMs,
        before: current.placements,
        after,
      },
    },
  };
}

export interface StandingRow {
  entityId: string;
  rank: number;
  totalPoints: number;
  firsts: number;
  seconds: number;
  thirds: number;
  matches: number;
  /** True when another entity is level on every tie-break criterion. */
  tied: boolean;
}

/**
 * Standings over the LATEST version of each match result.
 * Tie-break: total points, then number of 1st, 2nd, 3rd places. Full ties share a rank
 * (competition ranking: 1, 1, 3) and are flagged `tied` so the operator can decide.
 */
export function computeStandings(
  results: OfficialResult[],
  entityOf: (participantId: string) => string,
): StandingRow[] {
  const latest = new Map<string, OfficialResult>();
  for (const r of results) {
    const prev = latest.get(r.matchId);
    if (!prev || r.version > prev.version) latest.set(r.matchId, r);
  }

  const rows = new Map<string, Omit<StandingRow, "rank" | "tied">>();
  for (const result of latest.values()) {
    const counted = new Set<string>();
    for (const p of result.placements) {
      const entityId = entityOf(p.participantId);
      const row = rows.get(entityId) ?? {
        entityId,
        totalPoints: 0,
        firsts: 0,
        seconds: 0,
        thirds: 0,
        matches: 0,
      };
      row.totalPoints += p.points;
      if (p.rank === 1) row.firsts += 1;
      if (p.rank === 2) row.seconds += 1;
      if (p.rank === 3) row.thirds += 1;
      if (!counted.has(entityId)) {
        row.matches += 1;
        counted.add(entityId);
      }
      rows.set(entityId, row);
    }
  }

  const sorted = [...rows.values()].sort(
    (a, b) =>
      b.totalPoints - a.totalPoints ||
      b.firsts - a.firsts ||
      b.seconds - a.seconds ||
      b.thirds - a.thirds ||
      a.entityId.localeCompare(b.entityId),
  );

  const key = (r: Omit<StandingRow, "rank" | "tied">) =>
    `${r.totalPoints}|${r.firsts}|${r.seconds}|${r.thirds}`;
  const out: StandingRow[] = [];
  sorted.forEach((row, i) => {
    const prev = out[i - 1];
    const sameAsPrev = prev && key(prev) === key(row);
    out.push({ ...row, rank: sameAsPrev ? prev.rank : i + 1, tied: false });
    if (sameAsPrev) {
      out[i].tied = true;
      prev.tied = true;
    }
  });
  return out;
}
