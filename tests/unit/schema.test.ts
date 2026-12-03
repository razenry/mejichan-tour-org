import { describe, expect, it } from "vitest";
import { parseTelemetry, TELEMETRY_SCHEMA_VERSION, MAX_MESSAGE_BYTES } from "@/lib/telemetry/schema";
import { SimulatedSession, gatesUpTo } from "../fixtures/simulator";

describe("telemetry schema", () => {
  it("accepts a valid race_detected message with 18 runners", () => {
    const s = new SimulatedSession();
    const res = parseTelemetry(s.raceDetected(gatesUpTo(18)));
    expect(res.ok).toBe(true);
  });

  it("rejects 19 runners and gate 19", () => {
    const s = new SimulatedSession();
    expect(parseTelemetry(s.raceDetected(gatesUpTo(19))).ok).toBe(false);
    const bad = s.frame([{ gate: 19 }]);
    expect(parseTelemetry(bad).ok).toBe(false);
  });

  it("rejects duplicate gates", () => {
    const s = new SimulatedSession();
    const res = parseTelemetry(s.frame([{ gate: 3 }, { gate: 3 }]));
    expect(res).toEqual({ ok: false, error: "runners: duplicate gate" });
  });

  it("rejects malformed JSON and oversized payloads without throwing", () => {
    expect(parseTelemetry("{not json")).toEqual({ ok: false, error: "invalid JSON" });
    const huge = "x".repeat(MAX_MESSAGE_BYTES + 1);
    expect(parseTelemetry(huge)).toEqual({ ok: false, error: "message too large" });
  });

  it("rejects an unknown schema version and unknown type", () => {
    const s = new SimulatedSession();
    const msg = { ...s.heartbeat(), schemaVersion: TELEMETRY_SCHEMA_VERSION + 1 };
    expect(parseTelemetry(msg).ok).toBe(false);
    expect(parseTelemetry({ ...s.heartbeat(), type: "set_position" }).ok).toBe(false);
  });

  it("rejects non-finite and negative values", () => {
    const s = new SimulatedSession();
    expect(parseTelemetry(s.frame([{ gate: 1, distance: -5 }])).ok).toBe(false);
    expect(parseTelemetry(s.frame([{ gate: 1, distance: Number.NaN }])).ok).toBe(false);
  });

  it("keeps unavailable fields undefined instead of inventing zeros", () => {
    const s = new SimulatedSession();
    const res = parseTelemetry(s.frame([{ gate: 2 }]));
    expect(res.ok).toBe(true);
    if (res.ok && res.message.type === "frame") {
      const r = res.message.runners[0];
      expect(r.speed).toBeUndefined();
      expect(r.hp).toBeUndefined();
      expect(r.curOrder).toBeUndefined();
    }
  });

  it("parses a JSON string payload", () => {
    const s = new SimulatedSession();
    expect(parseTelemetry(JSON.stringify(s.heartbeat())).ok).toBe(true);
  });
});
