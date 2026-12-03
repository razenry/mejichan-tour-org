import { describe, expect, it } from "vitest";
import { applyEvent, initialState, liveStandings, type RaceSessionState } from "@/lib/race-engine/state";
import type { TelemetryMessage } from "@/lib/telemetry/schema";
import { SimulatedSession, gatesUpTo } from "../fixtures/simulator";

const feed = (state: RaceSessionState, message: TelemetryMessage, at = 1000) =>
  applyEvent(state, { type: "telemetry", message, receivedAtMs: at });

function toReady(s: SimulatedSession, gates = gatesUpTo(3)) {
  let st = initialState();
  st = feed(st, s.heartbeat());
  st = feed(st, s.raceDetected(gates));
  st = applyEvent(st, { type: "operator_confirm_mapping", atMs: 1100 });
  return st;
}

describe("race lifecycle", () => {
  it("walks WAITING -> CONNECTED -> MAPPING_REQUIRED -> READY -> RUNNING -> FINISHING -> COMPLETED", () => {
    const s = new SimulatedSession();
    let st = initialState();
    expect(st.status).toBe("WAITING_FOR_GAME");

    st = feed(st, s.heartbeat());
    expect(st.status).toBe("GAME_CONNECTED");

    st = feed(st, s.raceDetected([1, 2, 3]));
    expect(st.status).toBe("MAPPING_REQUIRED");

    st = applyEvent(st, { type: "operator_confirm_mapping", atMs: 1100 });
    expect(st.status).toBe("READY");

    st = feed(st, s.frame([{ gate: 1, distance: 0 }]));
    expect(st.status).toBe("READY"); // nobody moved yet

    st = feed(st, s.frame([{ gate: 1, distance: 5 }, { gate: 2, distance: 4 }, { gate: 3, distance: 3 }]));
    expect(st.status).toBe("RUNNING");

    st = feed(st, s.finished(1, 1));
    expect(st.status).toBe("FINISHING");

    st = feed(st, s.ended());
    expect(st.status).toBe("COMPLETED");
  });

  it("flags simulated sources so the UI can show it", () => {
    const s = new SimulatedSession();
    const st = feed(initialState(), s.heartbeat());
    expect(st.simulated).toBe(true);
  });

  it("does not start the race before the operator confirms mapping", () => {
    const s = new SimulatedSession();
    let st = feed(initialState(), s.raceDetected([1, 2]));
    st = feed(st, s.frame([{ gate: 1, distance: 50 }]));
    expect(st.status).toBe("MAPPING_REQUIRED");
  });

  it("ignores frames for unknown gates and other races", () => {
    const s = new SimulatedSession();
    let st = toReady(s, [1, 2]);
    st = feed(st, s.frame([{ gate: 9, distance: 10 }]));
    expect(st.runners[9]).toBeUndefined();
    const other = new SimulatedSession("sim-session-1", "other-race");
    st = feed(st, { ...other.frame([{ gate: 1, distance: 99 }]), seq: st.lastSeq + 1 });
    expect(st.runners[1].frame).toBeNull();
  });

  it("COUNTDOWN is only reachable through the operator", () => {
    const s = new SimulatedSession();
    let st = toReady(s);
    st = applyEvent(st, { type: "operator_mark_countdown", atMs: 1200 });
    expect(st.status).toBe("COUNTDOWN");
    st = feed(st, s.frame([{ gate: 1, distance: 3 }]));
    expect(st.status).toBe("RUNNING");
  });

  it("supports 18 runners", () => {
    const s = new SimulatedSession();
    const st = toReady(s, gatesUpTo(18));
    expect(Object.keys(st.runners)).toHaveLength(18);
  });

  it("records each finish once and counts finish order", () => {
    const s = new SimulatedSession();
    let st = toReady(s);
    st = feed(st, s.finished(2, 1));
    st = feed(st, s.finished(2, 1));
    st = feed(st, s.finished(1, 2));
    expect(st.runners[2].finishSeq).toBe(1);
    expect(st.runners[1].finishSeq).toBe(2);
    expect(st.finishCounter).toBe(2);
  });

  it("tracks skill use without duplicates", () => {
    const s = new SimulatedSession();
    let st = toReady(s);
    st = feed(st, s.skill(1, 200011));
    st = feed(st, s.skill(1, 200011));
    expect(st.runners[1].usedSkillIds).toEqual([200011]);
  });

  it("invalidate keeps history, reset clears only the live session", () => {
    const s = new SimulatedSession();
    let st = toReady(s);
    st = applyEvent(st, { type: "operator_invalidate", atMs: 1300, reason: "disconnect" });
    expect(st.status).toBe("INVALID");
    expect(st.timeline.at(-1)?.kind).toBe("race_invalidated");
    st = applyEvent(st, { type: "operator_reset", atMs: 1400 });
    expect(st.status).toBe("WAITING_FOR_GAME");
    expect(Object.keys(st.runners)).toHaveLength(0);
  });
});

describe("delivery problems", () => {
  it("ignores duplicate messages", () => {
    const s = new SimulatedSession();
    let st = toReady(s);
    const f = s.frame([{ gate: 1, distance: 5 }]);
    st = feed(st, f);
    st = feed(st, f); // same seq again
    expect(st.counters.duplicates).toBe(1);
    expect(st.timeline.at(-1)?.kind).toBe("duplicate_ignored");
  });

  it("ignores out-of-order messages and does not move state backwards", () => {
    const s = new SimulatedSession();
    let st = toReady(s);
    const older = s.frame([{ gate: 1, distance: 5 }]);
    const newer = s.frame([{ gate: 1, distance: 90 }]);
    st = feed(st, newer);
    st = feed(st, older);
    expect(st.counters.outOfOrder).toBe(1);
    expect(st.runners[1].frame?.distance).toBe(90);
  });

  it("counts sequence gaps", () => {
    const s = new SimulatedSession();
    let st = toReady(s);
    const skipped = s.frame([{ gate: 1, distance: 1 }]); // consumed seq, never delivered
    void skipped;
    st = feed(st, s.frame([{ gate: 1, distance: 2 }]));
    expect(st.counters.gaps).toBe(1);
  });

  it("goes stale and recovers", () => {
    const s = new SimulatedSession();
    let st = toReady(s);
    st = feed(st, s.frame([{ gate: 1, distance: 5 }]), 2000);
    st = applyEvent(st, { type: "tick", nowMs: 2500, staleAfterMs: 1000 });
    expect(st.stale).toBe(false);
    st = applyEvent(st, { type: "tick", nowMs: 3500, staleAfterMs: 1000 });
    expect(st.stale).toBe(true);
    st = feed(st, s.frame([{ gate: 1, distance: 6 }]), 4000);
    expect(st.stale).toBe(false);
    expect(st.timeline.some((e) => e.kind === "telemetry_recovered")).toBe(true);
  });

  it("handles bridge loss and reconnect without losing the race", () => {
    const s = new SimulatedSession();
    let st = toReady(s);
    st = feed(st, s.frame([{ gate: 1, distance: 5 }]));
    st = applyEvent(st, { type: "bridge_lost", atMs: 3000 });
    expect(st.status).toBe("DISCONNECTED");
    st = feed(st, s.heartbeat(), 4000);
    expect(st.status).toBe("GAME_CONNECTED");
    expect(st.runners[1].frame?.distance).toBe(5);
  });

  it("a new sessionId resets sequence tracking (plugin restart)", () => {
    const a = new SimulatedSession("s-a");
    let st = feed(initialState(), a.heartbeat());
    st = feed(st, a.heartbeat());
    const b = new SimulatedSession("s-b");
    st = feed(st, b.heartbeat()); // seq 0 of a different session must NOT be treated as duplicate
    expect(st.counters.duplicates).toBe(0);
    expect(st.sessionId).toBe("s-b");
  });
});

describe("live standings", () => {
  it("prefers the game's own rank when every runner has it", () => {
    const s = new SimulatedSession();
    let st = toReady(s);
    st = feed(st, s.frame([
      { gate: 1, distance: 10, curOrder: 3 },
      { gate: 2, distance: 30, curOrder: 1 },
      { gate: 3, distance: 20, curOrder: 2 },
    ]));
    expect(liveStandings(st).map((r) => r.gate)).toEqual([2, 3, 1]);
    expect(liveStandings(st)[0].basis).toBe("curOrder");
  });

  it("falls back to distance and returns nothing when neither is available", () => {
    const s = new SimulatedSession();
    let st = toReady(s);
    expect(liveStandings(st)).toEqual([]);
    st = feed(st, s.frame([
      { gate: 1, distance: 10 }, { gate: 2, distance: 30 }, { gate: 3, distance: 20 },
    ]));
    expect(liveStandings(st).map((r) => r.gate)).toEqual([2, 3, 1]);
    expect(liveStandings(st)[0].basis).toBe("distance");
  });

  it("emits position_changed only when the order changes", () => {
    const s = new SimulatedSession();
    let st = toReady(s);
    st = feed(st, s.frame([{ gate: 1, distance: 30 }, { gate: 2, distance: 20 }, { gate: 3, distance: 10 }]));
    const n = st.timeline.filter((e) => e.kind === "position_changed").length;
    st = feed(st, s.frame([{ gate: 1, distance: 40 }, { gate: 2, distance: 25 }, { gate: 3, distance: 12 }]));
    expect(st.timeline.filter((e) => e.kind === "position_changed").length).toBe(n);
    st = feed(st, s.frame([{ gate: 2, distance: 60 }]));
    expect(st.timeline.filter((e) => e.kind === "position_changed").length).toBe(n + 1);
  });
});
