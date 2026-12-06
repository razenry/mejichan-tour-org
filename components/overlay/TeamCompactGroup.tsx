"use client";

import { memo } from "react";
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
  reducedMotion?: boolean;
  telemetryFrozen?: boolean;
}

export const TeamCompactGroup = memo(function TeamCompactGroup({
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
  reducedMotion = false,
  telemetryFrozen = false,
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
  const gridPad = Math.max(6, metrics.gapPx);
  // Exact uniform container width derived strictly from column count * uniform cardWidthPx
  const exactContainerWidth =
    cols * metrics.cardWidthPx + (cols - 1) * metrics.gapPx + gridPad * 2 + 3;

  return (
    <div
      className="flex flex-col overflow-hidden"
      style={{
        width: `${exactContainerWidth}px`,
        minWidth: `${exactContainerWidth}px`,
        maxWidth: "100%",
        height: "fit-content",
        borderRadius: "12px",
        backgroundColor: hexToRgba(theme.surfaceMuted, theme.isDark ? 0.92 : 0.95),
        borderTop: showTeamColor ? `3px solid ${team.teamColor}` : `1.5px solid ${theme.border}`,
        borderRight: `1.5px solid ${theme.border}`,
        borderBottom: `1.5px solid ${theme.border}`,
        borderLeft: `1.5px solid ${theme.border}`,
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
          <div className="flex items-center gap-2 min-w-0 flex-1">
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
              <div
                className="relative w-5 h-5 rounded overflow-hidden shrink-0 flex items-center justify-center"
                style={{
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={team.teamLogoUrl}
                  alt={team.teamName}
                  className="w-full h-full object-contain"
                />
              </div>
            )}

            {showTeamName && (
              <span
                className="font-black uppercase tracking-wide font-display whitespace-nowrap truncate"
                style={{
                  fontSize: `${Math.max(11, metrics.playerFontPx)}px`,
                  color: theme.text,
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

      {/* Uniform-width participant grid sized strictly to this team's member count */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${cols}, ${metrics.cardWidthPx}px)`,
          gridAutoRows: "min-content",
          alignContent: "start",
          justifyContent: "start",
          gap: `${metrics.gapPx}px`,
          padding: `${gridPad}px`,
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
            reducedMotion={reducedMotion}
            telemetryFrozen={telemetryFrozen}
          />
        ))}
      </div>
    </div>
  );
});
