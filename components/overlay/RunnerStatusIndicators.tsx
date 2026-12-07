"use client";

import {
  sortRunnerStatusesByPriority,
  STATUS_LEGEND_ITEMS,
  type RunnerStatusEffect,
  type RunnerStatusKind,
} from "@/lib/race-engine/status";

interface RunnerStatusIndicatorsProps {
  statuses?: RunnerStatusEffect[] | null;
  compact?: boolean;
  maxVisible?: number;
  showNormalDash?: boolean;
  reducedMotion?: boolean;
  frozen?: boolean;
}

export interface StatusVisualStyle {
  /** Badge / emblem core colors */
  bg: string;
  solidBg: string;
  text: string;
  accent: string;
  border: string;
  glow: string;
  /** Row bar visual theme when this status is dominant */
  barBg: string;
  barBorder: string;
  barShadow: string;
  barOverlayClass: string;
  badgeAnimClass: string;
}

export const STATUS_VISUAL_THEME: Record<RunnerStatusKind, StatusVisualStyle> = {
  // Blazing Fiery Orange for Acceleration / Last Spurt
  acceleration: {
    bg: "rgba(255, 106, 0, 0.24)",
    solidBg: "linear-gradient(135deg, #FF5100 0%, #FF8C1A 55%, #FFD166 100%)",
    text: "#FFF3D6",
    accent: "#FF7A00",
    border: "rgba(255, 138, 36, 0.92)",
    glow: "0 0 14px rgba(255, 106, 0, 0.72), 0 0 26px rgba(255, 69, 0, 0.35)",
    barBg: "linear-gradient(90deg, rgba(255, 81, 0, 0.34) 0%, rgba(255, 138, 26, 0.22) 55%, rgba(255, 196, 61, 0.16) 100%)",
    barBorder: "rgba(255, 132, 24, 0.85)",
    barShadow: "0 0 18px rgba(255, 102, 0, 0.42), inset 0 0 14px rgba(255, 115, 0, 0.26)",
    barOverlayClass: "uma-fx-fire-sweep",
    badgeAnimClass: "uma-fx-fire-flicker",
  },
  // Crimson Red for Rushed (Kakari) / Late Start / Abnormal Uma status
  rushed: {
    bg: "rgba(220, 38, 38, 0.28)",
    solidBg: "linear-gradient(135deg, #B91C1C 0%, #EF4444 65%, #FCA5A5 100%)",
    text: "#FEE2E2",
    accent: "#EF4444",
    border: "rgba(248, 113, 113, 0.92)",
    glow: "0 0 14px rgba(239, 68, 68, 0.72)",
    barBg: "linear-gradient(90deg, rgba(220, 38, 38, 0.34) 0%, rgba(185, 28, 28, 0.22) 100%)",
    barBorder: "rgba(248, 113, 113, 0.86)",
    barShadow: "0 0 16px rgba(239, 68, 68, 0.42), inset 0 0 12px rgba(220, 38, 38, 0.24)",
    barOverlayClass: "uma-fx-red-pulse-sweep",
    badgeAnimClass: "uma-fx-alert-shake",
  },
  // Deep Neon Purple for Debuff skill
  debuff: {
    bg: "rgba(147, 51, 234, 0.28)",
    solidBg: "linear-gradient(135deg, #6B21A8 0%, #9333EA 60%, #C084FC 100%)",
    text: "#F3E8FF",
    accent: "#A855F7",
    border: "rgba(192, 132, 252, 0.9)",
    glow: "0 0 14px rgba(168, 85, 247, 0.68)",
    barBg: "linear-gradient(90deg, rgba(147, 51, 234, 0.34) 0%, rgba(107, 33, 168, 0.22) 100%)",
    barBorder: "rgba(192, 132, 252, 0.82)",
    barShadow: "0 0 16px rgba(168, 85, 247, 0.38), inset 0 0 12px rgba(147, 51, 234, 0.22)",
    barOverlayClass: "uma-fx-purple-aura",
    badgeAnimClass: "uma-fx-mystic-pulse",
  },
  // Luminous Ocean Blue for Heal / Recovery
  recovery: {
    bg: "rgba(14, 165, 233, 0.26)",
    solidBg: "linear-gradient(135deg, #0284C7 0%, #0EA5E9 55%, #7DD3FC 100%)",
    text: "#E0F2FE",
    accent: "#38BDF8",
    border: "rgba(125, 211, 252, 0.9)",
    glow: "0 0 14px rgba(56, 189, 248, 0.68)",
    barBg: "linear-gradient(90deg, rgba(2, 132, 199, 0.32) 0%, rgba(56, 189, 248, 0.2) 100%)",
    barBorder: "rgba(56, 189, 248, 0.82)",
    barShadow: "0 0 16px rgba(14, 165, 233, 0.38), inset 0 0 12px rgba(56, 189, 248, 0.2)",
    barOverlayClass: "uma-fx-blue-wave",
    badgeAnimClass: "uma-fx-heal-glow",
  },
  // Radiant Gold for Active Skill
  skill_activation: {
    bg: "rgba(234, 179, 8, 0.24)",
    solidBg: "linear-gradient(135deg, #CA8A04 0%, #FACC15 60%, #FEF08A 100%)",
    text: "#FEF9C3",
    accent: "#FACC15",
    border: "rgba(253, 224, 71, 0.88)",
    glow: "0 0 12px rgba(250, 204, 21, 0.62)",
    barBg: "linear-gradient(90deg, rgba(234, 179, 8, 0.26) 0%, rgba(250, 204, 21, 0.14) 100%)",
    barBorder: "rgba(250, 204, 21, 0.74)",
    barShadow: "0 0 14px rgba(250, 204, 21, 0.32)",
    barOverlayClass: "uma-fx-gold-shimmer",
    badgeAnimClass: "uma-fx-skill-spark",
  },
  // Deep Crimson for Critical Low Stamina
  stamina_problem: {
    bg: "rgba(225, 29, 72, 0.26)",
    solidBg: "linear-gradient(135deg, #9F1239 0%, #E11D48 65%, #FDA4AF 100%)",
    text: "#FFE4E6",
    accent: "#F43F5E",
    border: "rgba(251, 113, 133, 0.86)",
    glow: "0 0 12px rgba(225, 29, 72, 0.6)",
    barBg: "linear-gradient(90deg, rgba(225, 29, 72, 0.3) 0%, rgba(159, 18, 57, 0.2) 100%)",
    barBorder: "rgba(251, 113, 133, 0.8)",
    barShadow: "0 0 14px rgba(225, 29, 72, 0.36)",
    barOverlayClass: "uma-fx-red-pulse-sweep",
    badgeAnimClass: "uma-fx-alert-shake",
  },
  // Electric Cyan for Lead Battle / Dueling
  duel: {
    bg: "rgba(6, 182, 212, 0.24)",
    solidBg: "linear-gradient(135deg, #0891B2 0%, #06B6D4 60%, #67E8F9 100%)",
    text: "#CFFAFE",
    accent: "#22D3EE",
    border: "rgba(103, 232, 249, 0.82)",
    glow: "0 0 10px rgba(6, 182, 212, 0.55)",
    barBg: "linear-gradient(90deg, rgba(6, 182, 212, 0.24) 0%, rgba(34, 211, 238, 0.12) 100%)",
    barBorder: "rgba(34, 211, 238, 0.68)",
    barShadow: "0 0 12px rgba(6, 182, 212, 0.28)",
    barOverlayClass: "uma-fx-blue-wave",
    badgeAnimClass: "uma-fx-skill-spark",
  },
  // Emerald Surge for Overtake
  overtake: {
    bg: "rgba(16, 185, 129, 0.24)",
    solidBg: "linear-gradient(135deg, #059669 0%, #10B981 60%, #6EE7B7 100%)",
    text: "#D1FAE5",
    accent: "#34D399",
    border: "rgba(52, 211, 153, 0.84)",
    glow: "0 0 12px rgba(16, 185, 129, 0.58)",
    barBg: "linear-gradient(90deg, rgba(16, 185, 129, 0.24) 0%, rgba(52, 211, 153, 0.12) 100%)",
    barBorder: "rgba(52, 211, 153, 0.72)",
    barShadow: "0 0 12px rgba(16, 185, 129, 0.3)",
    barOverlayClass: "",
    badgeAnimClass: "",
  },
  // Muted Amber-Slate for Slowdown / Blocked
  slowdown: {
    bg: "rgba(148, 163, 184, 0.22)",
    solidBg: "linear-gradient(135deg, #475569 0%, #94A3B8 60%, #E2E8F0 100%)",
    text: "#F1F5F9",
    accent: "#CBD5E1",
    border: "rgba(148, 163, 184, 0.78)",
    glow: "0 0 8px rgba(148, 163, 184, 0.42)",
    barBg: "linear-gradient(90deg, rgba(100, 116, 139, 0.26) 0%, rgba(71, 85, 105, 0.16) 100%)",
    barBorder: "rgba(148, 163, 184, 0.62)",
    barShadow: "none",
    barOverlayClass: "",
    badgeAnimClass: "",
  },
  // Rose Tint for Position Drop
  position_drop: {
    bg: "rgba(244, 63, 94, 0.2)",
    solidBg: "linear-gradient(135deg, #BE123C 0%, #F43F5E 65%, #FDA4AF 100%)",
    text: "#FFE4E6",
    accent: "#FB7185",
    border: "rgba(251, 113, 133, 0.72)",
    glow: "0 0 8px rgba(244, 63, 94, 0.42)",
    barBg: "linear-gradient(90deg, rgba(244, 63, 94, 0.18) 0%, rgba(190, 18, 60, 0.1) 100%)",
    barBorder: "rgba(251, 113, 133, 0.52)",
    barShadow: "none",
    barOverlayClass: "",
    badgeAnimClass: "",
  },
};

/**
 * Elemental bar priority order: specific conditions (blazing orange accel, red rushed,
 * purple debuff, blue heal) always tint the bar before generic gold skill activation.
 */
const BAR_THEME_PRIORITY: readonly RunnerStatusKind[] = [
  "acceleration",
  "rushed",
  "debuff",
  "recovery",
  "stamina_problem",
  "skill_activation",
  "duel",
  "slowdown",
  "overtake",
  "position_drop",
];

export function resolveDominantBarStatus(
  statuses: readonly RunnerStatusEffect[] | null | undefined,
): RunnerStatusEffect | null {
  if (!statuses || statuses.length === 0) return null;
  for (const kind of BAR_THEME_PRIORITY) {
    const match = statuses.find((s) => s.kind === kind);
    if (match) return match;
  }
  return statuses[0] ?? null;
}

/**
 * Custom bespoke vector SVG emblems for EVERY race status — ZERO emojis.
 */
export function StatusEmblemSvg({
  kind,
  size = 14,
  className = "",
}: {
  kind: RunnerStatusKind | "finished";
  size?: number;
  className?: string;
}) {
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    className: `shrink-0 ${className}`,
    "aria-hidden": true as const,
  };

  switch (kind) {
    case "acceleration":
      // Blazing Flame + Turbo Lightning Crest
      return (
        <svg {...props}>
          <path
            d="M13.8 2.2C14.3 5.4 12.1 7.2 10.6 8.7C9.6 7.4 9.5 5.9 9.7 4.7C6.4 6.9 4.5 10.4 4.5 13.8C4.5 18.2 7.9 21.6 12.2 21.6C16.7 21.6 19.8 18.2 19.8 13.7C19.8 9.2 17.4 4.8 13.8 2.2Z"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M13.4 7.5L8.9 13.6H12.2L10.9 18.8L15.8 12.3H12.4L13.4 7.5Z"
            fill="currentColor"
          />
        </svg>
      );
    case "rushed":
      // Agitated Crimson Warning Flare / Rushed Horn Crest
      return (
        <svg {...props}>
          <path
            d="M12 2.5L21 19.5H3L12 2.5Z"
            fill="currentColor"
            fillOpacity="0.25"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M12 8.2V13.6" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="12" cy="16.8" r="1.35" fill="currentColor" />
        </svg>
      );
    case "debuff":
      // Purple Hex Curse / Downward Vortex Crest
      return (
        <svg {...props}>
          <polygon
            points="12,2.2 20.4,7 20.4,17 12,21.8 3.6,17 3.6,7"
            fill="currentColor"
            fillOpacity="0.24"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M12 7.2V15.4M8.5 12.2L12 16.2L15.5 12.2"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "recovery":
      // Luminous Blue Healing Cross inside Water-Aura Droplet
      return (
        <svg {...props}>
          <path
            d="M12 2.4C12 2.4 5.4 9.5 5.4 14.3C5.4 18.1 8.4 21.2 12 21.2C15.6 21.2 18.6 18.1 18.6 14.3C18.6 9.5 12 2.4 12 2.4Z"
            fill="currentColor"
            fillOpacity="0.26"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M12 10.2V17.4M8.4 13.8H15.6"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "skill_activation":
      // Radiant 4-Point Esports Star Crest
      return (
        <svg {...props}>
          <path
            d="M12 2L14.7 9.3L22 12L14.7 14.7L12 22L9.3 14.7L2 12L9.3 9.3L12 2Z"
            fill="currentColor"
            fillOpacity="0.32"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        </svg>
      );
    case "stamina_problem":
      // Depleted Core / Cracked Heart Crest
      return (
        <svg {...props}>
          <path
            d="M12 20.5C12 20.5 4 15.2 4 9.2C4 6.4 6.2 4.2 8.9 4.2C10.5 4.2 11.5 5 12 6C12.5 5 13.5 4.2 15.1 4.2C17.8 4.2 20 6.4 20 9.2C20 15.2 12 20.5 12 20.5Z"
            fill="currentColor"
            fillOpacity="0.24"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M12.5 6.4L10.3 11.2H13.4L11.2 16.4"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "duel":
      // Crossed Electric Spears Crest
      return (
        <svg {...props}>
          <path
            d="M5 19L19 5M14.2 5H19V9.8M19 19L5 5M9.8 5H5V9.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "slowdown":
      // Brake / Drag Chevron Crest
      return (
        <svg {...props}>
          <circle
            cx="12"
            cy="12"
            r="8.8"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M8.5 10L12 13.6L15.5 10M8.5 14L12 17.6L15.5 14"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "overtake":
      // Double Up-Surge Chevron Emblem
      return (
        <svg {...props}>
          <path
            d="M5.5 15.5L12 9L18.5 15.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M7.5 19.5L12 15L16.5 19.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.72"
          />
        </svg>
      );
    case "position_drop":
      // Double Down-Drop Chevron Emblem
      return (
        <svg {...props}>
          <path
            d="M5.5 8.5L12 15L18.5 8.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M7.5 4.5L12 9L16.5 4.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.72"
          />
        </svg>
      );
    case "finished":
      // Checkered Finish Flag Emblem
      return (
        <svg {...props}>
          <path d="M5 3.5V20.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M5 4.5H19L16.5 9.2L19 14H5V4.5Z"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <rect x="7" y="6.2" width="2.8" height="2.6" fill="currentColor" />
          <rect x="12.6" y="6.2" width="2.8" height="2.6" fill="currentColor" />
          <rect x="9.8" y="8.8" width="2.8" height="2.6" fill="currentColor" />
        </svg>
      );
  }
}

function getEnterAnimationClass(
  st: RunnerStatusEffect,
  reducedMotion: boolean,
  frozen: boolean,
): string {
  if (reducedMotion || frozen) return "";
  if (st.kind === "skill_activation" || st.kind === "acceleration") return "uma-status-enter-skill";
  if (st.severity === "danger" || st.severity === "warning") return "uma-status-enter-neg";
  return "uma-status-enter-pos";
}

/**
 * Attached Pop-Out Status Dock for Position Board rows.
 * Renders the dominant status logo protruding slightly outside the row's right border
 * while staying physically attached to the single row element (pop-up crest effect).
 */
export function PopOutStatusDock({
  statuses,
  finished = false,
  reducedMotion = false,
  frozen = false,
}: {
  statuses?: RunnerStatusEffect[] | null;
  finished?: boolean;
  reducedMotion?: boolean;
  frozen?: boolean;
}) {
  if (finished) {
    return (
      <div
        data-popout-status="finished"
        className={`pointer-events-none absolute -right-3 top-1/2 -translate-y-1/2 z-30 flex items-center ${
          !reducedMotion && !frozen ? "uma-popout-crest" : ""
        }`}
      >
        <span
          className="w-2 h-2 -mr-1 rotate-45 rounded-[1px]"
          style={{
            backgroundColor: "#10B981",
            border: "1px solid rgba(167, 243, 208, 0.8)",
          }}
        />
        <span
          className="w-6 h-6 rounded-lg flex items-center justify-center shadow-lg"
          style={{
            background: "linear-gradient(135deg, #059669 0%, #34D399 100%)",
            color: "#052E16",
            border: "1.5px solid rgba(209, 250, 229, 0.9)",
            boxShadow: "0 0 12px rgba(16, 185, 129, 0.65)",
          }}
        >
          <StatusEmblemSvg kind="finished" size={14} />
        </span>
      </div>
    );
  }

  const dominant = resolveDominantBarStatus(statuses);
  if (!dominant) return null;

  const theme = STATUS_VISUAL_THEME[dominant.kind] ?? STATUS_VISUAL_THEME.skill_activation;
  const secondaryCount = (statuses?.length ?? 1) - 1;
  const ambientCls = !reducedMotion && !frozen ? theme.badgeAnimClass : "";

  return (
    <div
      key={dominant.kind}
      data-popout-status={dominant.kind}
      title={dominant.detail ? `${dominant.label}: ${dominant.detail}` : dominant.label}
      className={`pointer-events-none absolute -right-3.5 top-1/2 -translate-y-1/2 z-30 flex items-center ${
        !reducedMotion && !frozen ? "uma-popout-crest" : ""
      }`}
    >
      {/* Attached glowing stem bridging the row box to the pop-out emblem */}
      <span
        className="w-2 h-2 -mr-1 rotate-45 rounded-[2px]"
        style={{
          backgroundColor: theme.accent,
          boxShadow: theme.glow,
        }}
      />
      <span
        className={`relative w-7 h-7 rounded-xl flex items-center justify-center ${ambientCls}`}
        style={{
          background: theme.solidBg,
          color: "#FFFFFF",
          border: `1.5px solid ${theme.border}`,
          boxShadow: `${theme.glow}, 0 4px 12px rgba(0, 0, 0, 0.55)`,
        }}
      >
        <StatusEmblemSvg kind={dominant.kind} size={16} />
        {secondaryCount > 0 && (
          <span
            className="absolute -top-1.5 -right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#09080D] text-[8px] font-mono font-black text-white flex items-center justify-center"
            style={{ border: `1px solid ${theme.border}` }}
          >
            +{secondaryCount}
          </span>
        )}
      </span>
    </div>
  );
}

/**
 * Modular telemetry-driven status badges for Live Roster cards & inline compact readouts.
 * Strictly custom SVG emblems — zero emojis.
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
        const style = STATUS_VISUAL_THEME[st.kind] ?? STATUS_VISUAL_THEME.skill_activation;
        const enterCls = getEnterAnimationClass(st, reducedMotion, frozen);
        const ambientCls = !reducedMotion && !frozen ? style.badgeAnimClass : "";

        return (
          <span
            key={st.kind}
            data-status-kind={st.kind}
            title={st.detail ? `${st.label}: ${st.detail}` : st.label}
            className={`${enterCls} ${ambientCls} inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase leading-none`}
            style={{
              backgroundColor: style.bg,
              color: style.text,
              border: `1px solid ${style.border}`,
              boxShadow: style.glow,
            }}
          >
            <StatusEmblemSvg kind={st.kind} size={compact ? 11 : 12} />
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
  "acceleration",
  "rushed",
  "debuff",
  "recovery",
  "skill_activation",
  "stamina_problem",
  "overtake",
];

/**
 * Compact Indonesian legend panel with custom SVG logos (ZERO emojis)
 * so OBS viewers instantly recognize every bar color & pop-out emblem.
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
      className="px-2.5 py-1.5 border-t border-white/[0.08] bg-[#12101A]/95 rounded-b-2xl"
    >
      <div
        className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 ${
          columns === 2 ? "justify-between" : ""
        }`}
      >
        {items.map((item) => {
          const style = STATUS_VISUAL_THEME[item.kind];
          return (
            <span
              key={item.kind}
              title={item.description}
              className="inline-flex items-center gap-1 leading-tight whitespace-nowrap"
              style={{ fontSize: compact ? "8.5px" : "9.5px" }}
            >
              <span
                className="inline-flex items-center justify-center w-4 h-4 rounded"
                style={{
                  backgroundColor: style.bg,
                  color: style.accent,
                  border: `1px solid ${style.border}`,
                }}
              >
                <StatusEmblemSvg kind={item.kind} size={10} />
              </span>
              <span className="font-bold text-white/80">{item.label}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
