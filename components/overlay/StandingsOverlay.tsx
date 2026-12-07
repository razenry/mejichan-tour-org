"use client";

import { useEffect, useState } from "react";
import type { OverlayData } from "@/lib/useOverlayRealtime";
import {
  BROADCAST_TOKENS,
  BroadcastCard,
  BroadcastHeader,
  BroadcastPill,
  BroadcastViewport,
} from "@/components/overlay/BroadcastPrimitives";
import { Trophy } from "lucide-react";

interface StandingsPayload {
  tournament: { id: string; name: string; day: string | null; stage: string | null };
  officialMatchesCount: number;
  teamStandings: Array<{
    entityId: string;
    rank: number;
    totalPoints: number;
    firsts: number;
    seconds: number;
    thirds: number;
    matches: number;
    tied: boolean;
    team: { id: string; name: string; shortName: string | null; color: string } | null;
  }>;
  playerStandings: Array<{
    entityId: string;
    rank: number;
    totalPoints: number;
    firsts: number;
    matches: number;
    tied: boolean;
    playerName: string;
    team: { name: string; color: string } | null;
  }>;
}

export function StandingsOverlay({
  tournamentId,
  data,
}: {
  tournamentId: string;
  data: OverlayData;
}) {
  const [standings, setStandings] = useState<StandingsPayload | null>(null);
  const is720p = data.canvasPreset === "720p";

  useEffect(() => {
    let active = true;
    fetch(`/api/standings/${tournamentId}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (active && json?.success) setStandings(json.data);
      })
      .catch(() => {
        // ignore transient error
      });
    return () => {
      active = false;
    };
  }, [tournamentId, data.updatedAt]);

  if (!standings) return null;

  return (
    <BroadcastViewport canvasPreset={data.canvasPreset}>
      <BroadcastHeader
        eyebrow={`${standings.tournament.day || "TOURNAMENT"} · ${standings.tournament.stage || "STANDINGS"}`}
        title={standings.tournament.name}
        subtitle="Official Tournament Standings"
        rightContent={
          <BroadcastPill variant="gold" is720p={is720p}>
            <Trophy className="w-3.5 h-3.5" />
            {standings.officialMatchesCount} Official Match(es)
          </BroadcastPill>
        }
        is720p={is720p}
      />

      <main className={`flex-1 min-h-0 flex flex-col justify-between ${is720p ? "p-6" : "p-12"}`}>
        <div className="grid grid-cols-12 gap-8 my-auto">
          {/* Team Leaderboard */}
          <div className="col-span-7 space-y-3">
            <h2
              className="text-sm font-extrabold uppercase tracking-[0.2em] mb-3"
              style={{ color: BROADCAST_TOKENS.gold }}
            >
              Team Leaderboard
            </h2>
            {standings.teamStandings.length === 0 ? (
              <BroadcastCard className="p-8 text-white/55 text-base font-semibold">
                No official results confirmed yet.
              </BroadcastCard>
            ) : (
              standings.teamStandings.slice(0, 8).map((row, idx) => (
                <div
                  key={row.entityId}
                  className="uma-stagger-in"
                  style={{ "--uma-delay": `${idx * 65}ms` } as React.CSSProperties}
                >
                <BroadcastCard
                  className="px-6 py-4 flex items-center justify-between"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span
                      className="w-12 text-3xl font-black font-mono"
                      style={{
                        color: row.rank === 1 ? BROADCAST_TOKENS.gold : "rgba(255,255,255,0.8)",
                      }}
                    >
                      #{row.rank}
                    </span>
                    <span
                      className="w-2 h-10 rounded-full shrink-0"
                      style={{ backgroundColor: row.team?.color ?? BROADCAST_TOKENS.gold }}
                    />
                    <div className="min-w-0">
                      <div className="text-2xl font-black font-display truncate">
                        {row.team?.name ?? row.entityId}
                      </div>
                      <div className="text-xs font-bold uppercase tracking-wider text-white/45">
                        1st: {row.firsts} · 2nd: {row.seconds} · 3rd: {row.thirds} · Matches:{" "}
                        {row.matches}
                        {row.tied ? " · TIED" : ""}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 pl-4">
                    <div
                      className="text-4xl font-black font-mono"
                      style={{ color: BROADCAST_TOKENS.gold }}
                    >
                      {row.totalPoints}
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-white/45">
                      PTS
                    </div>
                  </div>
                </BroadcastCard>
                </div>
              ))
            )}
          </div>

          {/* Individual Leaderboard */}
          <div className="col-span-5 space-y-2.5">
            <h2
              className="text-sm font-extrabold uppercase tracking-[0.2em] mb-3"
              style={{ color: BROADCAST_TOKENS.gold }}
            >
              Top Players
            </h2>
            {standings.playerStandings.length === 0 ? (
              <BroadcastCard className="p-6 text-white/50 text-sm">
                Waiting for confirmed player placements...
              </BroadcastCard>
            ) : (
              standings.playerStandings.slice(0, 10).map((row, idx) => (
                <div
                  key={row.entityId}
                  className="uma-stagger-in"
                  style={{ "--uma-delay": `${idx * 55}ms` } as React.CSSProperties}
                >
                <BroadcastCard
                  className="px-5 py-3 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-9 font-mono text-xl font-black"
                      style={{
                        color: row.rank <= 3 ? BROADCAST_TOKENS.gold : "rgba(255,255,255,0.65)",
                      }}
                    >
                      #{row.rank}
                    </span>
                    <div className="min-w-0">
                      <div className="text-lg font-extrabold truncate">{row.playerName}</div>
                      <div className="text-xs text-white/45 truncate">{row.team?.name ?? ""}</div>
                    </div>
                  </div>
                  <div className="text-2xl font-black font-mono text-white shrink-0">
                    {row.totalPoints}
                  </div>
                </BroadcastCard>
                </div>
              ))
            )}
          </div>
        </div>

        <footer className="text-xs font-bold uppercase tracking-[0.2em] text-white/35 flex justify-between border-t border-white/[0.06] pt-4">
          <span>Official Confirmed Standings</span>
          <span>Uma Musume Tournament Presentation</span>
        </footer>
      </main>
    </BroadcastViewport>
  );
}
