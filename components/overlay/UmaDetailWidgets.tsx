"use client";

import type {
  RoomTrainedCharaAptitudes,
  RoomTrainedCharaSkill,
} from "@/lib/telemetry/schema";
import {
  computeTotalStats,
  decodeAptitudeGrade,
  normalizeSkillTier,
  sortUmaSkills,
  type UmaStatsLike,
} from "@/lib/umaAnalysis";
import { Sparkles, Star, Zap } from "lucide-react";

const STAT_DEFS: Array<{
  key: keyof Pick<UmaStatsLike, "speed" | "stamina" | "power" | "guts">;
  altKey?: "wiz";
  label: string;
  color: string;
}> = [
  { key: "speed", label: "SPD", color: "#38BDF8" },
  { key: "stamina", label: "STA", color: "#FB7185" },
  { key: "power", label: "POW", color: "#F59E0B" },
  { key: "guts", label: "GUT", color: "#EC4899" },
];

export function UmaStatsBarGrid({
  stats,
  compact = false,
}: {
  stats?: UmaStatsLike | null;
  compact?: boolean;
}) {
  if (!stats) return null;
  const wizVal = stats.wiz ?? stats.wisdom ?? null;
  const rows = [
    ...STAT_DEFS.map((d) => ({ label: d.label, color: d.color, val: stats[d.key] ?? null })),
    { label: "WIT", color: "#10B981", val: wizVal },
  ].filter((r) => typeof r.val === "number");

  if (rows.length === 0) return null;
  const total = computeTotalStats(stats);

  if (compact) {
    return (
      <div className="flex items-center gap-1.5 flex-wrap">
        {rows.map((r) => (
          <div
            key={r.label}
            className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] flex items-center gap-1"
          >
            <span className="text-[9px] font-black uppercase" style={{ color: r.color }}>
              {r.label}
            </span>
            <span className="text-[11px] font-mono font-black text-white">{r.val}</span>
          </div>
        ))}
        {total !== null && (
          <div className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/35 flex items-center gap-1">
            <span className="text-[9px] font-black uppercase text-amber-300">TOT</span>
            <span className="text-[11px] font-mono font-black text-amber-200">
              {total.toLocaleString()}
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1.5 w-full">
      <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-white/55">
        <span>Core Stats</span>
        {total !== null && (
          <span className="font-mono text-amber-300">TOTAL {total.toLocaleString()}</span>
        )}
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {rows.map((r) => {
          const pct = Math.min(100, Math.max(8, Math.round(((r.val ?? 0) / 1600) * 100)));
          return (
            <div
              key={r.label}
              className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.07] space-y-1"
            >
              <div className="flex items-center justify-between text-[10px] font-black">
                <span style={{ color: r.color }}>{r.label}</span>
                <span className="font-mono text-white">{r.val}</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pct}%`, backgroundColor: r.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function UmaAptitudeMatrix({
  aptitudes,
  compact = false,
}: {
  aptitudes?: RoomTrainedCharaAptitudes | null;
  compact?: boolean;
}) {
  if (!aptitudes) return null;

  const groups: Array<{
    title: string;
    items: Array<{ label: string; val?: number | null }>;
  }> = [
    {
      title: "Track",
      items: [
        { label: "Turf", val: aptitudes.turf },
        { label: "Dirt", val: aptitudes.dirt },
      ],
    },
    {
      title: "Dist",
      items: [
        { label: "Spr", val: aptitudes.sprint },
        { label: "Mile", val: aptitudes.mile },
        { label: "Med", val: aptitudes.medium },
        { label: "Long", val: aptitudes.long },
      ],
    },
    {
      title: "Style",
      items: [
        { label: "Frt", val: aptitudes.front },
        { label: "Pac", val: aptitudes.pace },
        { label: "Lat", val: aptitudes.late },
        { label: "End", val: aptitudes.end },
      ],
    },
  ];

  const hasAny = groups.some((g) => g.items.some((i) => decodeAptitudeGrade(i.val) !== null));
  if (!hasAny) return null;

  if (compact) {
    // Highlight S and A aptitudes plus Turf/Dirt concisely
    const important = groups
      .flatMap((g) => g.items)
      .map((i) => ({ ...i, meta: decodeAptitudeGrade(i.val) }))
      .filter((i): i is { label: string; val: number; meta: NonNullable<ReturnType<typeof decodeAptitudeGrade>> } =>
        Boolean(i.meta && (i.meta.grade === "S" || i.meta.grade === "A")),
      );

    const list =
      important.length > 0
        ? important
        : groups
            .flatMap((g) => g.items)
            .map((i) => ({ ...i, meta: decodeAptitudeGrade(i.val) }))
            .filter(
              (
                i,
              ): i is {
                label: string;
                val: number;
                meta: NonNullable<ReturnType<typeof decodeAptitudeGrade>>;
              } => Boolean(i.meta),
            )
            .slice(0, 6);

    return (
      <div className="flex items-center gap-1 flex-wrap">
        {list.map((i) => (
          <span
            key={i.label}
            className="px-1.5 py-0.5 rounded text-[10px] font-black inline-flex items-center gap-1"
            style={{
              backgroundColor: i.meta.bg,
              color: i.meta.text,
              border: `1px solid ${i.meta.border}`,
            }}
          >
            <span className="text-white/75 font-bold">{i.label}</span>
            <span>{i.meta.grade}</span>
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-1.5 w-full">
      <div className="text-[10px] font-black uppercase tracking-widest text-white/55">
        Aptitudes
      </div>
      <div className="grid grid-cols-1 gap-1.5">
        {groups.map((g) => (
          <div
            key={g.title}
            className="px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-2"
          >
            <span className="text-[10px] font-black uppercase tracking-wider text-white/45 w-10 shrink-0">
              {g.title}
            </span>
            <div className="flex items-center gap-1.5 flex-wrap flex-1 justify-end">
              {g.items.map((item) => {
                const meta = decodeAptitudeGrade(item.val);
                if (!meta) return null;
                return (
                  <span
                    key={item.label}
                    className="px-2 py-0.5 rounded text-[10px] font-black inline-flex items-center gap-1"
                    style={{
                      backgroundColor: meta.bg,
                      color: meta.text,
                      border: `1px solid ${meta.border}`,
                    }}
                  >
                    <span className="text-white/80 font-bold">{item.label}</span>
                    <span>{meta.grade}</span>
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function UmaSkillPills({
  skills,
  maxVisible = 8,
  highlightOnly = false,
}: {
  skills?: RoomTrainedCharaSkill[] | null;
  maxVisible?: number;
  highlightOnly?: boolean;
}) {
  const sorted = sortUmaSkills(skills ?? []);
  if (sorted.length === 0) return null;

  const filtered = highlightOnly
    ? sorted.filter((s) => {
        const tier = normalizeSkillTier(s);
        return tier === "unique" || tier === "evolved" || tier === "gold";
      })
    : sorted;
  const list = filtered.length > 0 ? filtered : sorted;
  const shown = list.slice(0, maxVisible);
  const remaining = Math.max(0, list.length - shown.length);

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {shown.map((sk) => {
        const tier = normalizeSkillTier(sk);
        const label = sk.name?.trim() || `Skill #${sk.skillId}`;

        if (tier === "unique") {
          return (
            <span
              key={sk.skillId}
              className="px-2 py-0.5 rounded-md text-[10px] font-black inline-flex items-center gap-1"
              style={{
                background:
                  "linear-gradient(90deg, rgba(236,72,153,0.28) 0%, rgba(168,85,247,0.28) 50%, rgba(56,189,248,0.28) 100%)",
                color: "#FDE68A",
                border: "1px solid rgba(250, 204, 21, 0.6)",
              }}
            >
              <Sparkles className="w-2.5 h-2.5 text-amber-300 shrink-0" />
              <span className="truncate max-w-[165px]">{label}</span>
            </span>
          );
        }
        if (tier === "evolved") {
          return (
            <span
              key={sk.skillId}
              className="px-2 py-0.5 rounded-md text-[10px] font-black inline-flex items-center gap-1"
              style={{
                backgroundColor: "rgba(236, 72, 153, 0.22)",
                color: "#FBCFE8",
                border: "1px solid rgba(244, 114, 182, 0.6)",
              }}
            >
              <Zap className="w-2.5 h-2.5 text-pink-300 shrink-0" />
              <span className="truncate max-w-[165px]">{label}</span>
            </span>
          );
        }
        if (tier === "gold") {
          return (
            <span
              key={sk.skillId}
              className="px-2 py-0.5 rounded-md text-[10px] font-black inline-flex items-center gap-1"
              style={{
                backgroundColor: "rgba(250, 204, 21, 0.2)",
                color: "#FDE047",
                border: "1px solid rgba(250, 204, 21, 0.55)",
              }}
            >
              <Star className="w-2.5 h-2.5 fill-amber-300 text-amber-300 shrink-0" />
              <span className="truncate max-w-[165px]">{label}</span>
            </span>
          );
        }
        if (tier === "inherited") {
          return (
            <span
              key={sk.skillId}
              className="px-2 py-0.5 rounded-md text-[10px] font-bold inline-flex items-center gap-1"
              style={{
                backgroundColor: "rgba(99, 102, 241, 0.16)",
                color: "#C7D2FE",
                border: "1px solid rgba(129, 140, 248, 0.35)",
              }}
            >
              <span className="text-[8px] font-black uppercase text-indigo-300">INH</span>
              <span className="truncate max-w-[150px]">{label}</span>
            </span>
          );
        }
        return (
          <span
            key={sk.skillId}
            className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white/[0.05] text-zinc-300 border border-white/[0.09] truncate max-w-[155px]"
          >
            {label}
          </span>
        );
      })}
      {remaining > 0 && (
        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-white/[0.06] text-white/60 border border-white/10">
          +{remaining} more
        </span>
      )}
    </div>
  );
}
