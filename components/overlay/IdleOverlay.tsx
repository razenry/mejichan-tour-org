"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import { hexToRgba, resolveThemeTokens } from "@/lib/themes";
import {
  BROADCAST_TOKENS,
  BroadcastCard,
  BroadcastHeader,
  BroadcastPill,
  BroadcastViewport,
} from "@/components/overlay/BroadcastPrimitives";
import { Calendar, Megaphone, Sparkles, Trophy } from "lucide-react";

interface IdleOverlayProps {
  data: OverlayData;
}

/**
 * MODE 1 — IDLE PRESENTATION
 * Default tournament scene shown before Match 1, between matches, or when operator returns to Idle.
 * Never displays fabricated race data; looks broadcast-ready even with zero game connection.
 */
export function IdleOverlay({ data }: IdleOverlayProps) {
  const tournament = data.tournament;
  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);
  const is720p = data.canvasPreset === "720p";

  const upcoming = data.nextMatch ?? data.currentMatch;
  const standings = data.standingsPreview ?? [];
  const showStandings = data.idleShowStandings !== false && standings.length > 0;

  return (
    <BroadcastViewport canvasPreset={data.canvasPreset}>
      <BroadcastHeader
        eyebrow={`${tournament.day || "TOURNAMENT"} · ${tournament.stage || "BROADCAST"}`}
        title={tournament.name}
        rightContent={
          <BroadcastPill variant="gold" is720p={is720p}>
            {tournament.status.toUpperCase()}
          </BroadcastPill>
        }
        is720p={is720p}
      />

      <main
        className={`relative flex-1 min-h-0 flex flex-col justify-between ${
          is720p ? "p-6 gap-5" : "p-12 gap-8"
        }`}
        style={{
          background: `radial-gradient(circle at 22% 28%, ${hexToRgba(
            theme.primaryDeep,
            0.22,
          )} 0%, rgba(9, 8, 13, 0.98) 62%)`,
        }}
      >
        {/* Announcement Strip (optional) */}
        {data.idleAnnouncement && (
          <div
            className="px-6 py-3.5 rounded-2xl flex items-center gap-3"
            style={{
              backgroundColor: "rgba(250, 204, 21, 0.1)",
              border: "1px solid rgba(250, 204, 21, 0.3)",
            }}
          >
            <Megaphone className="w-5 h-5 shrink-0" style={{ color: BROADCAST_TOKENS.gold }} />
            <p className={`${is720p ? "text-sm" : "text-lg"} font-bold text-white truncate`}>
              {data.idleAnnouncement}
            </p>
          </div>
        )}

        {/* Center Hero Grid */}
        <div className="my-auto grid grid-cols-12 gap-8 items-stretch">
          {/* Left: Tournament Identity & Upcoming Match */}
          <div className={`${showStandings ? "col-span-7" : "col-span-12"} flex flex-col gap-6`}>
            <BroadcastCard className={is720p ? "p-6" : "p-9"} accentColor={BROADCAST_TOKENS.gold}>
              <div className="flex items-center gap-3 mb-4">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center"
                  style={{
                    backgroundColor: "rgba(250, 204, 21, 0.14)",
                    border: "1px solid rgba(250, 204, 21, 0.32)",
                  }}
                >
                  <Trophy className="w-6 h-6" style={{ color: BROADCAST_TOKENS.gold }} />
                </div>
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-[0.22em] text-white/50">
                    Official Tournament Broadcast
                  </div>
                  <h2
                    className={`${
                      is720p ? "text-2xl" : "text-4xl"
                    } font-black font-display tracking-tight text-white`}
                  >
                    {tournament.name}
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 mt-4">
                {tournament.day && <BroadcastPill variant="dark">{tournament.day}</BroadcastPill>}
                {tournament.stage && (
                  <BroadcastPill variant="dark">{tournament.stage}</BroadcastPill>
                )}
                <BroadcastPill variant="info">
                  <Sparkles className="w-3.5 h-3.5" />
                  {tournament.teams?.length ?? 0} Teams Registered
                </BroadcastPill>
              </div>
            </BroadcastCard>

            {upcoming && (
              <BroadcastCard className={is720p ? "p-5" : "p-7"}>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" style={{ color: BROADCAST_TOKENS.gold }} />
                    <span
                      className="text-xs font-extrabold uppercase tracking-[0.22em]"
                      style={{ color: BROADCAST_TOKENS.gold }}
                    >
                      Up Next
                    </span>
                  </div>
                  <BroadcastPill variant="gold" is720p>
                    {upcoming.raceType}
                  </BroadcastPill>
                </div>

                <div className="flex items-end justify-between gap-6">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-widest text-white/50">
                      {upcoming.group.name}
                    </div>
                    <h3
                      className={`${
                        is720p ? "text-xl" : "text-3xl"
                      } font-black font-display text-white mt-0.5`}
                    >
                      {upcoming.title || `Match #${upcoming.matchNumber}`}
                    </h3>
                  </div>

                  <div className="text-right">
                    <div
                      className={`${
                        is720p ? "text-base" : "text-2xl"
                      } font-black font-display uppercase`}
                    >
                      <span className="text-white">{upcoming.trackName} </span>
                      <span style={{ color: BROADCAST_TOKENS.gold }}>{upcoming.distance}M</span>
                    </div>
                    <div className="text-xs font-bold uppercase tracking-widest text-white/55">
                      {(upcoming.surface || "TURF").toUpperCase()} ·{" "}
                      {upcoming.weather.toUpperCase()} · {upcoming.trackCondition.toUpperCase()}
                    </div>
                  </div>
                </div>

                {upcoming.matchTeams && upcoming.matchTeams.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-white/[0.06] flex flex-wrap gap-2.5">
                    {upcoming.matchTeams.map((mt) => (
                      <div
                        key={mt.id}
                        className="px-3.5 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-2"
                        style={{
                          backgroundColor: "rgba(255,255,255,0.05)",
                          border: "1px solid rgba(255,255,255,0.1)",
                        }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: mt.team.color }}
                        />
                        <span>{mt.team.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </BroadcastCard>
            )}
          </div>

          {/* Right: Compact Official Standings Preview (when configured & available) */}
          {showStandings && (
            <div className="col-span-5 flex flex-col">
              <BroadcastCard className={`${is720p ? "p-5" : "p-7"} flex-1 flex flex-col`}>
                <div className="flex items-center justify-between mb-4">
                  <span
                    className="text-xs font-extrabold uppercase tracking-[0.22em]"
                    style={{ color: BROADCAST_TOKENS.gold }}
                  >
                    Official Standings
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-white/45">
                    Top {standings.length}
                  </span>
                </div>

                <div className="space-y-2.5 flex-1">
                  {standings.map((row) => (
                    <div
                      key={row.teamId}
                      className="px-4 py-3 rounded-xl flex items-center justify-between"
                      style={{
                        backgroundColor:
                          row.rank === 1
                            ? "rgba(250, 204, 21, 0.08)"
                            : "rgba(255, 255, 255, 0.03)",
                        border: "1px solid rgba(255, 255, 255, 0.06)",
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-7 font-mono text-lg font-black"
                          style={{
                            color: row.rank === 1 ? BROADCAST_TOKENS.gold : "rgba(255,255,255,0.7)",
                          }}
                        >
                          #{row.rank}
                        </span>
                        <span
                          className="w-1.5 h-7 rounded-full shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        <span className="font-extrabold text-base text-white truncate">
                          {row.teamName}
                        </span>
                      </div>
                      <div className="text-right shrink-0 pl-3">
                        <span
                          className="font-mono text-xl font-black"
                          style={{ color: BROADCAST_TOKENS.gold }}
                        >
                          {row.totalPoints}
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/45 ml-1">
                          PTS
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </BroadcastCard>
            </div>
          )}
        </div>

        {/* Subtle Footer */}
        <footer className="flex items-center justify-between text-xs font-bold uppercase tracking-[0.2em] text-white/35 border-t border-white/[0.06] pt-4">
          <span>Uma Musume Tournament Presentation</span>
          <span>Standby · Powered by Mejichan</span>
        </footer>
      </main>
    </BroadcastViewport>
  );
}
