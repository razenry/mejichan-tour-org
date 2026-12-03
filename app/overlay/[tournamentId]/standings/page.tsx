"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";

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

export default function StandingsOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data } = useOverlayRealtime(tournamentId);
  const [standings, setStandings] = useState<StandingsPayload | null>(null);

  const fetchStandings = useCallback(async () => {
    try {
      const res = await fetch(`/api/standings/${tournamentId}`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) setStandings(json.data);
    } catch {
      // ignore transient poll error
    }
  }, [tournamentId]);

  useEffect(() => {
    void fetchStandings();
  }, [fetchStandings, data?.updatedAt]);

  if (!data || !standings) return null;

  return (
    <div className="w-[1920px] h-[1080px] p-14 flex flex-col justify-between bg-[#0d0508]/90 text-white">
      <div className="flex items-center justify-between border-b border-amber-500/30 pb-6">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-amber-400">
            Official Tournament Standings
          </p>
          <h1 className="text-5xl font-black tracking-tight mt-1">{standings.tournament.name}</h1>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold text-amber-300">
            {standings.tournament.day} · {standings.tournament.stage}
          </p>
          <p className="text-sm text-zinc-400">
            {standings.officialMatchesCount} Official Match(es) Confirmed
          </p>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-8 my-auto py-8">
        {/* Team Standings */}
        <div className="col-span-7 space-y-3">
          <h2 className="text-xl font-extrabold uppercase tracking-wider text-amber-300 mb-4">
            Team Leaderboard
          </h2>
          {standings.teamStandings.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#16080f] border border-[#3b1424] text-zinc-400 text-lg">
              No official results confirmed yet.
            </div>
          ) : (
            standings.teamStandings.slice(0, 8).map((row) => (
              <div
                key={row.entityId}
                className="px-6 py-4 rounded-xl bg-[#16080f] border border-[#3b1424] flex items-center justify-between"
              >
                <div className="flex items-center gap-4">
                  <span className="w-12 text-3xl font-black font-mono text-amber-400">
                    #{row.rank}
                  </span>
                  <span
                    className="w-2 h-10 rounded-full"
                    style={{ backgroundColor: row.team?.color ?? "#f59e0b" }}
                  />
                  <div>
                    <div className="text-2xl font-extrabold">{row.team?.name ?? row.entityId}</div>
                    <div className="text-sm text-zinc-400">
                      1st: {row.firsts} · 2nd: {row.seconds} · 3rd: {row.thirds} · Matches:{" "}
                      {row.matches}
                      {row.tied ? " · TIED" : ""}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-4xl font-black font-mono text-amber-300">
                    {row.totalPoints}
                  </div>
                  <div className="text-xs uppercase tracking-widest text-zinc-400">PTS</div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Individual Standings */}
        <div className="col-span-5 space-y-2.5">
          <h2 className="text-xl font-extrabold uppercase tracking-wider text-amber-300 mb-4">
            Top Players
          </h2>
          {standings.playerStandings.slice(0, 10).map((row) => (
            <div
              key={row.entityId}
              className="px-5 py-3 rounded-lg bg-[#16080f] border border-[#2d0f1d] flex items-center justify-between"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 font-mono text-xl font-black text-amber-400">#{row.rank}</span>
                <div className="min-w-0">
                  <div className="text-lg font-bold truncate">{row.playerName}</div>
                  <div className="text-xs text-zinc-400 truncate">{row.team?.name ?? ""}</div>
                </div>
              </div>
              <div className="text-2xl font-black font-mono text-white">{row.totalPoints}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="text-xs text-zinc-500 flex justify-between border-t border-[#2d0f1d] pt-4">
        <span>Powered by Official Confirmed Match Results</span>
        <span>Uma Tournament Control</span>
      </div>
    </div>
  );
}
