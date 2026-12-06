"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import { CompactRosterContent } from "@/components/overlay/CompactRosterContent";
import { RealTimePositionBoard } from "@/components/overlay/RealTimePositionBoard";
import {
  extractMatchParticipants,
  getAlignmentClasses,
  getCanvasDimensions,
  resolveEffectiveDisplayMode,
} from "@/lib/overlayLayout";
import { computePositionBoardLayout } from "@/lib/positionBoardLayout";
import { hexToRgba, resolveThemeTokens } from "@/lib/themes";
import { resolveOverlayAnimation } from "@/lib/animations";
import { decodeRoomGroundCondition, decodeRoomWeather } from "@/lib/umaImages";
import { Trophy, Flame, Radio } from "lucide-react";

interface LiveOverlayProps {
  data: OverlayData;
  connectionStatus?: "connected" | "connecting" | "error";
}

/**
 * LIVE RACE HUD
 *
 * Strictly separates TWO distinct simultaneous layouts while keeping center gameplay 100% transparent:
 *  A. Roster Layout (`CompactRosterContent`): stable card grid with consistent Identity No., Player,
 *     Uma Name, Character+Costume artwork, current live rank, status icons, and Team info.
 *  B. Real-Time Position Board (`RealTimePositionBoard`): docked leaderboard showing ONLY consistent
 *     2-digit Identity Numbers + ordinal live ranks + smooth overtake transitions + status FX.
 */
export function LiveOverlay({ data, connectionStatus = "connected" }: LiveOverlayProps) {
  const match = data.currentMatch;
  const tournament = data.tournament;
  const confirmedRoom = data.confirmedRoom ?? null;
  const { participants } = extractMatchParticipants(data);

  if (!match && participants.length === 0 && !confirmedRoom && !data.liveRace) {
    return null; // transparent in OBS
  }

  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);
  const viewportClass =
    data.canvasPreset === "720p"
      ? "overlay-viewport-720p"
      : data.canvasPreset === "vertical"
        ? "overlay-viewport-vertical"
        : "overlay-viewport";

  const is720p = data.canvasPreset === "720p";
  const showHeader = data.showTournamentHeader ?? data.showEventHeader ?? true;
  const showTrack = data.showTrackInfo ?? true;
  const showRoster = data.showRosterPanel ?? true;
  const effectiveMode = resolveEffectiveDisplayMode(data);
  const align = getAlignmentClasses(data.overlayAlign || "bottom-left");
  const liveWeather = decodeRoomWeather(confirmedRoom?.weather);
  const liveGround = decodeRoomGroundCondition(confirmedRoom?.groundCondition);
  const trackConditionLabel = liveGround || match?.trackCondition || null;
  const trackWeatherLabel = liveWeather || match?.weather || null;

  // Race Roster Stability Exception: anim.idleEnabled is ALWAYS false for Live Race
  const anim = resolveOverlayAnimation(data, "live");
  const reducedMotion = !anim.transitionsEnabled || Boolean(data.reducedMotion);
  const isFrozen =
    connectionStatus === "error" ||
    data.liveRace?.status === "DISCONNECTED" ||
    Boolean(data.liveRace?.stale);

  const liveRunnerCount = data.liveRace?.runners?.length ?? 0;
  const boardCount = Math.min(18, liveRunnerCount > 0 ? liveRunnerCount : participants.length);
  const hasBoardEntries = boardCount > 0;
  const rosterAlignRight = (data.overlayAlign || "").endsWith("right");

  const { width: canvasWidth } = getCanvasDimensions(data.canvasPreset || "1080p");
  const boardLayout = computePositionBoardLayout(boardCount, {
    is720p,
    isVertical: data.canvasPreset === "vertical",
  });
  const horizontalPad = is720p ? 40 : 56;
  const rosterMaxWidthOverride = hasBoardEntries
    ? Math.max(320, canvasWidth - horizontalPad - boardLayout.boardWidth - 20)
    : undefined;

  return (
    <div
      data-animations={anim.transitionsEnabled ? "on" : "off"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      data-telemetry-frozen={isFrozen ? "true" : "false"}
      data-idle="off"
      data-float="off"
      data-race-roster="stable"
      className={`${viewportClass} flex flex-col justify-between pointer-events-none select-none`}
      style={{
        backgroundColor: data.opaqueBackground ? theme.background : "transparent",
        padding: is720p ? "14px 20px" : "20px 28px",
      }}
    >
      {/* Top Broadcast Strip */}
      {(showHeader || showTrack) && (
        <div
          className={`w-full flex justify-between items-start gap-3 ${
            !reducedMotion ? "uma-live-strip-in" : ""
          }`}
        >
          {showHeader ? (
            <div
              className="inline-flex items-center gap-2.5 rounded-xl backdrop-blur-md"
              style={{
                width: "fit-content",
                padding: is720p ? "6px 12px" : "8px 16px",
                backgroundColor: hexToRgba(theme.surface, theme.isDark ? 0.94 : 0.96),
                borderTop: `1.5px solid ${theme.border}`,
                borderRight: `1.5px solid ${theme.border}`,
                borderBottom: `1.5px solid ${theme.border}`,
                borderLeft: `4px solid ${theme.primaryDeep}`,
                boxShadow: theme.isDark
                  ? "0 6px 18px rgba(0,0,0,0.45)"
                  : "0 6px 18px rgba(36, 107, 75, 0.12)",
              }}
            >
              <div
                className="rounded-lg flex items-center justify-center shrink-0"
                style={{
                  width: is720p ? "26px" : "30px",
                  height: is720p ? "26px" : "30px",
                  backgroundColor: theme.secondary,
                  border: `1px solid ${theme.border}`,
                }}
              >
                <Trophy
                  className={is720p ? "w-3.5 h-3.5" : "w-4 h-4"}
                  style={{ color: theme.primaryDeep }}
                />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span
                    className="font-black font-display tracking-wider uppercase"
                    style={{
                      fontSize: is720p ? "9px" : "10px",
                      color: theme.primaryDeep,
                    }}
                  >
                    {tournament.day || "LIVE"}
                  </span>
                  <span className="w-1 h-1 rounded-full" style={{ backgroundColor: theme.border }} />
                  <span
                    className="font-bold"
                    style={{
                      fontSize: is720p ? "9px" : "10px",
                      color: theme.textMuted,
                    }}
                  >
                    {match?.group.name || confirmedRoom?.roomName || "LIVE ROOM"}
                  </span>
                  {confirmedRoom && (
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-bold"
                      style={{
                        fontSize: "9px",
                        backgroundColor: "rgba(56, 189, 248, 0.14)",
                        color: "#7DD3FC",
                        border: "1px solid rgba(56, 189, 248, 0.3)",
                      }}
                    >
                      <Radio className="w-2.5 h-2.5" />
                      #{confirmedRoom.roomId}
                    </span>
                  )}
                </div>
                <h2
                  className="font-black font-display tracking-tight leading-tight"
                  style={{
                    fontSize: is720p ? "13px" : "16px",
                    color: theme.text,
                  }}
                >
                  {tournament.name}
                </h2>
              </div>
            </div>
          ) : (
            <div />
          )}

          {showTrack && (match || confirmedRoom) ? (
            <div
              className="inline-flex items-center gap-2.5 rounded-xl backdrop-blur-md"
              style={{
                width: "fit-content",
                padding: is720p ? "6px 12px" : "8px 14px",
                backgroundColor: hexToRgba(theme.surface, theme.isDark ? 0.94 : 0.96),
                border: `1.5px solid ${theme.border}`,
                boxShadow: theme.isDark
                  ? "0 6px 18px rgba(0,0,0,0.45)"
                  : "0 6px 18px rgba(36, 107, 75, 0.12)",
              }}
            >
              <div className="flex flex-col items-end">
                <span
                  className="uppercase font-bold leading-none"
                  style={{ fontSize: "9px", color: theme.textMuted }}
                >
                  {[match?.trackName, trackWeatherLabel, trackConditionLabel]
                    .filter(Boolean)
                    .join(" · ") || confirmedRoom?.roomName || "MEJICHAN LIVE"}
                </span>
                <div className="flex items-center gap-1 mt-0.5">
                  <Flame className="w-3.5 h-3.5" style={{ color: theme.primaryDeep }} />
                  <span
                    className="font-black uppercase font-display"
                    style={{
                      fontSize: is720p ? "11px" : "13px",
                      color: theme.text,
                    }}
                  >
                    {match
                      ? `${match.raceType} · ${data.liveRace?.courseDistance || match.distance}m`
                      : data.liveRace?.courseDistance
                      ? `${data.liveRace.courseDistance}m`
                      : `${participants.length} Runners`}
                  </span>
                </div>
              </div>
              {match && (
                <div
                  className="px-2 py-1 rounded-md font-extrabold font-display leading-none"
                  style={{
                    fontSize: is720p ? "10px" : "11px",
                    backgroundColor: theme.primaryDeep,
                    color: theme.primaryForeground,
                  }}
                >
                  M{match.matchNumber < 10 ? `0${match.matchNumber}` : match.matchNumber}
                </div>
              )}
            </div>
          ) : (
            <div />
          )}
        </div>
      )}

      {/* Dual Docked Area (Layout A: Roster + Layout B: Real-Time Position Board), Center 100% Transparent */}
      <div
        data-race-roster="stable"
        className={`flex-1 min-h-0 w-full flex items-end justify-between gap-4 pt-3 ${
          rosterAlignRight ? "flex-row-reverse" : "flex-row"
        }`}
      >
        {/* Layout A: Stable Roster Panel */}
        <div className={`min-w-0 flex ${align.justify} ${align.items}`}>
          {showRoster && effectiveMode && participants.length > 0 && (
            <div className={!reducedMotion ? "uma-roster-once" : ""}>
              <CompactRosterContent
                data={data}
                theme={theme}
                maxWidthOverride={rosterMaxWidthOverride}
                reducedMotion={reducedMotion}
                telemetryFrozen={isFrozen}
              />
            </div>
          )}
        </div>

        {/* Layout B: Real-Time Position Board */}
        <div className="shrink-0 flex items-end">
          {hasBoardEntries && (
            <RealTimePositionBoard
              data={data}
              connectionStatus={connectionStatus}
              reducedMotion={reducedMotion}
            />
          )}
        </div>
      </div>
    </div>
  );
}
