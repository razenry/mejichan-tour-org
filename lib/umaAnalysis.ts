import type {
  RoomTrainedCharaAptitudes,
  RoomTrainedCharaSkill,
} from "@/lib/telemetry/schema";

export type AptitudeGrade = "S" | "A" | "B" | "C" | "D" | "E" | "F" | "G";

export interface AptitudeMeta {
  grade: AptitudeGrade;
  bg: string;
  text: string;
  border: string;
}

const APTITUDE_SCALE: AptitudeGrade[] = ["G", "F", "E", "D", "C", "B", "A", "S"];

const APTITUDE_COLORS: Record<AptitudeGrade, { bg: string; text: string; border: string }> = {
  S: { bg: "rgba(250, 204, 21, 0.22)", text: "#FDE047", border: "rgba(250, 204, 21, 0.7)" },
  A: { bg: "rgba(251, 113, 133, 0.22)", text: "#FDA4AF", border: "rgba(251, 113, 133, 0.6)" },
  B: { bg: "rgba(236, 72, 153, 0.2)", text: "#F9A8D4", border: "rgba(236, 72, 153, 0.5)" },
  C: { bg: "rgba(16, 185, 129, 0.2)", text: "#6EE7B7", border: "rgba(16, 185, 129, 0.5)" },
  D: { bg: "rgba(56, 189, 248, 0.18)", text: "#7DD3FC", border: "rgba(56, 189, 248, 0.45)" },
  E: { bg: "rgba(168, 85, 247, 0.18)", text: "#D8B4FE", border: "rgba(168, 85, 247, 0.45)" },
  F: { bg: "rgba(148, 163, 184, 0.16)", text: "#CBD5E1", border: "rgba(148, 163, 184, 0.35)" },
  G: { bg: "rgba(113, 113, 122, 0.16)", text: "#A1A1AA", border: "rgba(113, 113, 122, 0.35)" },
};

/**
 * Decodes Uma Musume proper_* integer grade (`1 = G .. 8 = S`) or string grade letter
 * into normalized grade + Broadcast Dark badge styling.
 */
export function decodeAptitudeGrade(val?: number | string | null): AptitudeMeta | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "string") {
    const clean = val.trim().toUpperCase() as AptitudeGrade;
    if (clean in APTITUDE_COLORS) {
      return { grade: clean, ...APTITUDE_COLORS[clean] };
    }
    const parsed = Number(val);
    if (!Number.isFinite(parsed)) return null;
    val = parsed;
  }
  const n = Math.trunc(val);
  if (n < 1 || n > 8) return null;
  const grade = APTITUDE_SCALE[n - 1];
  return { grade, ...APTITUDE_COLORS[grade] };
}

export interface UmaRankBadgeMeta {
  label: string;
  color: string;
  bg: string;
  border: string;
}

/**
 * Verified single_mode_rank score thresholds from Uma Musume master.mdb.
 */
const RANK_THRESHOLDS: Array<{ min: number; label: string }> = [
  { min: 0, label: "G" },
  { min: 300, label: "G+" },
  { min: 600, label: "F" },
  { min: 900, label: "F+" },
  { min: 1300, label: "E" },
  { min: 1800, label: "E+" },
  { min: 2300, label: "D" },
  { min: 2900, label: "D+" },
  { min: 3500, label: "C" },
  { min: 4900, label: "C+" },
  { min: 6500, label: "B" },
  { min: 8200, label: "B+" },
  { min: 10000, label: "A" },
  { min: 12100, label: "A+" },
  { min: 14500, label: "S" },
  { min: 15900, label: "S+" },
  { min: 17500, label: "SS" },
  { min: 19200, label: "SS+" },
  { min: 19600, label: "UG" },
  { min: 20000, label: "UG1" },
  { min: 20400, label: "UG2" },
  { min: 20800, label: "UG3" },
  { min: 21200, label: "UG4" },
  { min: 21600, label: "UG5" },
  { min: 22100, label: "UG6" },
  { min: 22500, label: "UG7" },
  { min: 22900, label: "UG8" },
  { min: 23300, label: "UG9" },
  { min: 23800, label: "UF" },
  { min: 24300, label: "UF1" },
  { min: 24800, label: "UF2" },
  { min: 25300, label: "UF3" },
  { min: 25800, label: "UF4" },
  { min: 26300, label: "UF5" },
  { min: 26800, label: "UF6" },
  { min: 27300, label: "UF7" },
  { min: 27800, label: "UF8" },
  { min: 28300, label: "UF9" },
  { min: 28900, label: "UE" },
];

export function resolveUmaRankGrade(
  rankScore?: number | null,
  rawRank?: number | null,
): UmaRankBadgeMeta | null {
  let label: string | null = null;
  if (typeof rawRank === "number" && rawRank >= 1 && rawRank <= RANK_THRESHOLDS.length) {
    label = RANK_THRESHOLDS[rawRank - 1].label;
  }
  if (typeof rankScore === "number" && Number.isFinite(rankScore) && rankScore > 0) {
    for (let i = RANK_THRESHOLDS.length - 1; i >= 0; i--) {
      if (rankScore >= RANK_THRESHOLDS[i].min) {
        label = RANK_THRESHOLDS[i].label;
        break;
      }
    }
  }
  if (!label) return null;

  if (label.startsWith("U")) {
    return {
      label,
      color: "#FDE047",
      bg: "rgba(168, 85, 247, 0.25)",
      border: "rgba(250, 204, 21, 0.65)",
    };
  }
  if (label.startsWith("S")) {
    return {
      label,
      color: "#FACC15",
      bg: "rgba(250, 204, 21, 0.18)",
      border: "rgba(250, 204, 21, 0.55)",
    };
  }
  if (label.startsWith("A")) {
    return {
      label,
      color: "#FB7185",
      bg: "rgba(251, 113, 133, 0.18)",
      border: "rgba(251, 113, 133, 0.45)",
    };
  }
  if (label.startsWith("B")) {
    return {
      label,
      color: "#F472B6",
      bg: "rgba(236, 72, 153, 0.18)",
      border: "rgba(236, 72, 153, 0.45)",
    };
  }
  return {
    label,
    color: "#38BDF8",
    bg: "rgba(56, 189, 248, 0.16)",
    border: "rgba(56, 189, 248, 0.4)",
  };
}

export interface UmaStatsLike {
  speed?: number | null;
  stamina?: number | null;
  power?: number | null;
  guts?: number | null;
  wiz?: number | null;
  wisdom?: number | null;
}

export function computeTotalStats(stats?: UmaStatsLike | null): number | null {
  if (!stats) return null;
  const vals = [
    stats.speed,
    stats.stamina,
    stats.power,
    stats.guts,
    stats.wiz ?? stats.wisdom,
  ].filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0);
  if (vals.length === 0) return null;
  return vals.reduce((acc, v) => acc + v, 0);
}

export type SkillTier = "unique" | "evolved" | "gold" | "inherited" | "normal";

export function normalizeSkillTier(skill: {
  skillId?: number;
  rarity?: number | null;
  kind?: string | null;
}): SkillTier {
  const k = skill.kind?.toLowerCase();
  if (k === "unique" || k === "evolved" || k === "gold" || k === "inherited" || k === "normal") {
    return k;
  }
  if (skill.rarity === 3 || skill.rarity === 4 || skill.rarity === 5) return "unique";
  if (skill.rarity === 6) return "evolved";
  if (skill.rarity === 2) return "gold";
  if (
    skill.skillId != null &&
    skill.skillId >= 900000 &&
    skill.skillId < 1000000
  ) {
    return "inherited";
  }
  return "normal";
}

export function skillTierPriority(tier: SkillTier): number {
  switch (tier) {
    case "unique":
      return 0;
    case "evolved":
      return 1;
    case "gold":
      return 2;
    case "inherited":
      return 3;
    default:
      return 4;
  }
}

export function sortUmaSkills<
  T extends { skillId: number; rarity?: number | null; kind?: string | null },
>(skills?: T[] | null): T[] {
  if (!skills || skills.length === 0) return [];
  return [...skills].sort((a, b) => {
    const pa = skillTierPriority(normalizeSkillTier(a));
    const pb = skillTierPriority(normalizeSkillTier(b));
    if (pa !== pb) return pa - pb;
    return a.skillId - b.skillId;
  });
}

export type ContenderAnalysisMetric = "rating" | "total_stats" | "balanced";

export interface ContenderAnalyzable {
  id: string;
  rankScore?: number | null;
  stats?: UmaStatsLike | null;
  totalStats?: number | null;
  aptitudes?: RoomTrainedCharaAptitudes | null;
  skills?: RoomTrainedCharaSkill[] | null;
}

export interface AnalyzedContender<T> {
  item: T;
  analysisRank: number;
  rankScore: number;
  totalStats: number;
  uniqueCount: number;
  goldCount: number;
  topStatLabel: string | null;
  compositeScore: number;
  analysisReason: string;
}

function getTopStatLabel(stats?: UmaStatsLike | null): string | null {
  if (!stats) return null;
  const entries: Array<[string, number | null | undefined]> = [
    ["SPD", stats.speed],
    ["STA", stats.stamina],
    ["POW", stats.power],
    ["GUT", stats.guts],
    ["WIT", stats.wiz ?? stats.wisdom],
  ];
  let best: [string, number] | null = null;
  for (const [label, val] of entries) {
    if (typeof val === "number" && Number.isFinite(val)) {
      if (!best || val > best[1]) best = [label, val];
    }
  }
  return best ? `${best[0]} ${best[1]}` : null;
}

/**
 * Ranks Uma contenders deterministically by Rating (`rankScore`), Total Stats,
 * or Balanced Composite Score (Rating + Stats + Unique/Gold skill value).
 */
export function analyzeContenders<T extends ContenderAnalyzable>(
  items: T[],
  metric: ContenderAnalysisMetric = "rating",
): AnalyzedContender<T>[] {
  const enriched = items.map((item) => {
    const rankScore = item.rankScore ?? 0;
    const totalStats = item.totalStats ?? computeTotalStats(item.stats) ?? 0;
    const skills = item.skills ?? [];
    let uniqueCount = 0;
    let goldCount = 0;
    for (const sk of skills) {
      const tier = normalizeSkillTier(sk);
      if (tier === "unique") uniqueCount += 1;
      else if (tier === "gold" || tier === "evolved") goldCount += 1;
    }
    const speed = item.stats?.speed ?? 0;
    const compositeScore =
      rankScore + totalStats * 0.5 + uniqueCount * 200 + goldCount * 150;
    const topStatLabel = getTopStatLabel(item.stats);

    const analysisReason =
      metric === "total_stats"
        ? `Stats ${totalStats.toLocaleString()}${topStatLabel ? ` (${topStatLabel})` : ""}`
        : metric === "balanced"
        ? `★ ${rankScore.toLocaleString()} · Stats ${totalStats.toLocaleString()} · ${uniqueCount + goldCount} Rare Skills`
        : `★ ${rankScore.toLocaleString()}${totalStats > 0 ? ` · Stats ${totalStats.toLocaleString()}` : ""}`;

    return {
      item,
      rankScore,
      totalStats,
      uniqueCount,
      goldCount,
      speed,
      topStatLabel,
      compositeScore,
      analysisReason,
    };
  });

  enriched.sort((a, b) => {
    if (metric === "total_stats") {
      return (
        b.totalStats - a.totalStats ||
        b.rankScore - a.rankScore ||
        b.speed - a.speed ||
        a.item.id.localeCompare(b.item.id)
      );
    }
    if (metric === "balanced") {
      return (
        b.compositeScore - a.compositeScore ||
        b.rankScore - a.rankScore ||
        b.totalStats - a.totalStats ||
        a.item.id.localeCompare(b.item.id)
      );
    }
    return (
      b.rankScore - a.rankScore ||
      b.totalStats - a.totalStats ||
      b.speed - a.speed ||
      a.item.id.localeCompare(b.item.id)
    );
  });

  return enriched.map((row, idx) => ({
    item: row.item,
    analysisRank: idx + 1,
    rankScore: row.rankScore,
    totalStats: row.totalStats,
    uniqueCount: row.uniqueCount,
    goldCount: row.goldCount,
    topStatLabel: row.topStatLabel,
    compositeScore: row.compositeScore,
    analysisReason: row.analysisReason,
  }));
}

/**
 * Orders Pre-Race Big Three entries from Top 3 -> Top 1 (`slot 3` -> `slot 2` -> `slot 1`)
 * so broadcast viewers see the #3, #2, and finally #1 highest-rated contender on the right/lead.
 */
export function buildBigThreeOrder<T extends { slot: number }>(entries: T[]): T[] {
  return [...entries].sort((a, b) => b.slot - a.slot);
}
