"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import { CompactRosterContent } from "@/components/overlay/CompactRosterContent";
import {
  extractMatchParticipants,
  getAlignmentClasses,
  resolveEffectiveDisplayMode,
} from "@/lib/overlayLayout";
import { hexToRgba, resolveThemeTokens } from "@/lib/themes";
import { resolveOverlayAnimation } from "@/lib/animations";
import { Sun, Cloud, CloudRain, Snowflake, Trophy } from "lucide-react";

interface LobbyOverlayProps {
  data: OverlayData;
}

export function LobbyOverlay({ data }: LobbyOverlayProps) {
  const match = data.currentMatch;
  const tournament = data.tournament;
  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);

  const viewportClass =
    data.canvasPreset === "720p"
      ? "overlay-viewport-720p"
      : data.canvasPreset === "vertical"
      ? "overlay-viewport-vertical"
      : "overlay-viewport";

  const is720p = data.canvasPreset === "720p";

  if (!match) {
    return (
      <div
        className={`${viewportClass} flex items-center justify-center select-none`}
        style={{
          backgroundColor: data.opaqueBackground ? theme.background : "transparent",
        }}
      >
        <div
          className="p-6 rounded-2xl text-center max-w-md backdrop-blur-md"
          style={{
            backgroundColor: hexToRgba(theme.surface, 0.96),
            border: `1.5px solid ${theme.border}`,
            boxShadow: "0 12px 32px rgba(36, 107, 75, 0.14)",
          }}
        >
          <Trophy className="w-10 h-10 mx-auto mb-2.5" style={{ color: theme.primaryDeep }} />
          <h2 className="text-lg font-black font-display" style={{ color: theme.text }}>
            No Match Published Yet
          </h2>
          <p className="text-xs mt-1.5" style={{ color: theme.textMuted }}>
            Select and publish a match in Match Control to display the lineup here.
          </p>
        </div>
      </div>
    );
  }

  const showHeader = data.showTournamentHeader ?? data.showEventHeader ?? true;
  const showTrack = data.showTrackInfo ?? true;
  const showRoster = data.showRosterPanel ?? true;
  const effectiveMode = resolveEffectiveDisplayMode(data);
  const { participants, teams } = extractMatchParticipants(data);
  const align = getAlignmentClasses(data.overlayAlign || "bottom-left");

  const getWeatherIcon = (w: string) => {
    switch (w.toLowerCase()) {
      case "rainy":
        return <CloudRain className="w-3.5 h-3.5" style={{ color: theme.accentBlue }} />;
      case "cloudy":
        return <Cloud className="w-3.5 h-3.5" style={{ color: theme.textMuted }} />;
      case "snowy":
        return <Snowflake className="w-3.5 h-3.5" style={{ color: theme.accentBlue }} />;
      default:
        return <Sun className="w-3.5 h-3.5" style={{ color: theme.accentYellow }} />;
    }
  };

  const anim = resolveOverlayAnimation(
    data,
    effectiveMode === "individual" ? "individual" : "lobby"
  );

  return (
    <div
      data-animations={anim.transitionsEnabled ? "on" : "off"}
      data-idle={anim.idleEnabled ? "on" : "off"}
      className={`${viewportClass} flex ${align.justify} ${align.items} select-none`}
      style={{
        backgroundColor: data.opaqueBackground ? theme.background : "transparent",
        padding: is720p ? "16px 20px" : "24px 32px",
      }}
    >
      {/* Content-sized master stack: occupies ONLY what the header + participants need! */}
      <div
        className="uma-stagger-in flex flex-col"
        style={{
          width: "fit-content",
          height: "fit-content",
          maxWidth: "100%",
          maxHeight: "100%",
          gap: is720p ? "10px" : "14px",
        }}
      >
        {/* Compact Header + Track Ribbon */}
        {(showHeader || showTrack) && (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl backdrop-blur-md"
            style={{
              width: "fit-content",
              minWidth: "min(100%, 420px)",
              maxWidth: "100%",
              padding: is720p ? "8px 14px" : "10px 18px",
              backgroundColor: hexToRgba(theme.surface, theme.isDark ? 0.94 : 0.96),
              borderTop: `1.5px solid ${theme.border}`,
              borderRight: `1.5px solid ${theme.border}`,
              borderBottom: `1.5px solid ${theme.border}`,
              borderLeft: `4px solid ${theme.primaryDeep}`,
              boxShadow: theme.isDark
                ? "0 8px 24px rgba(0,0,0,0.45)"
                : "0 8px 24px rgba(36, 107, 75, 0.12)",
            }}
          >
            {showHeader && (
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    width: is720p ? "30px" : "34px",
                    height: is720p ? "30px" : "34px",
                    backgroundColor: theme.secondary,
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  <Trophy className="w-4 h-4" style={{ color: theme.primaryDeep }} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded font-extrabold leading-none"
                      style={{
                        backgroundColor: theme.primaryDeep,
                        color: theme.primaryForeground,
                      }}
                    >
                      M{match.matchNumber < 10 ? `0${match.matchNumber}` : match.matchNumber}
                    </span>
                    <span
                      className="text-[11px] font-extrabold tracking-wider uppercase"
                      style={{ color: theme.primaryDeep }}
                    >
                      {match.group.name}
                    </span>
                    <span className="text-[11px]" style={{ color: theme.border }}>
                      •
                    </span>
                    <span className="text-[11px] font-semibold" style={{ color: theme.textMuted }}>
                      {participants.length} {participants.length === 1 ? "Player" : "Players"}
                      {effectiveMode === "team" && teams.length > 0
                        ? ` · ${teams.length} ${teams.length === 1 ? "Team" : "Teams"}`
                        : ""}
                    </span>
                  </div>
                  <h1
                    className="font-black font-display tracking-tight truncate leading-tight mt-0.5"
                    style={{
                      fontSize: is720p ? "15px" : "18px",
                      color: theme.text,
                    }}
                  >
                    {tournament.name}
                  </h1>
                </div>
              </div>
            )}

            {showTrack && (
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <div
                  className="px-2.5 py-1 rounded-lg flex flex-col"
                  style={{
                    backgroundColor: theme.secondary,
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  <span
                    className="text-[9px] uppercase font-bold leading-none"
                    style={{ color: theme.textMuted }}
                  >
                    Course
                  </span>
                  <span className="text-xs font-black font-display" style={{ color: theme.text }}>
                    {match.trackName}{" "}
                    <span className="font-mono" style={{ color: theme.primaryDeep }}>
                      {match.distance}m
                    </span>
                    <span className="font-semibold ml-1" style={{ color: theme.textMuted }}>
                      ({match.raceType})
                    </span>
                  </span>
                </div>

                <div
                  className="px-2.5 py-1 rounded-lg flex items-center gap-1.5"
                  style={{
                    backgroundColor: theme.surfaceMuted,
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  {getWeatherIcon(match.weather)}
                  <span className="text-xs font-bold capitalize" style={{ color: theme.text }}>
                    {match.weather}
                  </span>
                  <span style={{ color: theme.border }}>·</span>
                  <span
                    className="text-xs font-extrabold uppercase"
                    style={{ color: theme.primaryDeep }}
                  >
                    {match.trackCondition}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Main Content-Driven Roster */}
        {showRoster && effectiveMode && (
          participants.length === 0 ? (
            <div
              className="px-5 py-4 rounded-xl text-center backdrop-blur-md"
              style={{
                width: "fit-content",
                backgroundColor: hexToRgba(theme.surface, 0.94),
                border: `1.5px solid ${theme.border}`,
              }}
            >
              <p className="text-xs font-bold" style={{ color: theme.text }}>
                No participants assigned for this match yet.
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: theme.textMuted }}>
                Assign players and Uma characters in Match Control Section C.
              </p>
            </div>
          ) : (
            <CompactRosterContent data={data} theme={theme} />
          )
        )}
      </div>
    </div>
  );
}
