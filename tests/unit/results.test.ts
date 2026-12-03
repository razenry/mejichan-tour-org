import { describe, expect, it } from "vitest";
import {
  DEFAULT_SCORING,
  applyCorrection,
  computeStandings,
  confirmResult,
  pointsFor,
  type OfficialResult,
} from "@/lib/race-engine/results";

const ids = ["p1", "p2", "p3", "p4"];

function official(matchId = "m1", order = ids): OfficialResult {
  const r = confirmResult({
    matchId,
    order,
    expectedParticipantIds: ids,
    origin: "telemetry_confirmed",
    actor: "operator",
    atMs: 1,
  });
  if (!r.ok) throw new Error(r.error);
  return r.value;
}

describe("confirmResult", () => {
  it("creates version 1 with points from the scoring table", () => {
    const r = official();
    expect(r.version).toBe(1);
    expect(r.status).toBe("OFFICIAL");
    expect(r.placements.map((p) => [p.participantId, p.rank, p.points])).toEqual([
      ["p1", 1, 10], ["p2", 2, 7], ["p3", 3, 5], ["p4", 4, 4],
    ]);
  });

  it("refuses blocking issues, wrong participants, duplicates and missing actor", () => {
    const base = {
      matchId: "m1", order: ids, expectedParticipantIds: ids,
      origin: "manual" as const, actor: "op", atMs: 1,
    };
    expect(confirmResult({ ...base, hasBlockingIssues: true }).ok).toBe(false);
    expect(confirmResult({ ...base, order: ["p1", "p2", "p3"] }).ok).toBe(false);
    expect(confirmResult({ ...base, order: ["p1", "p1", "p3", "p4"] }).ok).toBe(false);
    expect(confirmResult({ ...base, order: ["p1", "p2", "p3", "zz"] }).ok).toBe(false);
    expect(confirmResult({ ...base, actor: "  " }).ok).toBe(false);
  });

  it("scores beyond the table with defaultPoints", () => {
    expect(pointsFor(8, DEFAULT_SCORING)).toBe(0);
    expect(pointsFor(0)).toBe(0);
    expect(pointsFor(1.5)).toBe(0);
  });
});

describe("applyCorrection", () => {
  it("requires a reason and an actor", () => {
    const cur = official();
    expect(applyCorrection(cur, ["p2", "p1", "p3", "p4"], { reason: " ", actor: "op", atMs: 2 }).ok).toBe(false);
    expect(applyCorrection(cur, ["p2", "p1", "p3", "p4"], { reason: "wrong gate", actor: "", atMs: 2 }).ok).toBe(false);
  });

  it("rejects no-op, different participants and duplicates", () => {
    const cur = official();
    const meta = { reason: "fix", actor: "op", atMs: 2 };
    expect(applyCorrection(cur, ids, meta).ok).toBe(false);
    expect(applyCorrection(cur, ["p1", "p2", "p3", "p9"], meta).ok).toBe(false);
    expect(applyCorrection(cur, ["p1", "p1", "p3", "p4"], meta).ok).toBe(false);
  });

  it("creates a new version, keeps the old one untouched and records before/after", () => {
    const cur = official();
    const snapshot = JSON.stringify(cur);
    const out = applyCorrection(cur, ["p2", "p1", "p3", "p4"], {
      reason: "gate 1 and 2 were swapped", actor: "alice", atMs: 99,
    });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(JSON.stringify(cur)).toBe(snapshot); // original is never mutated
    expect(out.value.result.version).toBe(2);
    expect(out.value.result.placements[0]).toEqual({ participantId: "p2", rank: 1, points: 10 });
    const c = out.value.correction;
    expect([c.fromVersion, c.toVersion, c.actor, c.atMs]).toEqual([1, 2, "alice", 99]);
    expect(c.reason).toBe("gate 1 and 2 were swapped");
    expect(c.before[0].participantId).toBe("p1");
    expect(c.after[0].participantId).toBe("p2");
  });
});

describe("computeStandings", () => {
  const entity = (id: string) => (id === "p1" || id === "p2" ? "teamA" : "teamB");

  it("aggregates by entity using only the latest version of each match", () => {
    const v1 = official("m1", ["p1", "p3", "p2", "p4"]);
    const corrected = applyCorrection(v1, ["p3", "p1", "p2", "p4"], {
      reason: "fix", actor: "op", atMs: 5,
    });
    if (!corrected.ok) throw new Error(corrected.error);
    const rows = computeStandings([v1, corrected.value.result], entity);
    const a = rows.find((r) => r.entityId === "teamA")!;
    const b = rows.find((r) => r.entityId === "teamB")!;
    // latest: p3(B)=10, p1(A)=7, p2(A)=5, p4(B)=4  -> A=12, B=14
    expect([a.totalPoints, b.totalPoints]).toEqual([12, 14]);
    expect(b.rank).toBe(1);
    expect(a.rank).toBe(2);
    expect(b.firsts).toBe(1);
  });

  it("shares a rank and flags full ties", () => {
    const m1 = official("m1", ["p1", "p3", "p2", "p4"]); // A:10+5=15 B:7+4=11
    const m2 = official("m2", ["p3", "p1", "p4", "p2"]); // B:10+5=15 A:7+4=11
    const rows = computeStandings([m1, m2], entity);
    expect(rows[0].totalPoints).toBe(rows[1].totalPoints);
    // identical points but different 1st-place counts? both have one 1st -> full tie
    expect(rows.map((r) => r.rank)).toEqual([1, 1]);
    expect(rows.every((r) => r.tied)).toBe(true);
  });

  it("returns an empty table for no results", () => {
    expect(computeStandings([], entity)).toEqual([]);
  });
});
