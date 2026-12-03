"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import {
  BROADCAST_TOKENS,
  BroadcastCard,
  BroadcastHeader,
  BroadcastPill,
  BroadcastViewport,
} from "@/components/overlay/BroadcastPrimitives";

export function NextMatchOverlay({ data }: { data: OverlayData }) {
  const match = data.currentMatch;
  const is720p = data.canvasPreset === "720p";

  return (
    <BroadcastViewport canvasPreset={data.canvasPreset}>
      <BroadcastHeader
        eyebrow={`UP NEXT · ${data.tournament.day || ""} ${data.tournament.stage || ""}`.trim()}
        title={data.tournament.name}
        rightContent={
          match ? (
            <BroadcastPill variant="gold" is720p={is720p}>
              {match.group.name} · MATCH #{match.matchNumber}
            </BroadcastPill>
          ) : null
        }
        is720p={is720p}
      />

      <main className={`flex-1 min-h-0 flex flex-col justify-between ${is720p ? "p-6" : "p-12"}`}>
        {!match ? (
          <div className="my-auto text-center text-2xl font-bold font-display text-white/50">
            Waiting for next match assignment...
          </div>
        ) : (
          <div className="my-auto space-y-8 max-w-[1680px] w-full mx-auto">
            {match.title && (
              <div className="text-center">
                <h2 className="text-4xl font-black font-display text-white">{match.title}</h2>
              </div>
            )}

            <div className="grid grid-cols-4 gap-5">
              {[
                { label: "Course", value: `${match.trackName} ${match.distance}m` },
                { label: "Race Type", value: match.raceType },
                { label: "Weather", value: match.weather },
                { label: "Track Condition", value: match.trackCondition },
              ].map((item) => (
                <BroadcastCard key={item.label} className="p-6">
                  <div
                    className="text-xs uppercase tracking-[0.2em] font-extrabold"
                    style={{ color: BROADCAST_TOKENS.gold }}
                  >
                    {item.label}
                  </div>
                  <div className="text-3xl font-black font-display mt-2 text-white">
                    {item.value}
                  </div>
                </BroadcastCard>
              ))}
            </div>

            {match.matchTeams.length > 0 && (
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
            )}
          </div>
        )}

        <footer className="border-t border-white/[0.06] pt-4 flex justify-between text-xs font-bold uppercase tracking-[0.2em] text-white/35">
          <span>Match Intro / Intermission</span>
          <span>Operator Synced</span>
        </footer>
      </main>
    </BroadcastViewport>
  );
}
