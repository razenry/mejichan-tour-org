import type { TelemetryMessage } from "@/lib/telemetry/schema";
import { TELEMETRY_SCHEMA_VERSION } from "@/lib/telemetry/schema";

/**
 * SIMULATED telemetry fixtures for tests only.
 *
 * Every message carries `source.simulated = true`. These fixtures exercise the engine; they are
 * NOT evidence that the real Hachimi integration works. Real telemetry has never been captured
 * (see docs/reverse-engineering/hachimi-telemetry-report.md).
 */
export const SIM_SOURCE = { kind: "simulator" as const, version: "test-fixture", simulated: true };

export class SimulatedSession {
  private seq = 0;
  constructor(
    public readonly sessionId = "sim-session-1",
    public readonly raceKey = "sim-race-1",
  ) {}

  private base() {
    return {
      schemaVersion: TELEMETRY_SCHEMA_VERSION,
      source: SIM_SOURCE,
      sessionId: this.sessionId,
      seq: this.seq++,
      sentAtMs: 1000 + this.seq * 100,
    };
  }

  /** Re-emit the previous seq (duplicate delivery). */
  withSeq(message: TelemetryMessage, seq: number): TelemetryMessage {
    return { ...message, seq } as TelemetryMessage;
  }

  heartbeat(): TelemetryMessage {
    return { ...this.base(), type: "heartbeat", unavailableFields: [] };
  }

  raceDetected(gates: number[]): TelemetryMessage {
    return {
      ...this.base(),
      type: "race_detected",
      raceKey: this.raceKey,
      courseDistance: 2400,
      runners: gates.map((gate) => ({
        gate,
        charaName: `Uma ${gate}`,
        trainerName: `Trainer ${gate}`,
      })),
    };
  }

  frame(runners: { gate: number; distance?: number; curOrder?: number }[]): TelemetryMessage {
    return { ...this.base(), type: "frame", raceKey: this.raceKey, runners };
  }

  skill(gate: number, skillId: number): TelemetryMessage {
    return { ...this.base(), type: "skill_used", raceKey: this.raceKey, gate, skillId };
  }

  finished(gate: number, curOrder?: number): TelemetryMessage {
    return { ...this.base(), type: "runner_finished", raceKey: this.raceKey, gate, curOrder };
  }

  ended(finishOrder?: number[]): TelemetryMessage {
    return { ...this.base(), type: "race_ended", raceKey: this.raceKey, finishOrder };
  }
}

export const gatesUpTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
