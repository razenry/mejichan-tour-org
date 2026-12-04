"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import { extractMatchParticipants, resolveEffectiveDisplayMode } from "@/lib/overlayLayout";
import { resolveOverlayAnimation } from "@/lib/animations";
import { resolveUmaImageUrls } from "@/lib/umaImages";
import { UmaArtwork } from "@/components/overlay/UmaArtwork";
import { Trophy } from "lucide-react";

interface ResultOverlayProps {
  data: OverlayData;
}

export function ResultOverlay({ data }: ResultOverlayProps) {
  const match = data.currentMatch;
  const tournament = data.tournament;
  const effectiveMode = resolveEffectiveDisplayMode(data);
  const anim = resolveOverlayAnimation(data, "result");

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
        style={{ backgroundColor: "#0B0A0F" }}
      >
        <div
          className="px-6 py-4 rounded-xl text-sm font-semibold text-white/65"
          style={{
            backgroundColor: "rgba(18, 16, 24, 0.94)",
            border: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          No match published
        </div>
      </div>
    );
  }

  const results = match.matchResults || [];
  const showTeamStandings = effectiveMode !== "individual";
  const { participants: normalizedParticipants, teams: normalizedTeams } =
    extractMatchParticipants(data);

  const displayTeams =
    match.matchTeams && match.matchTeams.length > 0
      ? match.matchTeams.map((mt) => mt.team)
      : (tournament?.teams ?? []).slice(0, 18);

  const teamTotalsMap: Record<
    string,
    {
      teamId: string;
      teamName: string;
      shortName: string;
      color: string;
      points: number;
      firsts: number;
      entries: number;
    }
  > = {};

  displayTeams.forEach((team) => {
    teamTotalsMap[team.id] = {
      teamId: team.id,
      teamName: team.name,
      shortName: (team.shortName || team.name).toUpperCase(),
      color: team.color,
      points: 0,
      firsts: 0,
      entries: 0,
    };
  });

  // If no manual tournament teams exist yet, seed rows from Mejichan confirmed room trainers
  if (Object.keys(teamTotalsMap).length === 0 && normalizedTeams.length > 0) {
    normalizedTeams.forEach((team) => {
      teamTotalsMap[team.teamId] = {
        teamId: team.teamId,
        teamName: team.teamName,
        shortName: (team.teamShortName || team.teamName).toUpperCase(),
        color: team.teamColor,
        points: 0,
        firsts: 0,
        entries: team.participants.length,
      };
    });
  }

  results.forEach((r) => {
    for (const team of displayTeams) {
      if (team.members.some((m) => m.player.id === r.player.id)) {
        const entry = teamTotalsMap[team.id];
        if (entry) {
          entry.points += r.points;
          entry.entries += 1;
          if (r.rank === 1) entry.firsts += 1;
        }
        break;
      }
    }
  });

  const teamTotals = Object.values(teamTotalsMap).sort(
    (a, b) => b.points - a.points || b.firsts - a.firsts
  );

  const groupHeading = match.group?.name || tournament.stage || "Standings";
  const matchTag = `${groupHeading} MATCH ${match.matchNumber}`.toUpperCase();

  return (
    <div
      data-animations={anim.transitionsEnabled ? "on" : "off"}
      data-idle={anim.idleEnabled ? "on" : "off"}
      className={`${viewportClass} flex flex-col select-none overflow-hidden`}
      style={{
        backgroundColor: "#09080D",
        color: "#FFFFFF",
      }}
    >
      {/* TOP BAR (Matches Reference 3) */}
      <header
        className={`shrink-0 flex items-center justify-between ${
          is720p ? "px-8 py-4" : "px-12 py-6"
        }`}
        style={{
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <h1
          className={`${
            is720p ? "text-2xl" : "text-4xl"
          } font-black font-display tracking-tight text-white`}
        >
          {groupHeading}
        </h1>
        <span
          className={`${
            is720p ? "text-xs" : "text-sm"
          } font-extrabold uppercase tracking-[0.18em]`}
          style={{ color: "#FACC15" }}
        >
          {matchTag}
        </span>
      </header>

      {/* MAIN LEADERBOARD TABLE (Matches Reference 3) */}
      <main
        className={`flex-1 min-h-0 flex flex-col justify-center ${
          is720p ? "px-8 py-5" : "px-12 py-8"
        }`}
      >
        <div className="w-full max-w-[1680px] mx-auto space-y-3">
          <h2 className="text-base font-bold text-white/85 pl-1">
            {showTeamStandings ? `${groupHeading} · Team Standings` : `${groupHeading} · Race Results`}
          </h2>

          <div
            className="rounded-2xl overflow-hidden"
            style={{
              backgroundColor: "#12101A",
              border: "1px solid rgba(255,255,255,0.08)",
              boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
            }}
          >
            {showTeamStandings ? (
              <div className="w-full">
                {/* Table Header */}
                <div
                  className={`grid grid-cols-12 items-center ${
                    is720p ? "px-6 py-3 text-[11px]" : "px-8 py-4 text-xs"
                  } font-extrabold uppercase tracking-[0.16em] text-white/45`}
                  style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
                >
                  <div className="col-span-1">#</div>
                  <div className="col-span-4 text-center">TEAM</div>
                  <div className="col-span-3 text-center" style={{ color: "#FACC15" }}>
                    PTS
                  </div>
                  <div className="col-span-2 text-center">1ST</div>
                  <div className="col-span-2 text-center">RUNNERS</div>
                </div>

                {/* Rows */}
                <div className="divide-y divide-white/[0.05]">
                  {teamTotals.map((row, idx) => {
                    const rank = idx + 1;
                    return (
                      <div
                        key={row.teamId}
                        className={`uma-stagger-in grid grid-cols-12 items-center ${
                          is720p ? "px-6 py-3.5 text-base" : "px-8 py-4.5 text-xl"
                        } font-bold`}
                        style={
                          {
                            backgroundColor:
                              rank === 1 ? "rgba(250, 204, 21, 0.05)" : "transparent",
                            "--uma-delay": `${idx * 45}ms`,
                          } as React.CSSProperties
                        }
                      >
                        <div className="col-span-1 font-mono font-black text-white/85 flex items-center gap-1.5">
                          <span>{rank}</span>
                          {rank === 1 && (
                            <Trophy
                              className={`w-4 h-4 text-amber-400 ${
                                anim.idleEnabled ? "uma-idle-breathe" : ""
                              }`}
                            />
                          )}
                        </div>
                        <div className="col-span-4 flex items-center justify-center gap-2.5 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: row.color }}
                          />
                          <span className="font-display font-black tracking-wide text-white truncate">
                            {row.shortName}
                          </span>
                        </div>
                        <div
                          className="col-span-3 text-center font-mono font-black"
                          style={{ color: "#FACC15" }}
                        >
                          {row.points}
                        </div>
                        <div className="col-span-2 text-center font-mono text-white/90">
                          {row.firsts}
                        </div>
                        <div className="col-span-2 text-center font-mono text-white/75">
                          {row.entries}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* Individual Standings Table (same dark broadcast aesthetic) */
              <div className="w-full">
                <div
                  className={`grid grid-cols-12 items-center ${
                    is720p ? "px-6 py-3 text-[11px]" : "px-8 py-4 text-xs"
                  } font-extrabold uppercase tracking-[0.16em] text-white/45`}
                  style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
                >
                  <div className="col-span-1">#</div>
                  <div className="col-span-4">TRAINER</div>
                  <div className="col-span-3">UMA MUSUME</div>
                  <div className="col-span-2 text-center" style={{ color: "#FACC15" }}>
                    PTS
                  </div>
                  <div className="col-span-2 text-right">TIME</div>
                </div>

                <div className="divide-y divide-white/[0.05]">
                  {results.length === 0 ? (
                    <div className="py-12 text-center text-sm text-white/50">
                      No race results recorded yet.
                    </div>
                  ) : (
                    results.map((r, idx) => {
                      const matchedNorm = normalizedParticipants.find(
                        (np) =>
                          np.playerName.trim().toLowerCase() === r.player.name.trim().toLowerCase() &&
                          (!r.character?.nameEn ||
                            np.uma?.characterName.trim().toLowerCase() ===
                              r.character.nameEn.trim().toLowerCase())
                      );
                      const thumbUrls = matchedNorm?.uma?.portraitCandidates?.length
                        ? matchedNorm.uma.portraitCandidates
                        : resolveUmaImageUrls({
                            dbThumbImg: r.character?.thumbImg ?? null,
                          }).portraitCandidates;

                      return (
                        <div
                          key={r.id}
                          className={`uma-stagger-in grid grid-cols-12 items-center ${
                            is720p ? "px-6 py-3 text-base" : "px-8 py-4 text-lg"
                          } font-bold`}
                          style={
                            {
                              backgroundColor:
                                r.rank === 1 ? "rgba(250, 204, 21, 0.05)" : "transparent",
                              "--uma-delay": `${idx * 40}ms`,
                            } as React.CSSProperties
                          }
                        >
                          <div className="col-span-1 font-mono font-black text-white/85 flex items-center gap-1.5">
                            <span>{r.rank}</span>
                            {r.rank === 1 && (
                              <Trophy
                                className={`w-4 h-4 text-amber-400 ${
                                  anim.idleEnabled ? "uma-idle-breathe" : ""
                                }`}
                              />
                            )}
                          </div>
                          <div className="col-span-4 font-display font-black text-white truncate">
                            {r.player.name}
                          </div>
                          <div className="col-span-3 text-white/85 flex items-center gap-2.5 min-w-0">
                            {thumbUrls.length > 0 && (
                              <div className="w-8 h-8 rounded-lg overflow-hidden border border-white/15 bg-black/40 shrink-0">
                                <UmaArtwork
                                  urls={thumbUrls}
                                  alt={r.character?.nameEn || r.player.name}
                                  className="w-full h-full object-cover object-top"
                                />
                              </div>
                            )}
                            <span className="truncate">{r.character?.nameEn || "—"}</span>
                          </div>
                          <div
                            className="col-span-2 text-center font-mono font-black"
                            style={{ color: "#FACC15" }}
                          >
                            {r.points}
                          </div>
                          <div className="col-span-2 text-right font-mono text-white/70">
                            {r.time || "—"}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
