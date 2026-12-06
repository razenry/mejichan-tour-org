"use client";

import {
  sortRunnerStatusesByPriority,
  STATUS_LEGEND_ITEMS,
  type RunnerStatusEffect,
  type RunnerStatusKind,
} from "@/lib/race-engine/status";
import {
  AlertTriangle,
  ArrowDown,
  ArrowDownRight,
  ArrowUp,
  BatteryWarning,
  HeartPulse,
  Sparkles,
  Swords,
  Zap,
} from "lucide-react";

interface RunnerStatusIndicatorsProps {
  statuses?: RunnerStatusEffect[] | null;
  compact?: boolean;
  maxVisible?: number;
  showNormalDash?: boolean;
  reducedMotion?: boolean;
  frozen?: boolean;
}

const STATUS_STYLE: Record<
  RunnerStatusKind,
  { bg: string; text: string; border: string; glow?: string }
> = {
  skill_activation: {
    bg: "rgba(168, 85, 247, 0.24)",
    text: "#E9D5FF",
    border: "rgba(192, 132, 252, 0.65)",
    glow: "0 0 8px rgba(192, 132, 252, 0.45)",
  },
  acceleration: {
    bg: "rgba(250, 204, 21, 0.22)",
    text: "#FDE047",
    border: "rgba(250, 204, 21, 0.72)",
    glow: "0 0 10px rgba(250, 204, 21, 0.55)",
  },
  debuff: {
    bg: "rgba(239, 68, 68, 0.24)",
    text: "#FCA5A5",
    border: "rgba(248, 113, 113, 0.7)",
  },
  stamina_problem: {
    bg: "rgba(244, 63, 94, 0.22)",
    text: "#FDA4AF",
    border: "rgba(251, 113, 133, 0.65)",
  },
  recovery: {
    bg: "rgba(16, 185, 129, 0.22)",
    text: "#6EE7B7",
    border: "rgba(52, 211, 153, 0.65)",
  },
  slowdown: {
    bg: "rgba(249, 115, 22, 0.22)",
    text: "#FDBA74",
    border: "rgba(251, 146, 60, 0.65)",
  },
  duel: {
    bg: "rgba(56, 189, 248, 0.2)",
    text: "#7DD3FC",
    border: "rgba(56, 189, 248, 0.55)",
  },
  overtake: {
    bg: "rgba(16, 185, 129, 0.2)",
    text: "#6EE7B7",
    border: "rgba(52, 211, 153, 0.6)",
  },
  position_drop: {
    bg: "rgba(244, 63, 94, 0.18)",
    text: "#FDA4AF",
    border: "rgba(251, 113, 133, 0.55)",
  },
};

function renderStatusIcon(kind: RunnerStatusKind) {
  switch (kind) {
    case "skill_activation":
      return <Sparkles className="w-3 h-3 shrink-0" />;
    case "acceleration":
      return <Zap className="w-3 h-3 shrink-0" />;
    case "debuff":
      return <AlertTriangle className="w-3 h-3 shrink-0" />;
    case "stamina_problem":
      return <BatteryWarning className="w-3 h-3 shrink-0" />;
    case "recovery":
      return <HeartPulse className="w-3 h-3 shrink-0" />;
    case "slowdown":
      return <ArrowDownRight className="w-3 h-3 shrink-0" />;
    case "duel":
      return <Swords className="w-3 h-3 shrink-0" />;
    case "overtake":
      return <ArrowUp className="w-3 h-3 shrink-0" />;
    case "position_drop":
      return <ArrowDown className="w-3 h-3 shrink-0" />;
    default:
      return <Zap className="w-3 h-3 shrink-0" />;
  }
}

function getEnterAnimationClass(
  st: RunnerStatusEffect,
  reducedMotion: boolean,
  frozen: boolean,
): string {
  if (reducedMotion || frozen) return "";
  if (st.kind === "skill_activation") return "uma-status-enter-skill";
  if (st.severity === "danger" || st.severity === "warning") return "uma-status-enter-neg";
  return "uma-status-enter-pos";
}

/**
 * Modular telemetry-driven status badges for Live Position Board & Roster cards.
 * Sorted strictly by display priority without discarding secondary statuses.
 */
export function RunnerStatusIndicators({
  statuses,
  compact = false,
  maxVisible,
  showNormalDash = false,
  reducedMotion = false,
  frozen = false,
}: RunnerStatusIndicatorsProps) {
  if (!statuses || statuses.length === 0) {
    if (!showNormalDash) return null;
    return (
      <span
        data-status-normal="true"
        title="Normal — Tidak ada kondisi khusus yang terdeteksi"
        className="font-mono text-[10px] font-bold text-white/30 px-1 select-none"
      >
        —
      </span>
    );
  }

  const ordered = sortRunnerStatusesByPriority(statuses);
  const seen = new Set<RunnerStatusKind>();
  const unique = ordered.filter((st) => {
    if (seen.has(st.kind)) return false;
    seen.add(st.kind);
    return true;
  });

  const limit = maxVisible ?? (compact ? 2 : 3);
  const shown = unique.slice(0, limit);
  const extraCount = unique.length - shown.length;

  return (
    <div className="flex items-center gap-1 shrink-0">
      {shown.map((st) => {
        const style = STATUS_STYLE[st.kind] ?? STATUS_STYLE.skill_activation;
        const enterCls = getEnterAnimationClass(st, reducedMotion, frozen);
        const isAccel = st.kind === "acceleration";

        if (isAccel) {
          return (
            <span
              key={st.kind}
              data-status-kind={st.kind}
              title={st.detail ? `${st.label}: ${st.detail}` : st.label}
              className={`${
                !reducedMotion && !frozen ? "uma-accel-pulse" : ""
              } ${enterCls} inline-flex items-center justify-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-black leading-none`}
              style={{
                backgroundColor: style.bg,
                color: style.text,
                border: `1px solid ${style.border}`,
                boxShadow: style.glow,
              }}
            >
              <Zap className="w-2.5 h-2.5 shrink-0" />
              <span>!</span>
            </span>
          );
        }

        return (
          <span
            key={st.kind}
            data-status-kind={st.kind}
            title={st.detail ? `${st.label}: ${st.detail}` : st.label}
            className={`${enterCls} inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-[9px] font-black uppercase leading-none`}
            style={{
              backgroundColor: style.bg,
              color: style.text,
              border: `1px solid ${style.border}`,
              boxShadow: style.glow,
            }}
          >
            {renderStatusIcon(st.kind)}
            {!compact && <span>{st.shortLabel}</span>}
          </span>
        );
      })}
      {extraCount > 0 && (
        <span
          data-status-overflow={extraCount}
          title={unique
            .slice(limit)
            .map((s) => (s.detail ? `${s.label} (${s.detail})` : s.label))
            .join(" · ")}
          className="inline-flex items-center rounded px-1 py-0.5 font-mono text-[8px] font-bold bg-white/[0.08] text-white/75 border border-white/15 leading-none"
        >
          +{extraCount}
        </span>
      )}
    </div>
  );
}

interface StatusLegendFooterProps {
  compact?: boolean;
  columns?: 1 | 2;
}

const COMPACT_LEGEND_KINDS: readonly RunnerStatusKind[] = [
  "skill_activation",
  "acceleration",
  "debuff",
  "recovery",
  "overtake",
  "position_drop",
  "stamina_problem",
];

/**
 * Compact Indonesian legend panel so OBS viewers understand every live status icon.
 */
export function StatusLegendFooter({
  compact = false,
  columns = 1,
}: StatusLegendFooterProps) {
  const items = STATUS_LEGEND_ITEMS.filter((item) =>
    COMPACT_LEGEND_KINDS.includes(item.kind),
  );

  return (
    <div
      data-status-legend="true"
      className="px-2.5 py-1.5 border-t border-white/[0.08] bg-[#12101A]/95"
    >
      <div
        className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 ${
          columns === 2 ? "justify-between" : ""
        }`}
      >
        {items.map((item) => (
          <span
            key={item.kind}
            title={item.description}
            className="inline-flex items-center gap-1 leading-tight whitespace-nowrap"
            style={{ fontSize: compact ? "8.5px" : "9.5px" }}
          >
            <span>{item.symbol}</span>
            <span className="font-bold text-white/75">{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
