"use client";

import { memo } from "react";
import type { ComputedLayoutMetrics, NormalizedParticipant } from "@/lib/overlayLayout";
import { getGateBadgeStyle } from "@/lib/overlayLayout";
import type { ThemeTokens } from "@/lib/themes";
import { hexToRgba } from "@/lib/themes";
import { UmaArtwork } from "@/components/overlay/UmaArtwork";
import {
  resolveDominantBarStatus,
  RunnerStatusIndicators,
  STATUS_VISUAL_THEME,
} from "@/components/overlay/RunnerStatusIndicators";
import { formatOrdinal } from "@/components/overlay/RealTimePositionBoard";

export interface ParticipantFieldVisibility {
  showGateNumbers: boolean;
  showPortrait: boolean;
  showPlayerName: boolean;
  showRunningStyle: boolean;
  showUmaName: boolean;
  showOutfitName: boolean;
  umaImageStyle: "portrait" | "square" | "circle" | "render";
}

interface ParticipantCompactCardProps {
  participant: NormalizedParticipant;
  metrics: ComputedLayoutMetrics;
  visibility: ParticipantFieldVisibility;
  theme: ThemeTokens;
  accentColorOverride?: string | null;
  reducedMotion?: boolean;
  telemetryFrozen?: boolean;
}

export const ParticipantCompactCard = memo(function ParticipantCompactCard({
  participant,
  metrics,
  visibility,
  theme,
  accentColorOverride,
  reducedMotion = false,
  telemetryFrozen = false,
}: ParticipantCompactCardProps) {
  const gateStyle = participant.gateNumber ? getGateBadgeStyle(participant.gateNumber) : null;
  const avatarRadius =
    visibility.umaImageStyle === "circle"
      ? "9999px"
      : visibility.umaImageStyle === "square"
      ? "2px"
      : "8px";

  const showPrimaryRow =
    visibility.showPlayerName || (visibility.showRunningStyle && Boolean(participant.runningStyle));
  const showUmaRow = visibility.showUmaName;
  const showOutfitRow = visibility.showOutfitName;

  const accentBarColor =
    accentColorOverride || participant.uma?.accentColor || theme.primaryDeep;

  // Consistent vertical height so every participant card aligns identically across columns & rows
  const lineCount =
    (showPrimaryRow ? 1 : 0) + (showUmaRow ? 1 : 0) + (showOutfitRow ? 1 : 0);
  const textBlockMinHeight =
    lineCount >= 3
      ? Math.round(metrics.playerFontPx * 1.25 + metrics.umaFontPx * 1.25 + metrics.metaFontPx * 1.25 + 6)
      : Math.max(metrics.portraitPx, Math.round(metrics.playerFontPx * 1.25 + metrics.umaFontPx * 1.25 + 4));

  const identityCode =
    participant.identityCode ??
    (participant.identityNumber != null
      ? String(participant.identityNumber).padStart(2, "0")
      : participant.gateNumber != null
        ? String(participant.gateNumber).padStart(2, "0")
        : "–");
  const liveRank = participant.liveRank ?? null;
  const liveStatuses = participant.liveStatuses ?? [];
  const rankDelta = participant.liveRankDelta ?? 0;
  const isOvertaking = rankDelta > 0 && !participant.liveFinished;
  const isDropping = rankDelta < 0 && !participant.liveFinished;
  const hasSkillActive = liveStatuses.some((s) => s.kind === "skill_activation");
  const dominantStatus = participant.liveFinished ? null : resolveDominantBarStatus(liveStatuses);
  const dominantTheme = dominantStatus ? STATUS_VISUAL_THEME[dominantStatus.kind] : null;
  const isPortraitHighlighted =
    !reducedMotion &&
    !telemetryFrozen &&
    (Boolean(participant.isAccelerating) || hasSkillActive || dominantStatus?.kind === "recovery");
  const cardPulseCls =
    reducedMotion || telemetryFrozen
      ? ""
      : isOvertaking
        ? "uma-roster-card-overtake"
        : isDropping
          ? "uma-roster-card-drop"
          : "";

  return (
    <div
      data-identity-code={identityCode}
      data-live-rank={liveRank ?? "pending"}
      className={`uma-roster-card relative flex items-center overflow-hidden ${cardPulseCls}`}
      style={{
        width: `${metrics.cardWidthPx}px`,
        minWidth: `${metrics.cardWidthPx}px`,
        maxWidth: `${metrics.cardWidthPx}px`,
        minHeight: `${Math.max(metrics.portraitPx, textBlockMinHeight) + metrics.cardPadY * 2}px`,
        padding: `${metrics.cardPadY}px ${metrics.cardPadX}px`,
        gap: `${Math.max(7, Math.round(metrics.gapPx * 1.1))}px`,
        borderRadius: "10px",
        backgroundColor: hexToRgba(theme.surface, theme.isDark ? 0.94 : 0.97),
        border: dominantTheme
          ? `1px solid ${dominantTheme.barBorder}`
          : isOvertaking
            ? "1px solid rgba(52, 211, 153, 0.52)"
            : `1px solid ${theme.border}`,
        boxShadow:
          dominantTheme && dominantTheme.barShadow !== "none"
            ? dominantTheme.barShadow
            : theme.isDark
              ? "0 2px 8px rgba(0,0,0,0.35)"
              : "0 2px 8px rgba(36, 107, 75, 0.08)",
      }}
    >
      {/* Subtle elemental sheen overlay inside live roster card when status active */}
      {dominantTheme && dominantTheme.barOverlayClass && !reducedMotion && !telemetryFrozen && (
        <div
          aria-hidden="true"
          className={`${dominantTheme.barOverlayClass} pointer-events-none absolute inset-0 opacity-45`}
        />
      )}
      {/* Left accent pip */}
      <div
        className="shrink-0 rounded-full"
        style={{
          width: "3.5px",
          height: `${Math.max(28, Math.round(metrics.portraitPx * 0.85))}px`,
          backgroundColor: accentBarColor,
        }}
      />

      {/* Consistent 2-digit Identity / Gate badge (matches Live Position Board) */}
      {visibility.showGateNumbers && (
        <div
          className="shrink-0 flex items-center justify-center font-mono font-black rounded-md"
          style={{
            width: `${metrics.gatePx}px`,
            height: `${metrics.gatePx}px`,
            fontSize: `${Math.max(10, metrics.metaFontPx)}px`,
            backgroundColor: gateStyle ? gateStyle.bg : theme.surfaceMuted,
            color: gateStyle ? gateStyle.text : theme.textMuted,
            border: `1.5px solid ${gateStyle ? gateStyle.border : theme.border}`,
            lineHeight: 1,
          }}
          title={
            participant.gateNumber
              ? `No. ${identityCode} (Gate ${participant.gateNumber})`
              : `No. ${identityCode}`
          }
        >
          {identityCode}
        </div>
      )}

      {/* Uma portrait */}
      {visibility.showPortrait && (
        <div
          className={`uma-roster-portrait relative shrink-0 overflow-hidden ${
            isPortraitHighlighted ? "uma-roster-portrait-active" : ""
          }`}
          style={{
            width: `${metrics.portraitPx}px`,
            height: `${metrics.portraitPx}px`,
            borderRadius: avatarRadius,
            backgroundColor: theme.surfaceMuted,
            border: participant.isAccelerating
              ? "1.5px solid rgba(250, 204, 21, 0.78)"
              : hasSkillActive
                ? "1.5px solid rgba(192, 132, 252, 0.75)"
                : `1.5px solid ${theme.border}`,
            boxShadow: participant.isAccelerating
              ? "0 0 10px rgba(250, 204, 21, 0.45)"
              : hasSkillActive
                ? "0 0 10px rgba(192, 132, 252, 0.4)"
                : undefined,
          }}
        >
          <UmaArtwork
            urls={
              visibility.umaImageStyle === "render"
                ? participant.uma?.standeeCandidates ?? [
                    participant.uma?.renderImg,
                    participant.uma?.avatarImg,
                  ]
                : participant.uma?.portraitCandidates ?? [
                    participant.uma?.avatarImg,
                    participant.uma?.renderImg,
                  ]
            }
            alt={participant.uma?.characterName || participant.playerName}
            className={
              visibility.umaImageStyle === "render"
                ? "w-full h-full object-contain p-0.5"
                : "w-full h-full object-cover object-top"
            }
            fallback={
              <div
                className="w-full h-full flex items-center justify-center font-bold"
                style={{
                  fontSize: `${metrics.metaFontPx}px`,
                  color: theme.textMuted,
                }}
              >
                ?
              </div>
            }
          />
        </div>
      )}

      {/* Dedicated non-wrapping lines: Player + Style | Character Name | Outfit Name */}
      <div
        className="min-w-0 flex-1 flex flex-col justify-center"
        style={{ gap: "2px", minHeight: `${textBlockMinHeight}px` }}
      >
        {showPrimaryRow && (
          <div className="flex items-center justify-between gap-2 min-w-0">
            {visibility.showPlayerName && (
              <span
                className="font-extrabold whitespace-nowrap truncate font-display leading-tight"
                style={{
                  fontSize: `${metrics.playerFontPx}px`,
                  color: theme.text,
                }}
                title={participant.playerName}
              >
                {participant.playerName}
              </span>
            )}

            {visibility.showRunningStyle && participant.runningStyle && (
              <span
                className="shrink-0 font-bold uppercase tracking-wide whitespace-nowrap rounded px-1.5 py-0.5 leading-none"
                style={{
                  fontSize: `${Math.max(8, metrics.metaFontPx - 1)}px`,
                  backgroundColor: participant.runningStyle.bg,
                  color: participant.runningStyle.text,
                  border: `1px solid ${participant.runningStyle.border}`,
                }}
              >
                {participant.runningStyle.label}
              </span>
            )}
          </div>
        )}

        {showUmaRow && (
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span
              className="font-bold whitespace-nowrap truncate leading-tight block"
              style={{
                fontSize: `${metrics.umaFontPx}px`,
                color: theme.primaryDeep,
              }}
              title={participant.uma?.characterName || "No Uma Selected"}
            >
              {participant.uma?.characterName || "No Uma Selected"}
            </span>
            {liveRank !== null && (
              <span
                key={liveRank}
                className={`shrink-0 font-mono font-black rounded px-1.5 py-0.5 leading-none ${
                  !reducedMotion && !telemetryFrozen && rankDelta !== 0 ? "uma-rank-pop" : ""
                }`}
                style={{
                  fontSize: `${Math.max(9, metrics.metaFontPx - 1)}px`,
                  backgroundColor:
                    liveRank === 1
                      ? "rgba(250, 204, 21, 0.22)"
                      : "rgba(255, 255, 255, 0.08)",
                  color:
                    liveRank === 1
                      ? "#FACC15"
                      : liveRank === 2
                        ? "#E2E8F0"
                        : liveRank === 3
                          ? "#FB923C"
                          : theme.text,
                  border:
                    liveRank === 1
                      ? "1px solid rgba(250, 204, 21, 0.55)"
                      : `1px solid ${theme.border}`,
                }}
              >
                {participant.liveFinished ? `FIN ${formatOrdinal(liveRank)}` : formatOrdinal(liveRank)}
              </span>
            )}
          </div>
        )}

        {showOutfitRow && (
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span
              className="font-medium whitespace-nowrap truncate leading-tight block"
              style={{
                fontSize: `${metrics.metaFontPx}px`,
                color: theme.textMuted,
              }}
              title={
                participant.uma?.outfitName ||
                (participant.uma?.rankScore != null
                  ? `Score ${participant.uma.rankScore.toLocaleString()}`
                  : "Original")
              }
            >
              {participant.uma?.outfitName ||
                (participant.uma?.rankScore != null
                  ? `★ ${participant.uma.rankScore.toLocaleString()}`
                  : participant.uma
                  ? "Original"
                  : "—")}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {liveStatuses.length > 0 && (
                <RunnerStatusIndicators
                  statuses={liveStatuses}
                  compact={true}
                  reducedMotion={reducedMotion}
                  frozen={telemetryFrozen}
                />
              )}
              {liveStatuses.length === 0 &&
                participant.uma?.outfitName &&
                participant.uma?.rankScore != null && (
                  <span
                    className="shrink-0 font-mono font-bold leading-none"
                    style={{
                      fontSize: `${Math.max(8, metrics.metaFontPx - 1)}px`,
                      color: theme.accentYellow,
                    }}
                  >
                    ★ {participant.uma.rankScore.toLocaleString()}
                  </span>
                )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
