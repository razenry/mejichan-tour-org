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
import {
  decodeRoomGroundCondition,
  decodeRoomWeather,
  resolveUmaImageUrls,
} from "@/lib/umaImages";
import { UmaArtwork } from "@/components/overlay/UmaArtwork";
import { Trophy, Flame, Radio } from "lucide-react";

interface LiveOverlayProps {
  data: OverlayData;
}

export function LiveOverlay({ data }: LiveOverlayProps) {
  const match = data.currentMatch;
  const tournament = data.tournament;
  const confirmedRoom = data.confirmedRoom ?? null;
  const { participants } = extractMatchParticipants(data);

  if (!match && participants.length === 0 && !confirmedRoom) {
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

  return (
    <div
      data-animations={anim.transitionsEnabled ? "on" : "off"}
      data-idle="off"
      data-float="off"
      data-race-roster="stable"
      className={`${viewportClass} flex flex-col justify-between pointer-events-none select-none`}
      style={{
        backgroundColor: data.opaqueBackground ? theme.background : "transparent",
        padding: is720p ? "14px 20px" : "20px 28px",
      }}
    >
      {/* Top Broadcast Strip (compact, content-sized widgets on left & right) */}
      {(showHeader || showTrack) && (
        <div className="w-full flex justify-between items-start gap-3">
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

      {/* Content-driven compact roster panel aligned anywhere in the viewport via overlayAlign.
          MANDATORY RACE STABILITY EXCEPTION: plays subtle one-time fade on mount ONLY, then stays 100% static! */}
      <div
        data-race-roster="stable"
        className={`flex-1 min-h-0 w-full flex ${align.justify} ${align.items} pt-3`}
      >
        {showRoster && effectiveMode && participants.length > 0 && (
          <div className={anim.transitionsEnabled ? "uma-roster-once" : ""}>
            <CompactRosterContent data={data} theme={theme} />
          </div>
        )}
      </div>

      {/* Live Telemetry Standings Strip (shown only when Mejichan/bridge reports live race standings) */}
      {data.liveRace && data.liveRace.standings.length > 0 && (
        <div
          className="mt-2 px-4 py-2 rounded-xl flex items-center justify-between gap-4 backdrop-blur-md"
          style={{
            backgroundColor: "rgba(9, 8, 13, 0.88)",
            border: "1px solid rgba(255, 255, 255, 0.12)",
          }}
        >
          <div className="flex items-center gap-2 shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-[11px] font-black font-display uppercase tracking-widest text-amber-300">
              LIVE ORDER
            </span>
            {data.liveRace.simulated && (
              <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-400/40">
                SIMULATED
              </span>
            )}
            {data.liveRace.stale && (
              <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-red-500/20 text-red-300 border border-red-400/40">
                STALE
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 overflow-hidden">
            {data.liveRace.standings.slice(0, 6).map((s) => {
              const runner = data.liveRace?.runners.find((r) => r.gate === s.gate);
              const matchedParticipant = participants.find(
                (p) =>
                  p.gateNumber === s.gate ||
                  (runner?.charaName &&
                    p.uma?.characterName.toLowerCase() === runner.charaName.toLowerCase())
              );
              const thumbUrls = matchedParticipant?.uma?.portraitCandidates?.length
                ? matchedParticipant.uma.portraitCandidates
                : resolveUmaImageUrls({ charaId: runner?.charaId ?? null }).portraitCandidates;

              return (
                <div
                  key={s.gate}
                  className="px-2.5 py-1 rounded-lg flex items-center gap-2 text-xs font-bold shrink-0"
                  style={{
                    backgroundColor:
                      s.rank === 1 ? "rgba(250, 204, 21, 0.18)" : "rgba(255, 255, 255, 0.06)",
                    border:
                      s.rank === 1
                        ? "1px solid rgba(250, 204, 21, 0.45)"
                        : "1px solid rgba(255, 255, 255, 0.08)",
                  }}
                >
                  <span className="font-mono font-black text-amber-300">#{s.rank}</span>
                  {thumbUrls.length > 0 && (
                    <div className="w-6 h-6 rounded-full overflow-hidden border border-white/15 bg-black/40 shrink-0">
                      <UmaArtwork
                        urls={thumbUrls}
                        alt={runner?.charaName ?? `Gate ${s.gate}`}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  )}
                  <span className="text-white truncate max-w-[120px]">
                    {runner?.charaName ?? `Gate ${s.gate}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
