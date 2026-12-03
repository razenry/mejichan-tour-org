"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";

export default function NextMatchOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data } = useOverlayRealtime(tournamentId);

  if (!data) return null;

  const match = data.currentMatch;

  return (
    <div className="w-[1920px] h-[1080px] p-16 flex flex-col justify-between bg-[#0d0508]/90 text-white">
      <div className="border-b border-amber-500/30 pb-6 flex items-end justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.28em] text-amber-400">
            Up Next · {data.tournament.day} {data.tournament.stage}
          </p>
          <h1 className="text-6xl font-black tracking-tight mt-2">{data.tournament.name}</h1>
        </div>
        {match && (
          <div className="text-right">
            <div className="text-3xl font-black text-amber-300">
              Match #{match.matchNumber}
              {match.title ? ` — ${match.title}` : ""}
            </div>
            <div className="text-lg text-zinc-300">{match.group.name}</div>
          </div>
        )}
      </div>

      {!match ? (
        <div className="my-auto text-center text-3xl font-bold text-zinc-400">
          Waiting for next match assignment...
        </div>
      ) : (
        <div className="my-auto space-y-10">
          <div className="grid grid-cols-4 gap-6">
            {[
              { label: "Course", value: `${match.trackName} ${match.distance}m` },
              { label: "Race Type", value: match.raceType },
              { label: "Weather", value: match.weather },
              { label: "Track Condition", value: match.trackCondition },
            ].map((item) => (
              <div
                key={item.label}
                className="p-6 rounded-2xl bg-[#16080f] border border-[#3b1424]"
              >
                <div className="text-xs uppercase tracking-widest text-amber-400 font-bold">
                  {item.label}
                </div>
                <div className="text-3xl font-black mt-2">{item.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-6">
            {match.matchTeams.map((mt) => (
              <div
                key={mt.id}
                className="p-6 rounded-2xl bg-[#16080f] border border-[#3b1424] space-y-3"
                style={{ borderTopWidth: "4px", borderTopColor: mt.team.color }}
              >
                <div className="text-2xl font-black">{mt.team.name}</div>
                <div className="space-y-1.5">
                  {mt.team.members.map((m) => (
                    <div key={m.id} className="text-lg text-zinc-300 font-semibold">
                      • {m.player.name}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="border-t border-[#2d0f1d] pt-4 flex justify-between text-sm text-zinc-400">
        <span>Match Intro / Intermission</span>
        <span>Auto-synced with Operator Control</span>
      </div>
    </div>
  );
}
