"use client";

import type { RunnerStatusEffect, RunnerStatusKind } from "@/lib/race-engine/status";
import {
  AlertTriangle,
  ArrowDownRight,
  BatteryWarning,
  HeartPulse,
  Sparkles,
  Swords,
  Zap,
} from "lucide-react";

interface RunnerStatusIndicatorsProps {
  statuses?: RunnerStatusEffect[] | null;
  compact?: boolean;
}

const STATUS_STYLE: Record<
  RunnerStatusKind,
  { bg: string; text: string; border: string; glow?: string }
> = {
  acceleration: {
    bg: "rgba(250, 204, 21, 0.22)",
    text: "#FDE047",
    border: "rgba(250, 204, 21, 0.72)",
    glow: "0 0 10px rgba(250, 204, 21, 0.55)",
  },
  debuff: {
    bg: "rgba(239, 68, 68, 0.22)",
    text: "#FCA5A5",
    border: "rgba(248, 113, 113, 0.68)",
  },
  slowdown: {
    bg: "rgba(249, 115, 22, 0.22)",
    text: "#FDBA74",
    border: "rgba(251, 146, 60, 0.65)",
  },
  stamina_problem: {
    bg: "rgba(244, 63, 94, 0.2)",
    text: "#FDA4AF",
    border: "rgba(251, 113, 133, 0.6)",
  },
  recovery: {
    bg: "rgba(16, 185, 129, 0.2)",
    text: "#6EE7B7",
    border: "rgba(52, 211, 153, 0.6)",
  },
  duel: {
    bg: "rgba(56, 189, 248, 0.2)",
    text: "#7DD3FC",
    border: "rgba(56, 189, 248, 0.55)",
  },
  skill_activation: {
    bg: "rgba(168, 85, 247, 0.22)",
    text: "#E9D5FF",
    border: "rgba(192, 132, 252, 0.6)",
  },
};

function renderStatusIcon(kind: RunnerStatusKind) {
  switch (kind) {
    case "acceleration":
      return <span className="font-mono font-black leading-none">!</span>;
    case "debuff":
      return <AlertTriangle className="w-3 h-3 shrink-0" />;
    case "slowdown":
      return <ArrowDownRight className="w-3 h-3 shrink-0" />;
    case "stamina_problem":
      return <BatteryWarning className="w-3 h-3 shrink-0" />;
    case "recovery":
      return <HeartPulse className="w-3 h-3 shrink-0" />;
    case "duel":
      return <Swords className="w-3 h-3 shrink-0" />;
    case "skill_activation":
      return <Sparkles className="w-3 h-3 shrink-0" />;
    default:
      return <Zap className="w-3 h-3 shrink-0" />;
  }
}

/**
 * Modular telemetry-driven status badges for Live Position Board & Roster cards.
 * Only renders statuses backed by real Hachimi/REA flags/skills — never guesses.
 */
export function RunnerStatusIndicators({
  statuses,
  compact = false,
}: RunnerStatusIndicatorsProps) {
  if (!statuses || statuses.length === 0) return null;

  // Deduplicate by kind while preserving priority order from deriveRunnerStatuses
  const seen = new Set<RunnerStatusKind>();
  const unique = statuses.filter((st) => {
    if (seen.has(st.kind)) return false;
    seen.add(st.kind);
    return true;
  });

  const shown = compact ? unique.slice(0, 2) : unique.slice(0, 3);

  return (
    <div className="flex items-center gap-1 shrink-0">
      {shown.map((st) => {
        const style = STATUS_STYLE[st.kind] ?? STATUS_STYLE.skill_activation;
        const isAccel = st.kind === "acceleration";

        if (isAccel) {
          return (
            <span
              key={st.kind}
              title={st.detail ? `${st.label}: ${st.detail}` : st.label}
              className="uma-accel-pulse inline-flex items-center justify-center rounded-md px-1.5 py-0.5 text-[11px] font-black leading-none"
              style={{
                backgroundColor: style.bg,
                color: style.text,
                border: `1px solid ${style.border}`,
                boxShadow: style.glow,
              }}
            >
              !
            </span>
          );
        }

        return (
          <span
            key={st.kind}
            title={st.detail ? `${st.label}: ${st.detail}` : st.label}
            className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase leading-none"
            style={{
              backgroundColor: style.bg,
              color: style.text,
              border: `1px solid ${style.border}`,
            }}
          >
            {renderStatusIcon(st.kind)}
            {!compact && <span>{st.shortLabel}</span>}
          </span>
        );
      })}
    </div>
  );
}
