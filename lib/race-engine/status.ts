import type { RunnerFrame } from "@/lib/telemetry/schema";

export type RunnerStatusKind =
  | "acceleration"
  | "rushed"
  | "debuff"
  | "slowdown"
  | "skill_activation"
  | "recovery"
  | "stamina_problem"
  | "duel"
  | "overtake"
  | "position_drop";

export type RunnerStatusSeverity = "positive" | "warning" | "danger" | "info";

export interface RunnerStatusEffect {
  kind: RunnerStatusKind;
  label: string;
  shortLabel: string;
  severity: RunnerStatusSeverity;
  /** Traceable telemetry source field (never inferred from rank swaps). */
  source: string;
  detail?: string;
}

export interface ActiveRaceSkillEvent {
  skillId: number;
  skillName?: string;
  skillKind?: string;
  effectCategory?: "acceleration" | "speed" | "recovery" | "debuff" | "other";
  activatedAtMs: number;
}

export interface RunnerStatusInput {
  frame: RunnerFrame | null;
  prevFrame: RunnerFrame | null;
  finished: boolean;
  activeSkills?: ActiveRaceSkillEvent[];
  rankDelta?: number;
  rankChangedAtMs?: number | null;
}

export const SKILL_EFFECT_TTL_MS = 3500;
export const RANK_DELTA_TTL_MS = 2800;
export const ACCEL_THRESHOLD_MPS2 = 1.15;
export const DECEL_THRESHOLD_MPS2 = -0.9;
export const LOW_STAMINA_RATIO = 0.12;
export const RECOVERY_HP_DELTA = 25;

/** Visual display priority order (higher priority appears first; secondary statuses are preserved). */
export const STATUS_PRIORITY_ORDER: readonly RunnerStatusKind[] = [
  "skill_activation",
  "acceleration",
  "rushed",
  "debuff",
  "stamina_problem",
  "recovery",
  "slowdown",
  "duel",
  "overtake",
  "position_drop",
];

const PRIORITY_INDEX = new Map<RunnerStatusKind, number>(
  STATUS_PRIORITY_ORDER.map((k, idx) => [k, idx]),
);

export function sortRunnerStatusesByPriority(
  statuses: readonly RunnerStatusEffect[],
): RunnerStatusEffect[] {
  return [...statuses].sort(
    (a, b) =>
      (PRIORITY_INDEX.get(a.kind) ?? 99) - (PRIORITY_INDEX.get(b.kind) ?? 99),
  );
}

export interface StatusLegendItem {
  kind: RunnerStatusKind;
  symbol: string;
  label: string;
  description: string;
}

export const STATUS_LEGEND_ITEMS: readonly StatusLegendItem[] = [
  {
    kind: "acceleration",
    symbol: "ACCEL",
    label: "Akselerasi",
    description: "Uma sedang melakukan akselerasi / Last Spurt (efek membara oranye).",
  },
  {
    kind: "rushed",
    symbol: "RUSH",
    label: "Rushed / Abnormal",
    description: "Uma mengalami Rushed (Kakari) atau Late Start (bar merah).",
  },
  {
    kind: "debuff",
    symbol: "DEB",
    label: "Debuff",
    description: "Uma terkena skill debuff negatif (bar ungu).",
  },
  {
    kind: "recovery",
    symbol: "HEAL",
    label: "Pemulihan",
    description: "Uma memulihkan stamina / Heal (bar biru).",
  },
  {
    kind: "skill_activation",
    symbol: "SKL",
    label: "Skill Aktif",
    description: "Uma sedang mengaktifkan skill (bar emas).",
  },
  {
    kind: "stamina_problem",
    symbol: "STA",
    label: "Stamina Kritis",
    description: "Stamina Uma berada pada level kritis (bar merah).",
  },
  {
    kind: "duel",
    symbol: "DUEL",
    label: "Adu Posisi",
    description: "Uma sedang berduel ketat memperebutkan posisi.",
  },
  {
    kind: "slowdown",
    symbol: "SLOW",
    label: "Melambat",
    description: "Kecepatan Uma menurun atau terhalang.",
  },
  {
    kind: "overtake",
    symbol: "UP",
    label: "Mendahului",
    description: "Uma berhasil mendahului peserta lain.",
  },
  {
    kind: "position_drop",
    symbol: "DN",
    label: "Turun Posisi",
    description: "Posisi Uma mengalami penurunan.",
  },
];

/**
 * Derives verified live status effects for a single runner from Hachimi/REA telemetry only.
 * Never fabricates acceleration, debuff, or slowdown from position changes.
 */
export function deriveRunnerStatuses(
  input: RunnerStatusInput,
  nowMs = Date.now(),
): RunnerStatusEffect[] {
  const { frame, prevFrame, finished, activeSkills = [] } = input;
  const statuses: RunnerStatusEffect[] = [];

  if (!frame || finished) {
    return statuses;
  }

  const recentSkills = activeSkills.filter(
    (sk) => nowMs - sk.activatedAtMs <= SKILL_EFFECT_TTL_MS,
  );

  // Compute acceleration from explicit telemetry field OR verified frame delta speed/distance
  let effectiveAccel = typeof frame.accel === "number" ? frame.accel : null;
  if (
    effectiveAccel === null &&
    typeof frame.speed === "number" &&
    typeof prevFrame?.speed === "number"
  ) {
    // 200ms baseline polling interval when accel is omitted in test fixtures
    effectiveAccel = (frame.speed - prevFrame.speed) / 0.2;
  }

  const accelSkill = recentSkills.find((sk) => sk.effectCategory === "acceleration");
  const isAccelByPhysics =
    effectiveAccel !== null &&
    effectiveAccel >= ACCEL_THRESHOLD_MPS2 &&
    (frame.distance ?? 0) > 0;
  const isAccelByFlag = Boolean(frame.isStartDash || frame.isLastSpurt);

  if (isAccelByPhysics || isAccelByFlag || accelSkill) {
    const source = accelSkill
      ? `skill:${accelSkill.skillId}`
      : frame.isLastSpurt
        ? "last_spurt"
        : frame.isStartDash
          ? "start_dash"
          : "accel";
    statuses.push({
      kind: "acceleration",
      label: frame.isLastSpurt
        ? "Last Spurt"
        : frame.isStartDash
          ? "Start Dash"
          : "Accelerating",
      shortLabel: "!",
      severity: "positive",
      source,
      detail:
        effectiveAccel !== null
          ? `+${effectiveAccel.toFixed(1)} m/s²`
          : accelSkill?.skillName,
    });
  }

  // Rushed (Kakari) / Late Start — Abnormal Uma condition (RED)
  const isRushed = typeof frame.temptationMode === "number" && frame.temptationMode !== 0;
  const isBadStart = Boolean(frame.isBadStart && (frame.phase === "start" || (frame.distance ?? 0) < 120));
  if (isRushed || isBadStart) {
    statuses.push({
      kind: "rushed",
      label: isRushed ? "Rushed" : "Late Start",
      shortLabel: isRushed ? "RUSH" : "LATE",
      severity: "danger",
      source: isRushed ? "temptation_mode" : "bad_start",
    });
  }

  // Debuff skill effect (PURPLE)
  const debuffSkill = recentSkills.find((sk) => sk.effectCategory === "debuff");
  if (debuffSkill) {
    statuses.push({
      kind: "debuff",
      label: "Debuffed",
      shortLabel: "DEB",
      severity: "danger",
      source: `skill:${debuffSkill.skillId}`,
      detail: debuffSkill.skillName,
    });
  }

  // Slowdown / Clogged (Blocked)
  const isClog = Boolean(frame.isClog);
  const isHeavyDecel =
    effectiveAccel !== null &&
    effectiveAccel <= DECEL_THRESHOLD_MPS2 &&
    frame.phase !== "start" &&
    (frame.distance ?? 0) > 50;
  if (isClog || isHeavyDecel) {
    statuses.push({
      kind: "slowdown",
      label: isClog ? "Blocked" : "Slowing Down",
      shortLabel: isClog ? "BLK" : "SLOW",
      severity: "warning",
      source: isClog ? "is_clog" : "decel",
      detail: effectiveAccel !== null ? `${effectiveAccel.toFixed(1)} m/s²` : undefined,
    });
  }

  // Stamina Problem (critically low HP ratio while still running)
  if (
    typeof frame.hp === "number" &&
    typeof frame.maxHp === "number" &&
    frame.maxHp > 0 &&
    frame.hp / frame.maxHp <= LOW_STAMINA_RATIO
  ) {
    const pct = Math.max(0, Math.round((frame.hp / frame.maxHp) * 100));
    statuses.push({
      kind: "stamina_problem",
      label: "Low Stamina",
      shortLabel: "STA!",
      severity: "danger",
      source: "hp_ratio",
      detail: `${pct}% HP`,
    });
  }

  // Recovery (recovery skill OR measurable HP increase between frames)
  const recoverySkill = recentSkills.find((sk) => sk.effectCategory === "recovery");
  const hpRecovered =
    typeof frame.hp === "number" &&
    typeof prevFrame?.hp === "number" &&
    frame.hp - prevFrame.hp >= RECOVERY_HP_DELTA;
  if (recoverySkill || hpRecovered) {
    statuses.push({
      kind: "recovery",
      label: "Recovery",
      shortLabel: "REC",
      severity: "positive",
      source: recoverySkill ? `skill:${recoverySkill.skillId}` : "hp_gain",
      detail: recoverySkill?.skillName,
    });
  }

  // Compete Fight / Compete Top (Spot Struggle / Dueling)
  if (frame.isCompeteFight || frame.isCompeteTop) {
    statuses.push({
      kind: "duel",
      label: frame.isCompeteTop ? "Lead Battle" : "Dueling",
      shortLabel: "DUEL",
      severity: "info",
      source: frame.isCompeteTop ? "compete_top" : "compete_fight",
    });
  }

  // Skill Activation (most recent non-expired skill)
  const latestSkill = recentSkills[recentSkills.length - 1];
  if (latestSkill) {
    statuses.push({
      kind: "skill_activation",
      label: latestSkill.skillName || `Skill #${latestSkill.skillId}`,
      shortLabel: "SKL",
      severity: "info",
      source: `skill:${latestSkill.skillId}`,
      detail: latestSkill.effectCategory,
    });
  }

  // Overtake / Position Drop (bounded strictly to RANK_DELTA_TTL_MS from actual rank transition)
  if (
    typeof input.rankDelta === "number" &&
    input.rankDelta !== 0 &&
    input.rankChangedAtMs != null &&
    nowMs - input.rankChangedAtMs <= RANK_DELTA_TTL_MS
  ) {
    if (input.rankDelta > 0) {
      statuses.push({
        kind: "overtake",
        label: "Mendahului",
        shortLabel: "↑",
        severity: "positive",
        source: "rank_delta",
        detail: `+${input.rankDelta} posisi`,
      });
    } else {
      statuses.push({
        kind: "position_drop",
        label: "Turun Posisi",
        shortLabel: "↓",
        severity: "danger",
        source: "rank_delta",
        detail: `${input.rankDelta} posisi`,
      });
    }
  }

  return sortRunnerStatusesByPriority(statuses);
}
