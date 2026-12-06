"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import { CompactRosterContent } from "@/components/overlay/CompactRosterContent";
import {
  extractMatchParticipants,
  getAlignmentClasses,
  getGateBadgeStyle,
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

  const liveRunners = data.liveRace?.runners ?? [];
  const hasLiveTelemetry = Boolean(data.liveRace && liveRunners.length > 0);

  // Merge live telemetry runners with standings rank & participant artwork/trainer info
  const standingsByGate = new Map(
    (data.liveRace?.standings ?? []).map((s) => [s.gate, s]),
  );

  const sortedLiveEntries = liveRunners
    .map((runner) => {
      const standing = standingsByGate.get(runner.gate);
      const matchedParticipant =
        participants.find((p) => p.gateNumber === runner.gate) ??
        participants.find(
          (p) =>
            runner.charaName &&
            p.uma?.characterName.trim().toLowerCase() === runner.charaName.trim().toLowerCase() &&
            (!runner.trainerName ||
              p.playerName.trim().toLowerCase() === runner.trainerName.trim().toLowerCase()),
        ) ??
        participants.find(
          (p) =>
            runner.charaName &&
            p.uma?.characterName.trim().toLowerCase() === runner.charaName.trim().toLowerCase(),
        );

      const resolvedArt = resolveUmaImageUrls({
        cardId: matchedParticipant?.uma?.cardId ?? null,
        charaId: matchedParticipant?.uma?.charaId ?? runner.charaId ?? null,
        dbThumbImg: matchedParticipant?.uma?.avatarImg ?? null,
        dbRenderImg: matchedParticipant?.uma?.renderImg ?? null,
      });

      const liveRank =
        runner.finishOrder && runner.finishOrder > 0
          ? runner.finishOrder
          : standing?.rank ?? runner.curOrder ?? runner.gate;

      return {
        gate: runner.gate,
        liveRank,
        charaName:
          matchedParticipant?.uma?.characterName ||
          runner.charaName ||
          `Gate ${runner.gate}`,
        trainerName:
          matchedParticipant?.playerName || runner.trainerName || "Trainer",
        teamColor: matchedParticipant?.teamColor || theme.primaryDeep,
        runningStyleShort: matchedParticipant?.runningStyle?.shortLabel ?? null,
        distance: runner.distance,
        finished: runner.finished,
        portraitUrls:
          matchedParticipant?.uma?.portraitCandidates?.length
            ? matchedParticipant.uma.portraitCandidates
            : resolvedArt.portraitCandidates,
      };
    })
    .sort((a, b) => a.liveRank - b.liveRank || a.gate - b.gate);

  const useTwoColLiveTower = sortedLiveEntries.length > 9;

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

      {/* Docked Content Area (Center stays 100% transparent for gameplay) */}
      <div
        data-race-roster="stable"
        className={`flex-1 min-h-0 w-full flex ${align.justify} ${align.items} pt-3`}
      >
        {showRoster && hasLiveTelemetry ? (
          /* Real-Time Compact Position Tower (with Uma Photo + Player/Trainer Name) */
          <div
            className="rounded-2xl backdrop-blur-md overflow-hidden"
            style={{
              width: useTwoColLiveTower
                ? is720p
                  ? "520px"
                  : "600px"
                : is720p
                  ? "300px"
                  : "348px",
              backgroundColor: "rgba(9, 8, 13, 0.9)",
              border: "1.5px solid rgba(42, 37, 61, 0.95)",
              boxShadow: "0 14px 36px rgba(0, 0, 0, 0.55)",
            }}
          >
            <div className="px-3 py-2 flex items-center justify-between border-b border-white/[0.08] bg-[#12101A]">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-[10px] font-black font-display uppercase tracking-widest text-amber-300">
                  LIVE POSITIONS
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {data.liveRace?.courseDistance && (
                  <span className="text-[10px] font-mono font-bold text-white/60">
                    {data.liveRace.courseDistance}m
                  </span>
                )}
                {data.liveRace?.simulated && (
                  <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-400/40">
                    SIM
                  </span>
                )}
                {data.liveRace?.stale && (
                  <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-red-500/20 text-red-300 border border-red-400/40">
                    STALE
                  </span>
                )}
              </div>
            </div>

            <div
              className={`p-2 ${
                useTwoColLiveTower ? "grid grid-cols-2 gap-1.5" : "flex flex-col gap-1"
              }`}
            >
              {sortedLiveEntries.map((entry) => {
                const gateStyle = getGateBadgeStyle(entry.gate);
                const isFirst = entry.liveRank === 1;
                const isTop3 = entry.liveRank >= 1 && entry.liveRank <= 3;

                return (
                  <div
                    key={entry.gate}
                    className="px-2 py-1 rounded-xl flex items-center gap-2 min-w-0"
                    style={{
                      backgroundColor: isFirst
                        ? "rgba(250, 204, 21, 0.14)"
                        : isTop3
                          ? "rgba(255, 255, 255, 0.05)"
                          : "rgba(255, 255, 255, 0.025)",
                      border: isFirst
                        ? "1px solid rgba(250, 204, 21, 0.48)"
                        : "1px solid rgba(255, 255, 255, 0.06)",
                    }}
                  >
                    <span
                      className="w-5 text-center font-mono font-black shrink-0"
                      style={{
                        fontSize: is720p ? "11px" : "12px",
                        color: isFirst
                          ? "#FACC15"
                          : entry.liveRank === 2
                            ? "#E2E8F0"
                            : entry.liveRank === 3
                              ? "#FB923C"
                              : "rgba(255,255,255,0.55)",
                      }}
                    >
                      {entry.liveRank}
                    </span>

                    <span
                      className="w-5 h-5 rounded flex items-center justify-center font-mono text-[10px] font-black shrink-0"
                      style={{
                        backgroundColor: gateStyle.bg,
                        color: gateStyle.text,
                        border: `1px solid ${gateStyle.border}`,
                      }}
                    >
                      {entry.gate}
                    </span>

                    <div
                      className={`${
                        is720p ? "w-6 h-6" : "w-7 h-7"
                      } rounded-full overflow-hidden border border-white/15 bg-black/50 shrink-0`}
                    >
                      <UmaArtwork
                        urls={entry.portraitUrls}
                        alt={entry.charaName}
                        className="w-full h-full object-cover object-top"
                        fallback={
                          <div className="w-full h-full flex items-center justify-center text-[9px] font-black text-white/60">
                            {entry.gate}
                          </div>
                        }
                      />
                    </div>

                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="flex items-center gap-1 min-w-0">
                        <span
                          className="font-bold text-white truncate"
                          style={{ fontSize: is720p ? "11px" : "12px" }}
                        >
                          {entry.charaName}
                        </span>
                        {entry.runningStyleShort && (
                          <span className="text-[8px] font-black px-1 py-0.2 rounded bg-white/10 text-white/75 shrink-0">
                            {entry.runningStyleShort}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-semibold text-white/60 truncate">
                        {entry.trainerName}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      {entry.finished ? (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-mono text-[9px] font-black">
                          FIN
                        </span>
                      ) : typeof entry.distance === "number" ? (
                        <span className="font-mono text-[10px] font-bold text-white/55">
                          {Math.round(entry.distance)}m
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          showRoster &&
          effectiveMode &&
          participants.length > 0 && (
            <div className={anim.transitionsEnabled ? "uma-roster-once" : ""}>
              <CompactRosterContent data={data} theme={theme} />
            </div>
          )
        )}
      </div>
    </div>
  );
}
