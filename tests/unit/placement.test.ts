import { describe, expect, it } from "vitest";
import { applyEvent, initialState, type RaceSessionState } from "@/lib/race-engine/state";
import { computeProvisionalPlacement, top3 } from "@/lib/race-engine/placement";
import type { TelemetryMessage } from "@/lib/telemetry/schema";
import { SimulatedSession, gatesUpTo } from "../fixtures/simulator";

const feed = (state: RaceSessionState, message: TelemetryMessage, at = 1000) =>
  applyEvent(state, { type: "telemetry", message, receivedAtMs: at });

function runningRace(s: SimulatedSession, gates: number[]) {
  let st = feed(initialState(), s.heartbeat());
  st = feed(st, s.raceDetected(gates));
  st = applyEvent(st, { type: "operator_confirm_mapping", atMs: 1 });
  st = feed(st, s.frame(gates.map((gate, i) => ({ gate, distance: 10 + i }))));
  return st;
}

describe("provisional placement", () => {
  it("ranks runners by observed finish sequence and always stays PROVISIONAL", () => {
    const s = new SimulatedSession();
    let st = runningRace(s, [1, 2, 3]);
    st = feed(st, s.finished(3, 1));
    st = feed(st, s.finished(1, 2));
    st = feed(st, s.finished(2, 3));
    const r = computeProvisionalPlacement(st, [1, 2, 3]);
    expect(r.status).toBe("PROVISIONAL");
    expect(r.source).toBe("observed_finish_sequence");
    expect(r.placements.map((p) => p.gate)).toEqual([3, 1, 2]);
    // heuristic source must always ask for review
    expect(r.issues.some((i) => i.code === "HEURISTIC_SOURCE")).toBe(true);
    expect(r.needsReview).toBe(true);
    expect(r.blocked).toBe(false);
  });

  it("never turns a live position into a placement", () => {
    const s = new SimulatedSession();
    let st = runningRace(s, [1, 2, 3]);
    st = feed(st, s.frame([
      { gate: 1, distance: 100, curOrder: 1 },
      { gate: 2, distance: 90, curOrder: 2 },
      { gate: 3, distance: 80, curOrder: 3 },
    ]));
    const r = computeProvisionalPlacement(st, [1, 2, 3]);
    expect(r.placements).toEqual([]);
    expect(r.source).toBe("none");
    expect(r.blocked).toBe(true);
    expect(r.unplaced).toEqual([1, 2, 3]);
  });

  it("blocks when an expected runner is missing or did not finish", () => {
    const s = new SimulatedSession();
    let st = runningRace(s, [1, 2]);
    st = feed(st, s.finished(1, 1));
    const r = computeProvisionalPlacement(st, [1, 2, 5]);
    const codes = r.issues.map((i) => `${i.code}:${i.gate ?? ""}`);
    expect(codes).toContain("MISSING_RUNNER:5");
    expect(codes).toContain("NOT_FINISHED:2");
    expect(r.blocked).toBe(true);
    expect(r.placements.map((p) => p.gate)).toEqual([1]);
    expect(r.unplaced).toEqual([2, 5]);
  });

  it("flags contradictory live rank at finish", () => {
    const s = new SimulatedSession();
    let st = runningRace(s, [1, 2]);
    st = feed(st, s.finished(1, 2)); // observed first, but live rank said 2nd
    st = feed(st, s.finished(2, 1));
    const r = computeProvisionalPlacement(st, [1, 2]);
    expect(r.issues.some((i) => i.code === "ORDER_INCONSISTENT")).toBe(true);
  });

  it("prefers a complete game-reported order and flags a mismatch", () => {
    const s = new SimulatedSession();
    let st = runningRace(s, [1, 2, 3]);
    st = feed(st, s.finished(1, 1));
    st = feed(st, s.finished(2, 2));
    st = feed(st, s.finished(3, 3));
    st = feed(st, s.ended([2, 1, 3]));
    const r = computeProvisionalPlacement(st, [1, 2, 3]);
    expect(r.source).toBe("game_reported_order");
    expect(r.placements.map((p) => p.gate)).toEqual([2, 1, 3]);
    expect(r.issues.some((i) => i.code === "ORDER_MISMATCH")).toBe(true);
    expect(r.status).toBe("PROVISIONAL"); // still needs operator confirmation
  });

  it("a matching reported order needs no review but is still provisional", () => {
    const s = new SimulatedSession();
    let st = runningRace(s, [1, 2]);
    st = feed(st, s.finished(1, 1));
    st = feed(st, s.finished(2, 2));
    st = feed(st, s.ended([1, 2]));
    const r = computeProvisionalPlacement(st, [1, 2]);
    expect(r.source).toBe("game_reported_order");
    expect(r.needsReview).toBe(false);
    expect(r.status).toBe("PROVISIONAL");
  });

  it("ignores an invalid or incomplete reported order and falls back to observation", () => {
    const s = new SimulatedSession();
    let st = runningRace(s, [1, 2, 3]);
    st = feed(st, s.finished(1, 1));
    st = feed(st, s.finished(2, 2));
    st = feed(st, s.finished(3, 3));
    st = feed(st, s.ended([1, 1, 2]));
    let r = computeProvisionalPlacement(st, [1, 2, 3]);
    expect(r.issues.some((i) => i.code === "REPORTED_ORDER_INVALID")).toBe(true);
    expect(r.source).toBe("observed_finish_sequence");

    const s2 = new SimulatedSession();
    let st2 = runningRace(s2, [1, 2, 3]);
    st2 = feed(st2, s2.finished(1, 1));
    st2 = feed(st2, s2.finished(2, 2));
    st2 = feed(st2, s2.finished(3, 3));
    st2 = feed(st2, s2.ended([1, 2]));
    r = computeProvisionalPlacement(st2, [1, 2, 3]);
    expect(r.issues.some((i) => i.code === "REPORTED_ORDER_INCOMPLETE")).toBe(true);
    expect(r.source).toBe("observed_finish_sequence");
  });

  it("handles a full 18-runner race and returns the top 3", () => {
    const s = new SimulatedSession();
    const gates = gatesUpTo(18);
    let st = runningRace(s, gates);
    // gate 18 wins, then 17, then 16 ...
    [...gates].reverse().forEach((g, i) => {
      st = feed(st, s.finished(g, i + 1));
    });
    const r = computeProvisionalPlacement(st, gates);
    expect(r.placements).toHaveLength(18);
    expect(top3(r).map((p) => p.gate)).toEqual([18, 17, 16]);
    expect(r.blocked).toBe(false);
  });
});
