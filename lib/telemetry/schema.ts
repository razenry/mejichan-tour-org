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
export const MAX_MESSAGE_BYTES = 512 * 1024;

const gate = z.number().int().min(1).max(MAX_RUNNERS);
const shortText = z.string().trim().min(1).max(80);
const finiteNumber = z.number().finite();

export const RacePhaseSchema = z.enum(["start", "middle", "end", "last"]);
export type RacePhase = z.infer<typeof RacePhaseSchema>;

export const RoomTrainedCharaAptitudesSchema = z.object({
  turf: z.number().int().nullable().optional(),
  dirt: z.number().int().nullable().optional(),
  sprint: z.number().int().nullable().optional(),
  mile: z.number().int().nullable().optional(),
  medium: z.number().int().nullable().optional(),
  long: z.number().int().nullable().optional(),
  front: z.number().int().nullable().optional(),
  pace: z.number().int().nullable().optional(),
  late: z.number().int().nullable().optional(),
  end: z.number().int().nullable().optional(),
});
export type RoomTrainedCharaAptitudes = z.infer<typeof RoomTrainedCharaAptitudesSchema>;

export const RoomTrainedCharaSkillSchema = z.object({
  skillId: z.number().int().positive(),
  level: z.number().int().nullable().optional(),
  name: z.string().max(120).nullable().optional(),
  rarity: z.number().int().nullable().optional(),
  kind: z.string().max(32).nullable().optional(),
  tier: z.string().max(32).nullable().optional(),
  iconId: z.number().int().nullable().optional(),
});
export type RoomTrainedCharaSkill = z.infer<typeof RoomTrainedCharaSkillSchema>;

export const RoomTrainedCharaSchema = z.object({
  trainedCharaId: z.number().int().nullable().optional(),
  cardId: z.number().int().nullable().optional(),
  name: z.string().max(120).nullable().optional(),
  runningStyle: z.number().int().nullable().optional(),
  speed: z.number().int().nullable().optional(),
  stamina: z.number().int().nullable().optional(),
  power: z.number().int().nullable().optional(),
  guts: z.number().int().nullable().optional(),
  wiz: z.number().int().nullable().optional(),
  rank: z.number().int().nullable().optional(),
  rankScore: z.number().int().nullable().optional(),
  rarity: z.number().int().nullable().optional(),
  joinType: z.number().int().nullable().optional(),
  memberId: z.number().int().nullable().optional(),
  aptitudes: RoomTrainedCharaAptitudesSchema.nullable().optional(),
  skills: z.array(RoomTrainedCharaSkillSchema).max(64).optional(),
});
export type RoomTrainedChara = z.infer<typeof RoomTrainedCharaSchema>;

export const RoomParticipantSchema = z.object({
  viewerId: z.number().int(),
  name: z.string().max(120),
  leaderCharaId: z.number().int().nullable().optional(),
  leaderCharaDressId: z.number().int().nullable().optional(),
  joinType: z.number().int().nullable().optional(),
  isSpectator: z.boolean(),
  trainedCharas: z.array(RoomTrainedCharaSchema).max(MAX_RUNNERS).default([]),
});
export type RoomParticipant = z.infer<typeof RoomParticipantSchema>;

export const RoomSnapshotSchema = z.object({
  roomId: z.string().min(1).max(64),
  roomName: z.string().max(160).nullable().optional(),
  hostViewerId: z.number().int().nullable().optional(),
  raceInstanceId: z.number().int().nullable().optional(),
  season: z.number().int().nullable().optional(),
  weather: z.number().int().nullable().optional(),
  groundCondition: z.number().int().nullable().optional(),
  entryNum: z.number().int().nullable().optional(),
  currentEntryNum: z.number().int().nullable().optional(),
  isAllowWatching: z.boolean().nullable().optional(),
  status: z.number().int().nullable().optional(),
  localViewerId: z.number().int().nullable().optional(),
  localJoinType: z.number().int().nullable().optional(),
  isLocalSpectator: z.boolean(),
  participants: z.array(RoomParticipantSchema).max(64).default([]),
});
export type RoomSnapshot = z.infer<typeof RoomSnapshotSchema>;

export const RunnerIdentitySchema = z.object({
  gate,
  charaName: shortText,
  trainerName: shortText.optional(),
  // Verified on Gallop.HorseData in global-metadata.dat v31; runtime values still optional.
  charaId: z.number().int().positive().optional(),
  viewerId: z.number().int().positive().optional(),
  cardId: z.number().int().positive().optional(),
  trainedCharaId: z.number().int().positive().optional(),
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
  rawCurOrder: z.number().int().min(0).max(MAX_RUNNERS).optional(),
  accel: finiteNumber.optional(),
  isStartDash: z.boolean().optional(),
  isLastSpurt: z.boolean().optional(),
  isClog: z.boolean().optional(),
  isBadStart: z.boolean().optional(),
  isGoodStart: z.boolean().optional(),
  isCompeteFight: z.boolean().optional(),
  isCompeteTop: z.boolean().optional(),
  temptationMode: z.number().int().min(0).max(16).optional(),
  finished: z.boolean().optional(),
  finishOrder: z.number().int().min(1).max(MAX_RUNNERS).optional(),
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

export const RoomDetectedSchema = z.object({
  ...envelope,
  type: z.literal("room_detected"),
  room: RoomSnapshotSchema,
});

export const RoomUpdatedSchema = z.object({
  ...envelope,
  type: z.literal("room_updated"),
  room: RoomSnapshotSchema,
});

export const RoomLeftSchema = z.object({
  ...envelope,
  type: z.literal("room_left"),
  roomId: z.string().min(1).max(64),
});

export const RaceDetectedSchema = z.object({
  ...envelope,
  type: z.literal("race_detected"),
  raceKey: z.string().min(1).max(64),
  roomId: z.string().min(1).max(64).optional(),
  courseDistance: finiteNumber.positive().optional(),
  runners: z.array(RunnerIdentitySchema).min(1).max(MAX_RUNNERS),
});

export const FrameSchema = z.object({
  ...envelope,
  type: z.literal("frame"),
  raceKey: z.string().min(1).max(64),
  runners: z.array(RunnerFrameSchema).min(1).max(MAX_RUNNERS),
});

export const SkillEffectCategorySchema = z.enum([
  "acceleration",
  "speed",
  "recovery",
  "debuff",
  "other",
]);
export type SkillEffectCategory = z.infer<typeof SkillEffectCategorySchema>;

export const SkillUsedSchema = z.object({
  ...envelope,
  type: z.literal("skill_used"),
  raceKey: z.string().min(1).max(64),
  gate,
  skillId: z.number().int().positive(),
  skillName: z.string().max(120).optional(),
  skillKind: z.string().max(32).optional(),
  effectCategory: SkillEffectCategorySchema.optional(),
});

export const RunnerFinishedSchema = z.object({
  ...envelope,
  type: z.literal("runner_finished"),
  raceKey: z.string().min(1).max(64),
  gate,
  // Live rank at the instant the finish was observed (heuristic input, not a result).
  curOrder: z.number().int().min(1).max(MAX_RUNNERS).optional(),
  // Game-reported finish order read from Gallop.HorseData.FinishOrder when available.
  finishOrder: z.number().int().min(1).max(MAX_RUNNERS).optional(),
});

export const RaceEndedSchema = z.object({
  ...envelope,
  type: z.literal("race_ended"),
  raceKey: z.string().min(1).max(64),
  // Optional game-provided order: gate numbers, first place first.
  finishOrder: z.array(gate).max(MAX_RUNNERS).optional(),
});

export const TelemetryMessageSchema = z.discriminatedUnion("type", [
  HeartbeatSchema,
  RoomDetectedSchema,
  RoomUpdatedSchema,
  RoomLeftSchema,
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
