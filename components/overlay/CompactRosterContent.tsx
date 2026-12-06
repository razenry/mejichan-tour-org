"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import {
  computeOverlayLayout,
  extractMatchParticipants,
  resolveEffectiveDisplayMode,
} from "@/lib/overlayLayout";
import { hexToRgba, resolveThemeTokens, type ThemeTokens } from "@/lib/themes";
import {
  ParticipantCompactCard,
  type ParticipantFieldVisibility,
} from "@/components/overlay/ParticipantCompactCard";
import { TeamCompactGroup } from "@/components/overlay/TeamCompactGroup";

interface CompactRosterContentProps {
  data: OverlayData;
  theme?: ThemeTokens;
  maxWidthOverride?: number | null;
  reducedMotion?: boolean;
  telemetryFrozen?: boolean;
}

export function CompactRosterContent({
  data,
  theme: themeOverride,
  maxWidthOverride,
  reducedMotion = false,
  telemetryFrozen = false,
}: CompactRosterContentProps) {
  const effectiveMode = resolveEffectiveDisplayMode(data);
  if (!effectiveMode) {
    return null;
  }

  const theme =
    themeOverride || resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);
  const { participants, teams } = extractMatchParticipants(data);

  if (participants.length === 0) {
    return null;
  }

  const maxTeamSize = teams.reduce((max, t) => Math.max(max, t.participants.length), 0);

  const metrics = computeOverlayLayout({
    participantCount: participants.length,
    teamCount: teams.length,
    maxTeamSize,
    mode: effectiveMode,
    canvasPreset: data.canvasPreset || "1080p",
    layoutPreset: data.layoutPreset,
    displayDensity: data.displayDensity,
    autoFit: data.autoFit ?? true,
    gridColumns: data.gridColumns ?? null,
    portraitSize: data.portraitSize || "md",
    cardSpacing: data.cardSpacing || "normal",
    textSize: data.textSize || "md",
    maxOverlayWidth: data.maxOverlayWidth ?? maxWidthOverride ?? null,
    maxOverlayHeight: data.maxOverlayHeight ?? null,
  });

  const legacyVisibility = data.umaVisibility || "full";
  const visibility: ParticipantFieldVisibility = {
    showGateNumbers: data.showGateNumbers ?? true,
    showPortrait: (data.showPortrait ?? true) && legacyVisibility !== "name_only",
    showPlayerName: data.showPlayerName ?? true,
    showRunningStyle: data.showRunningStyle ?? true,
    showUmaName: data.showUmaName ?? legacyVisibility !== "portrait_only",
    showOutfitName:
      data.showOutfitName ??
      (legacyVisibility === "full" || legacyVisibility === "portrait_name_outfit"),
    umaImageStyle: data.umaImageStyle || "portrait",
  };

  if (effectiveMode === "individual") {
    return (
      <div
        data-overlay-mode="individual"
        data-participant-count={participants.length}
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${metrics.individualColumns}, ${metrics.cardWidthPx}px)`,
          gridAutoRows: "min-content",
          alignContent: "start",
          justifyContent: "start",
          gap: `${metrics.gapPx}px`,
          width: "fit-content",
          height: "fit-content",
          maxWidth: `${metrics.maxWidth}px`,
          maxHeight: `${metrics.maxHeight}px`,
          padding: `${Math.max(6, metrics.gapPx)}px`,
          borderRadius: "14px",
          backgroundColor: hexToRgba(theme.background, theme.isDark ? 0.86 : 0.88),
          border: `1.5px solid ${theme.border}`,
          boxShadow: theme.isDark
            ? "0 8px 24px rgba(0,0,0,0.45)"
            : "0 8px 24px rgba(36, 107, 75, 0.14)",
          backdropFilter: "blur(8px)",
          overflow: "hidden",
        }}
      >
        {participants.map((p) => (
          <ParticipantCompactCard
            key={p.id}
            participant={p}
            metrics={metrics}
            visibility={visibility}
            theme={theme}
            reducedMotion={reducedMotion}
            telemetryFrozen={telemetryFrozen}
          />
        ))}
      </div>
    );
  }

  // Team Mode: uses CSS Grid when gridColumns is explicitly set (or all teams have 1 column),
  // otherwise flex-wrap so mixed-width multi-column teams wrap naturally without wasting space.
  const useTeamGrid = Boolean(data.gridColumns) || maxTeamSize <= 4;

  return (
    <div
      data-overlay-mode="team"
      data-participant-count={participants.length}
      data-team-count={teams.length}
      style={
        useTeamGrid
          ? {
              display: "grid",
              gridTemplateColumns: `repeat(${metrics.teamGridColumns}, auto)`,
              gridAutoRows: "min-content",
              alignItems: "start",
              alignContent: "start",
              justifyContent: "start",
              gap: `${metrics.teamGapPx}px`,
              width: "fit-content",
              height: "fit-content",
              maxWidth: `${metrics.maxWidth}px`,
              maxHeight: `${metrics.maxHeight}px`,
              overflow: "hidden",
            }
          : {
              display: "flex",
              flexWrap: "wrap",
              alignItems: "flex-start",
              alignContent: "flex-start",
              justifyContent: "flex-start",
              gap: `${metrics.teamGapPx}px`,
              width: "fit-content",
              height: "fit-content",
              maxWidth: `${metrics.maxWidth}px`,
              maxHeight: `${metrics.maxHeight}px`,
              overflow: "hidden",
            }
      }
    >
      {teams.map((team) => (
        <TeamCompactGroup
          key={team.teamId}
          team={team}
          totalTeams={teams.length}
          metrics={metrics}
          visibility={visibility}
          showTeamName={data.showTeamName ?? true}
          showTeamLogo={data.showTeamLogo ?? true}
          showTeamColor={data.showTeamColor ?? true}
          canvasPreset={data.canvasPreset || "1080p"}
          manualColumns={data.gridColumns ?? null}
          theme={theme}
          reducedMotion={reducedMotion}
          telemetryFrozen={telemetryFrozen}
        />
      ))}
    </div>
  );
}
