"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import {
  BROADCAST_TOKENS,
  BroadcastCard,
  BroadcastHeader,
  BroadcastPill,
  BroadcastViewport,
} from "@/components/overlay/BroadcastPrimitives";
import { extractMatchParticipants } from "@/lib/overlayLayout";
import { decodeRoomGroundCondition, decodeRoomWeather } from "@/lib/umaImages";
import { UmaArtwork } from "@/components/overlay/UmaArtwork";
import { Radio } from "lucide-react";

export function NextMatchOverlay({ data }: { data: OverlayData }) {
  const match = data.currentMatch;
  const confirmedRoom = data.confirmedRoom ?? null;
  const is720p = data.canvasPreset === "720p";
  const { teams } = extractMatchParticipants(data);

  const displayWeather = decodeRoomWeather(confirmedRoom?.weather) || match?.weather || "—";
  const displayCondition =
    decodeRoomGroundCondition(confirmedRoom?.groundCondition) || match?.trackCondition || "—";

  return (
    <BroadcastViewport canvasPreset={data.canvasPreset}>
      <BroadcastHeader
        eyebrow={`UP NEXT · ${data.tournament.day || ""} ${data.tournament.stage || ""}`.trim()}
        title={data.tournament.name}
        rightContent={
          <div className="flex items-center gap-2">
            {confirmedRoom && (
              <BroadcastPill variant="info" is720p={is720p}>
                <Radio className="w-3 h-3" />
                {confirmedRoom.roomName ? `${confirmedRoom.roomName} · ` : ""}#{confirmedRoom.roomId}
              </BroadcastPill>
            )}
            {match && (
              <BroadcastPill variant="gold" is720p={is720p}>
                {match.group.name} · MATCH #{match.matchNumber}
              </BroadcastPill>
            )}
          </div>
        }
        is720p={is720p}
      />

      <main className={`flex-1 min-h-0 flex flex-col justify-between ${is720p ? "p-6" : "p-12"}`}>
        {!match && !confirmedRoom ? (
          <div className="my-auto text-center text-2xl font-bold font-display text-white/50">
            Waiting for next match assignment...
          </div>
        ) : (
          <div className="my-auto space-y-8 max-w-[1680px] w-full mx-auto">
            {(match?.title || confirmedRoom?.roomName) && (
              <div className="text-center">
                <h2 className="text-4xl font-black font-display text-white">
                  {match?.title || confirmedRoom?.roomName}
                </h2>
              </div>
            )}

            <div className="grid grid-cols-4 gap-5">
              {[
                {
                  label: "Course",
                  value: match ? `${match.trackName} ${match.distance}m` : `Room #${confirmedRoom?.roomId}`,
                },
                {
                  label: "Race Type",
                  value: match?.raceType || "Room Match",
                },
                { label: "Weather", value: displayWeather },
                { label: "Track Condition", value: displayCondition },
              ].map((item) => (
                <BroadcastCard key={item.label} className="p-6">
                  <div
                    className="text-xs uppercase tracking-[0.2em] font-extrabold"
                    style={{ color: BROADCAST_TOKENS.gold }}
                  >
                    {item.label}
                  </div>
                  <div className="text-3xl font-black font-display mt-2 text-white truncate">
                    {item.value}
                  </div>
                </BroadcastCard>
              ))}
            </div>

            {teams.length > 0 ? (
              <div
                className="grid gap-5"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(teams.length, 4)}, minmax(0, 1fr))`,
                }}
              >
                {teams.slice(0, 4).map((team) => (
                  <BroadcastCard
                    key={team.teamId}
                    className="p-6 space-y-3"
                    accentColor={team.teamColor}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-2xl font-black font-display truncate">
                        {team.teamName}
                      </div>
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-white/10 text-amber-300 shrink-0">
                        {team.participants.length} UMA
                      </span>
                    </div>
                    <div className="space-y-2">
                      {team.participants.slice(0, 4).map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center gap-2.5 text-sm font-semibold text-white/85"
                        >
                          <div className="w-8 h-8 rounded-lg overflow-hidden border border-white/15 bg-black/40 shrink-0">
                            <UmaArtwork
                              urls={p.uma?.portraitCandidates ?? [p.uma?.avatarImg]}
                              alt={p.uma?.characterName || p.playerName}
                              className="w-full h-full object-cover object-top"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-white truncate">
                              {p.uma?.characterName || p.playerName}
                            </div>
                            {p.runningStyle && (
                              <div className="text-[11px] text-white/50">
                                {p.runningStyle.label}
                                {p.uma?.rankScore != null
                                  ? ` · ★ ${p.uma.rankScore.toLocaleString()}`
                                  : ""}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </BroadcastCard>
                ))}
              </div>
            ) : match && match.matchTeams.length > 0 ? (
              <div
                className="grid gap-5"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(match.matchTeams.length, 4)}, minmax(0, 1fr))`,
                }}
              >
                {match.matchTeams.map((mt) => (
                  <BroadcastCard key={mt.id} className="p-6 space-y-3" accentColor={mt.team.color}>
                    <div className="text-2xl font-black font-display">{mt.team.name}</div>
                    <div className="space-y-1.5">
                      {mt.team.members.map((m) => (
                        <div key={m.id} className="text-base text-white/75 font-semibold">
                          • {m.player.name}
                        </div>
                      ))}
                    </div>
                  </BroadcastCard>
                ))}
              </div>
            ) : null}
          </div>
        )}

        <footer className="border-t border-white/[0.06] pt-4 flex justify-between text-xs font-bold uppercase tracking-[0.2em] text-white/35">
          <span>Match Intro / Intermission</span>
          <span>{confirmedRoom ? "Mejichan Room Synced" : "Operator Synced"}</span>
        </footer>
      </main>
    </BroadcastViewport>
  );
}
