"use client";

import type { ReactNode } from "react";
import type { OverlayData } from "@/lib/useOverlayRealtime";

export const BROADCAST_TOKENS = {
  bg: "#09080D",
  bgSubtle: "#0B0A0F",
  surface: "#12101A",
  surfaceElevated: "rgba(18, 16, 26, 0.94)",
  border: "rgba(255, 255, 255, 0.08)",
  borderStrong: "rgba(255, 255, 255, 0.14)",
  gold: "#FACC15",
  goldSoft: "#FDE68A",
  goldBadge: "#FDE047",
} as const;

export function resolveViewportClass(canvasPreset?: OverlayData["canvasPreset"]) {
  if (canvasPreset === "720p") return "overlay-viewport-720p";
  if (canvasPreset === "vertical") return "overlay-viewport-vertical";
  return "overlay-viewport";
}

export function BroadcastViewport({
  canvasPreset,
  className = "",
  transparent = false,
  children,
}: {
  canvasPreset?: OverlayData["canvasPreset"];
  className?: string;
  transparent?: boolean;
  children: ReactNode;
}) {
  const viewportClass = resolveViewportClass(canvasPreset);
  return (
    <div
      className={`${viewportClass} flex flex-col select-none overflow-hidden ${className}`}
      style={{
        backgroundColor: transparent ? "transparent" : BROADCAST_TOKENS.bg,
        color: "#FFFFFF",
      }}
    >
      {children}
    </div>
  );
}

export function BroadcastHeader({
  title,
  subtitle,
  eyebrow,
  rightContent,
  is720p = false,
}: {
  title: string;
  subtitle?: string | null;
  eyebrow?: string | null;
  rightContent?: ReactNode;
  is720p?: boolean;
}) {
  return (
    <header
      className={`uma-header-sweep relative shrink-0 flex items-center justify-between gap-6 overflow-hidden ${
        is720p ? "px-6 py-3" : "px-10 py-4"
      }`}
      style={{
        backgroundColor: BROADCAST_TOKENS.bg,
        borderBottom: `1px solid ${BROADCAST_TOKENS.border}`,
      }}
    >
      {/* Subtle gold broadcast hairline accent */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 right-0 h-[1.5px] opacity-60"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, rgba(250, 204, 21, 0.55) 25%, rgba(250, 204, 21, 0.15) 75%, transparent 100%)",
        }}
      />
      <div className="min-w-0">
        {eyebrow && (
          <div
            className="text-[11px] font-extrabold uppercase tracking-[0.22em] mb-0.5"
            style={{ color: BROADCAST_TOKENS.gold }}
          >
            {eyebrow}
          </div>
        )}
        <div className="flex items-baseline gap-3 min-w-0">
          <h1
            className={`${
              is720p ? "text-2xl" : "text-4xl"
            } font-black font-display tracking-tight text-white truncate`}
          >
            {title}
          </h1>
          {subtitle && (
            <span className="text-xs font-bold uppercase tracking-widest text-white/45 truncate hidden sm:inline">
              {subtitle}
            </span>
          )}
        </div>
      </div>

      {rightContent && <div className="flex items-center gap-4 shrink-0">{rightContent}</div>}
    </header>
  );
}

export function BroadcastPill({
  children,
  variant = "gold",
  is720p = false,
}: {
  children: ReactNode;
  variant?: "gold" | "dark" | "live" | "info";
  is720p?: boolean;
}) {
  const styles =
    variant === "gold"
      ? {
          backgroundColor: BROADCAST_TOKENS.goldSoft,
          color: "#1C1917",
          boxShadow: "0 2px 12px rgba(253, 230, 138, 0.28)",
          border: "none",
        }
      : variant === "live"
      ? {
          backgroundColor: "rgba(16, 185, 129, 0.16)",
          color: "#6EE7B7",
          border: "1px solid rgba(16, 185, 129, 0.4)",
        }
      : variant === "info"
      ? {
          backgroundColor: "rgba(56, 189, 248, 0.14)",
          color: "#7DD3FC",
          border: "1px solid rgba(56, 189, 248, 0.35)",
        }
      : {
          backgroundColor: "rgba(255, 255, 255, 0.06)",
          color: "#E4E4E7",
          border: `1px solid ${BROADCAST_TOKENS.borderStrong}`,
        };

  return (
    <span
      className={`${
        is720p ? "px-3 py-1 text-[11px]" : "px-4 py-1.5 text-xs"
      } rounded-full font-black font-display uppercase tracking-wider inline-flex items-center gap-1.5`}
      style={styles}
    >
      {children}
    </span>
  );
}

export function BroadcastCard({
  children,
  className = "",
  accentColor,
}: {
  children: ReactNode;
  className?: string;
  accentColor?: string;
}) {
  return (
    <div
      className={`uma-broadcast-card-in uma-card-sheen rounded-2xl overflow-hidden ${className}`}
      style={{
        backgroundColor: BROADCAST_TOKENS.surface,
        border: `1px solid ${BROADCAST_TOKENS.border}`,
        borderTop: accentColor ? `3px solid ${accentColor}` : undefined,
        boxShadow: "0 18px 44px rgba(0, 0, 0, 0.45)",
      }}
    >
      {children}
    </div>
  );
}
