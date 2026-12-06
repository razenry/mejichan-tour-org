import type { RunnerFrame } from "@/lib/telemetry/schema";

export type RunnerStatusKind =
  | "acceleration"
  | "debuff"
  | "slowdown"
  | "skill_activation"
  | "recovery"
  | "stamina_problem"
  | "duel";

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
}

export const SKILL_EFFECT_TTL_MS = 3500;
export const ACCEL_THRESHOLD_MPS2 = 1.15;
export const DECEL_THRESHOLD_MPS2 = -0.9;
export const LOW_STAMINA_RATIO = 0.12;
export const RECOVERY_HP_DELTA = 25;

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

  // Debuff / Rushed (Kakari) / Bad Start / Debuff skill
  const isRushed = typeof frame.temptationMode === "number" && frame.temptationMode !== 0;
  const isBadStart = Boolean(frame.isBadStart && (frame.phase === "start" || (frame.distance ?? 0) < 120));
  const debuffSkill = recentSkills.find((sk) => sk.effectCategory === "debuff");
  if (isRushed || isBadStart || debuffSkill) {
    statuses.push({
      kind: "debuff",
      label: isRushed ? "Rushed" : isBadStart ? "Late Start" : "Debuffed",
      shortLabel: isRushed ? "RUSH" : "DEB",
      severity: "danger",
      source: isRushed ? "temptation_mode" : isBadStart ? "bad_start" : `skill:${debuffSkill!.skillId}`,
      detail: debuffSkill?.skillName,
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

  return statuses;
}
