"use client";

import Image from "next/image";
import type { ComputedLayoutMetrics, TeamGroupData } from "@/lib/overlayLayout";
import { computeTeamInternalColumns } from "@/lib/overlayLayout";
import type { ThemeTokens } from "@/lib/themes";
import { hexToRgba } from "@/lib/themes";
import {
  ParticipantCompactCard,
  type ParticipantFieldVisibility,
} from "@/components/overlay/ParticipantCompactCard";

interface TeamCompactGroupProps {
  team: TeamGroupData;
  totalTeams: number;
  metrics: ComputedLayoutMetrics;
  visibility: ParticipantFieldVisibility;
  showTeamName: boolean;
  showTeamLogo: boolean;
  showTeamColor: boolean;
  canvasPreset?: "1080p" | "720p" | "vertical";
  manualColumns?: number | null;
  theme: ThemeTokens;
}

export function TeamCompactGroup({
  team,
  totalTeams,
  metrics,
  visibility,
  showTeamName,
  showTeamLogo,
  showTeamColor,
  canvasPreset,
  manualColumns,
  theme,
}: TeamCompactGroupProps) {
  if (team.participants.length === 0) {
    return null;
  }

  const cols = computeTeamInternalColumns(
    team.participants.length,
    totalTeams,
    canvasPreset,
    manualColumns
  );

  const showHeader = showTeamName || showTeamLogo || showTeamColor;

  return (
    <div
      className="flex flex-col overflow-hidden"
      style={{
        width: "fit-content",
        height: "fit-content",
        maxWidth: "100%",
        borderRadius: "12px",
        backgroundColor: hexToRgba(theme.surfaceMuted, theme.isDark ? 0.92 : 0.94),
        border: `1.5px solid ${theme.border}`,
        borderTop: showTeamColor ? `3px solid ${team.teamColor}` : `1.5px solid ${theme.border}`,
        boxShadow: theme.isDark
          ? "0 6px 20px rgba(0,0,0,0.45)"
          : "0 6px 20px rgba(36, 107, 75, 0.12)",
      }}
    >
      {/* Compact Team Header */}
      {showHeader && (
        <div
          className="flex items-center justify-between gap-2.5"
          style={{
            padding: `${Math.max(5, Math.round(metrics.cardPadY * 0.9))}px ${metrics.cardPadX + 2}px`,
            backgroundColor: showTeamColor
              ? hexToRgba(team.teamColor, theme.isDark ? 0.18 : 0.1)
              : hexToRgba(theme.secondary, 0.9),
            borderBottom: `1px solid ${theme.border}`,
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            {showTeamColor && (
              <span
                className="shrink-0 rounded-full"
                style={{
                  width: "9px",
                  height: "9px",
                  backgroundColor: team.teamColor,
                  boxShadow: `0 0 0 2px ${hexToRgba(team.teamColor, 0.25)}`,
                }}
              />
            )}

            {showTeamLogo && team.teamLogoUrl && (
              <div className="relative w-5 h-5 rounded overflow-hidden shrink-0 border border-black/10 bg-white">
                <Image
                  src={team.teamLogoUrl}
                  alt={team.teamName}
                  fill
                  sizes="20px"
                  className="object-contain"
                />
              </div>
            )}

            {showTeamName && (
              <span
                className="font-black uppercase tracking-wide font-display truncate"
                style={{
                  fontSize: `${Math.max(11, metrics.playerFontPx)}px`,
                  color: theme.text,
                  maxWidth: `${Math.max(180, cols * metrics.cardMinWidthPx - 56)}px`,
                }}
                title={team.teamName}
              >
                {team.teamName}
              </span>
            )}
          </div>

          <span
            className="shrink-0 font-mono font-bold rounded-full px-1.5 py-0.5 leading-none"
            style={{
              fontSize: `${Math.max(9, metrics.metaFontPx - 1)}px`,
              backgroundColor: hexToRgba(theme.surface, 0.9),
              color: theme.textMuted,
              border: `1px solid ${theme.border}`,
            }}
          >
            {team.participants.length}
          </span>
        </div>
      )}

      {/* Content-driven participant grid sized strictly to this team's member count */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${cols}, minmax(${metrics.cardMinWidthPx}px, auto))`,
          gridAutoRows: "min-content",
          alignContent: "start",
          justifyContent: "start",
          gap: `${metrics.gapPx}px`,
          padding: `${Math.max(6, metrics.gapPx)}px`,
          width: "fit-content",
          height: "fit-content",
        }}
      >
        {team.participants.map((p) => (
          <ParticipantCompactCard
            key={p.id}
            participant={p}
            metrics={metrics}
            visibility={visibility}
            theme={theme}
            accentColorOverride={showTeamColor ? team.teamColor : null}
          />
        ))}
      </div>
    </div>
  );
}
