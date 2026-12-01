"use client";

import Image from "next/image";
import type { ComputedLayoutMetrics, NormalizedParticipant } from "@/lib/overlayLayout";
import { getGateBadgeStyle } from "@/lib/overlayLayout";
import type { ThemeTokens } from "@/lib/themes";
import { hexToRgba } from "@/lib/themes";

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
}

export function ParticipantCompactCard({
  participant,
  metrics,
  visibility,
  theme,
  accentColorOverride,
}: ParticipantCompactCardProps) {
  const gateStyle = participant.gateNumber ? getGateBadgeStyle(participant.gateNumber) : null;
  const avatarRadius =
    visibility.umaImageStyle === "circle"
      ? "9999px"
      : visibility.umaImageStyle === "square"
      ? "2px"
      : "8px";

  const showPrimaryRow = visibility.showPlayerName || (visibility.showRunningStyle && participant.runningStyle);
  const showSecondaryRow =
    visibility.showUmaName || (visibility.showOutfitName && Boolean(participant.uma?.outfitName));

  const accentBarColor =
    accentColorOverride || participant.uma?.accentColor || theme.primaryDeep;

  return (
    <div
      className="flex items-center overflow-hidden transition-all"
      style={{
        width: "100%",
        minWidth: `${metrics.cardMinWidthPx}px`,
        maxWidth: `${metrics.cardMaxWidthPx}px`,
        padding: `${metrics.cardPadY}px ${metrics.cardPadX}px`,
        gap: `${Math.max(6, Math.round(metrics.gapPx * 1.05))}px`,
        borderRadius: "10px",
        backgroundColor: hexToRgba(theme.surface, theme.isDark ? 0.94 : 0.96),
        border: `1px solid ${theme.border}`,
        boxShadow: theme.isDark
          ? "0 2px 8px rgba(0,0,0,0.35)"
          : "0 2px 8px rgba(36, 107, 75, 0.08)",
      }}
    >
      {/* Left accent pip */}
      <div
        className="shrink-0 rounded-full"
        style={{
          width: "3px",
          height: `${Math.max(24, Math.round(metrics.portraitPx * 0.78))}px`,
          backgroundColor: accentBarColor,
        }}
      />

      {/* Gate number badge */}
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
          title={participant.gateNumber ? `Gate ${participant.gateNumber}` : "No gate assigned"}
        >
          {participant.gateNumber ?? "–"}
        </div>
      )}

      {/* Uma portrait */}
      {visibility.showPortrait && (
        <div
          className="relative shrink-0 overflow-hidden"
          style={{
            width: `${metrics.portraitPx}px`,
            height: `${metrics.portraitPx}px`,
            borderRadius: avatarRadius,
            backgroundColor: theme.surfaceMuted,
            border: `1.5px solid ${theme.border}`,
          }}
        >
          {participant.uma?.avatarImg ? (
            <Image
              src={participant.uma.avatarImg}
              alt={participant.uma.characterName}
              fill
              sizes={`${metrics.portraitPx}px`}
              className={
                visibility.umaImageStyle === "render" ? "object-contain p-0.5" : "object-cover"
              }
            />
          ) : (
            <div
              className="w-full h-full flex items-center justify-center font-bold"
              style={{
                fontSize: `${metrics.metaFontPx}px`,
                color: theme.textMuted,
              }}
            >
              ?
            </div>
          )}
        </div>
      )}

      {/* Text stack: Player + Running Style on top, Character + Outfit below */}
      <div className="min-w-0 flex-1 flex flex-col justify-center" style={{ gap: "2px" }}>
        {showPrimaryRow && (
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            {visibility.showPlayerName && (
              <span
                className="font-extrabold truncate font-display leading-tight"
                style={{
                  fontSize: `${metrics.playerFontPx}px`,
                  color: theme.text,
                }}
              >
                {participant.playerName}
              </span>
            )}

            {visibility.showRunningStyle && participant.runningStyle && (
              <span
                className="shrink-0 font-bold uppercase tracking-wide rounded px-1.5 py-0.5 leading-none"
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

        {showSecondaryRow && (
          <div className="flex items-center gap-1.5 min-w-0 leading-tight">
            {visibility.showUmaName && (
              <span
                className="font-semibold truncate"
                style={{
                  fontSize: `${metrics.umaFontPx}px`,
                  color: theme.primaryDeep,
                }}
              >
                {participant.uma?.characterName || "No Uma Selected"}
              </span>
            )}

            {visibility.showOutfitName && participant.uma?.outfitName && (
              <span
                className="truncate font-medium"
                style={{
                  fontSize: `${metrics.metaFontPx}px`,
                  color: theme.textMuted,
                }}
              >
                {visibility.showUmaName ? `· ${participant.uma.outfitName}` : participant.uma.outfitName}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
