import { z } from "zod";

/**
 * Versioned telemetry wire schema between the game-side plugin, the local race bridge
 * and the tournament app.
 *
 * Design rules (see docs/reverse-engineering/hachimi-telemetry-report.md):
 *  - Only `gate` is mandatory per runner. Every other value is optional because most of
 *    them are UNVERIFIED at runtime. A missing field means "unavailable", never zero.
 *  - `finishOrder` is accepted when a source provides it, but its live-race validity is
 *    UNRESOLVED, so the engine never treats it as official without operator confirmation.
 *  - `source.simulated` must be true for any fixture/simulator. It is propagated to the UI.
 */
export const TELEMETRY_SCHEMA_VERSION = 1 as const;

export const MAX_RUNNERS = 18;
export const MAX_MESSAGE_BYTES = 64 * 1024;

const gate = z.number().int().min(1).max(MAX_RUNNERS);
const shortText = z.string().trim().min(1).max(80);
const finiteNumber = z.number().finite();

export const RacePhaseSchema = z.enum(["start", "middle", "end", "last"]);
export type RacePhase = z.infer<typeof RacePhaseSchema>;

export const RunnerIdentitySchema = z.object({
  gate,
  charaName: shortText,
  trainerName: shortText.optional(),
  // Numeric ids are UNRESOLVED in the game; kept optional so a future plugin can supply them.
  charaId: z.number().int().positive().optional(),
});
export type RunnerIdentity = z.infer<typeof RunnerIdentitySchema>;

export const RunnerFrameSchema = z.object({
  gate,
  distance: finiteNumber.min(0).optional(),
  speed: finiteNumber.min(0).optional(),
  hp: finiteNumber.optional(),
  maxHp: finiteNumber.positive().optional(),
  phase: RacePhaseSchema.optional(),
  curOrder: z.number().int().min(1).max(MAX_RUNNERS).optional(),
  finished: z.boolean().optional(),
});
export type RunnerFrame = z.infer<typeof RunnerFrameSchema>;

export const SourceSchema = z.object({
  kind: z.enum(["hachimi-plugin", "simulator"]),
  version: shortText,
  simulated: z.boolean(),
});
export type TelemetrySource = z.infer<typeof SourceSchema>;

const envelope = {
  schemaVersion: z.literal(TELEMETRY_SCHEMA_VERSION),
  source: SourceSchema,
  sessionId: z.string().min(1).max(64),
  seq: z.number().int().min(0),
  sentAtMs: finiteNumber.min(0),
};

export const HeartbeatSchema = z.object({
  ...envelope,
  type: z.literal("heartbeat"),
  // Names of fields the plugin could not resolve in this game build (reported honestly).
  unavailableFields: z.array(z.string().max(60)).max(64).default([]),
});

export const RaceDetectedSchema = z.object({
  ...envelope,
  type: z.literal("race_detected"),
  raceKey: z.string().min(1).max(64),
  courseDistance: finiteNumber.positive().optional(),
  runners: z.array(RunnerIdentitySchema).min(1).max(MAX_RUNNERS),
});

export const FrameSchema = z.object({
  ...envelope,
  type: z.literal("frame"),
  raceKey: z.string().min(1).max(64),
  runners: z.array(RunnerFrameSchema).min(1).max(MAX_RUNNERS),
});

export const SkillUsedSchema = z.object({
  ...envelope,
  type: z.literal("skill_used"),
  raceKey: z.string().min(1).max(64),
  gate,
  skillId: z.number().int().positive(),
});

export const RunnerFinishedSchema = z.object({
  ...envelope,
  type: z.literal("runner_finished"),
  raceKey: z.string().min(1).max(64),
  gate,
  // Live rank at the instant the finish was observed (heuristic input, not a result).
  curOrder: z.number().int().min(1).max(MAX_RUNNERS).optional(),
});

export const RaceEndedSchema = z.object({
  ...envelope,
  type: z.literal("race_ended"),
  raceKey: z.string().min(1).max(64),
  // Optional game-provided order: gate numbers, first place first. UNRESOLVED in live races.
  finishOrder: z.array(gate).max(MAX_RUNNERS).optional(),
});

export const TelemetryMessageSchema = z.discriminatedUnion("type", [
  HeartbeatSchema,
  RaceDetectedSchema,
  FrameSchema,
  SkillUsedSchema,
  RunnerFinishedSchema,
  RaceEndedSchema,
]);
export type TelemetryMessage = z.infer<typeof TelemetryMessageSchema>;

export type ParseResult =
  | { ok: true; message: TelemetryMessage }
  | { ok: false; error: string };

/** Validate an untrusted payload (string or already-parsed). Never throws. */
export function parseTelemetry(raw: unknown): ParseResult {
  let value = raw;
  if (typeof raw === "string") {
    if (raw.length > MAX_MESSAGE_BYTES) return { ok: false, error: "message too large" };
    try {
      value = JSON.parse(raw);
    } catch {
      return { ok: false, error: "invalid JSON" };
    }
  }
  const result = TelemetryMessageSchema.safeParse(value);
  if (!result.success) {
    const first = result.error.issues[0];
    const path = first?.path.join(".") || "(root)";
    return { ok: false, error: `${path}: ${first?.message ?? "invalid"}` };
  }
  const gates = "runners" in result.data ? result.data.runners.map((r) => r.gate) : [];
  if (new Set(gates).size !== gates.length) {
    return { ok: false, error: "runners: duplicate gate" };
  }
  return { ok: true, message: result.data };
}
