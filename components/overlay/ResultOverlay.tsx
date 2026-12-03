"use client";

import Image from "next/image";
import type { OverlayData } from "@/lib/useOverlayRealtime";
import { hexToRgba, resolveThemeTokens } from "@/lib/themes";
import { resolveEffectiveDisplayMode } from "@/lib/overlayLayout";
import { resolveOverlayAnimation } from "@/lib/animations";
import { Trophy, Award, Timer, Activity, ShieldCheck } from "lucide-react";

interface ResultOverlayProps {
  data: OverlayData;
}

export function ResultOverlay({ data }: ResultOverlayProps) {
  const match = data.currentMatch;
  const tournament = data.tournament;
  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);
  const effectiveMode = resolveEffectiveDisplayMode(data);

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
        className={`${viewportClass} flex items-center justify-center`}
        style={{ backgroundColor: data.opaqueBackground ? theme.background : "transparent" }}
      >
        <div
          className="px-6 py-4 rounded-xl text-sm font-semibold"
          style={{
            backgroundColor: hexToRgba(theme.surface, 0.96),
            border: `1.5px solid ${theme.border}`,
            color: theme.textMuted,
          }}
        >
          No match published
        </div>
      </div>
    );
  }

  const results = match.matchResults || [];
  const showTeamStandings = effectiveMode !== "individual";

  const teamTotalsMap: Record<string, { teamName: string; color: string; points: number }> = {};

  const displayTeams =
    match.matchTeams && match.matchTeams.length > 0
      ? match.matchTeams.map((mt) => mt.team)
      : (tournament?.teams ?? []).slice(0, 18);

  displayTeams.forEach((team) => {
    teamTotalsMap[team.id] = {
      teamName: team.name,
      color: team.color,
      points: 0,
    };
  });

  results.forEach((r) => {
    const player = r.player;
    for (const team of displayTeams) {
      if (team.members.some((m) => m.player.id === player.id)) {
        if (teamTotalsMap[team.id]) {
          teamTotalsMap[team.id].points += r.points;
        }
        break;
      }
    }
  });

  const teamTotals = Object.values(teamTotalsMap).sort((a, b) => b.points - a.points);

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <div
          className="uma-idle-breathe w-8 h-8 rounded-full flex items-center justify-center font-extrabold font-display text-sm shrink-0"
          style={{
            backgroundColor: "#E9BD54",
            color: "#1A2720",
            border: "1.5px solid #D4A130",
            boxShadow: "0 0 14px rgba(233, 189, 84, 0.45)",
          }}
        >
          1
        </div>
      );
    }
    if (rank === 2) {
      return (
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center font-extrabold font-display text-sm shrink-0"
          style={{ backgroundColor: "#E2E8F0", color: "#1E293B", border: "1.5px solid #CBD5E1" }}
        >
          2
        </div>
      );
    }
    if (rank === 3) {
      return (
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center font-extrabold font-display text-sm shrink-0"
          style={{ backgroundColor: "#E78C82", color: "#FFFFFF", border: "1.5px solid #D67166" }}
        >
          3
        </div>
      );
    }
    return (
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center font-bold font-display text-xs shrink-0"
        style={{
          backgroundColor: theme.surfaceMuted,
          border: `1px solid ${theme.border}`,
          color: theme.textMuted,
        }}
      >
        {rank}
      </div>
    );
  };

  const anim = resolveOverlayAnimation(data, "result");

  return (
    <div
      data-animations={anim.transitionsEnabled ? "on" : "off"}
      data-idle={anim.idleEnabled ? "on" : "off"}
      className={`${viewportClass} flex items-center justify-center select-none`}
      style={{
        padding: is720p ? "20px" : "36px",
        backgroundColor: data.opaqueBackground ? theme.background : "transparent",
      }}
    >
      <div
        className="flex flex-col rounded-2xl overflow-hidden backdrop-blur-md"
        style={{
          width: "min(100%, 1440px)",
          height: "fit-content",
          maxHeight: "100%",
          backgroundColor: hexToRgba(theme.surface, theme.isDark ? 0.95 : 0.97),
          border: `1.5px solid ${theme.border}`,
          boxShadow: theme.isDark
            ? "0 14px 40px rgba(0,0,0,0.5)"
            : "0 14px 40px rgba(36, 107, 75, 0.16)",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-4 px-6 py-3.5"
          style={{
            backgroundColor: theme.secondary,
            borderBottom: `1.5px solid ${theme.border}`,
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: theme.primaryDeep,
                color: theme.primaryForeground,
              }}
            >
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="px-2 py-0.5 rounded font-extrabold text-[10px] uppercase tracking-wider font-display"
                  style={{
                    backgroundColor: theme.primaryDeep,
                    color: theme.primaryForeground,
                  }}
                >
                  OFFICIAL RESULTS
                </span>
                <span className="text-xs font-bold" style={{ color: theme.primaryDeep }}>
                  MATCH {match.matchNumber} · {match.group.name}
                </span>
              </div>
              <h1
                className="text-xl font-black font-display leading-tight mt-0.5"
                style={{ color: theme.text }}
              >
                {tournament.name}
              </h1>
            </div>
          </div>

          <div
            className="px-3.5 py-2 rounded-xl flex items-center gap-2"
            style={{
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
            }}
          >
            <span className="text-xs font-semibold" style={{ color: theme.textMuted }}>
              Course:
            </span>
            <span className="text-sm font-extrabold font-display" style={{ color: theme.text }}>
              {match.trackName}{" "}
              <span style={{ color: theme.primaryDeep }}>{match.distance}m</span> ({match.raceType})
            </span>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-12 gap-5 p-5">
          {showTeamStandings && (
            <div className="col-span-4 flex flex-col gap-3">
              <div
                className="rounded-xl p-4"
                style={{
                  backgroundColor: theme.surfaceMuted,
                  border: `1px solid ${theme.border}`,
                }}
              >
                <div
                  className="flex items-center gap-2 pb-2.5 mb-3"
                  style={{ borderBottom: `1px solid ${theme.border}` }}
                >
                  <Trophy className="w-4 h-4" style={{ color: theme.primaryDeep }} />
                  <h2
                    className="text-xs font-black uppercase tracking-wider font-display"
                    style={{ color: theme.text }}
                  >
                    Team Standings
                  </h2>
                </div>

                <div className="space-y-2">
                  {teamTotals.map((team, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 rounded-lg"
                      style={{
                        backgroundColor: theme.surface,
                        borderTop: `1px solid ${theme.border}`,
                        borderRight: `1px solid ${theme.border}`,
                        borderBottom: `1px solid ${theme.border}`,
                        borderLeft: `4px solid ${team.color}`,
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="font-display font-black text-xs"
                          style={{ color: theme.textMuted }}
                        >
                          #{idx + 1}
                        </span>
                        <h3
                          className="text-sm font-extrabold font-display truncate"
                          style={{ color: theme.text }}
                        >
                          {team.teamName}
                        </h3>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className="text-xl font-black font-display"
                          style={{ color: theme.primaryDeep }}
                        >
                          {team.points}
                        </span>
                        <span
                          className="text-[9px] font-bold block -mt-1"
                          style={{ color: theme.textMuted }}
                        >
                          PTS
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div
                className="p-3 rounded-xl text-[11px] flex items-center gap-2.5"
                style={{
                  backgroundColor: theme.secondary,
                  border: `1px solid ${theme.border}`,
                  color: theme.textMuted,
                }}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: theme.primaryDeep }} />
                <span>Official points verified by tournament administration.</span>
              </div>
            </div>
          )}

          {/* Finish Order */}
          <div
            className={`${
              showTeamStandings ? "col-span-8" : "col-span-12"
            } rounded-xl p-4 flex flex-col`}
            style={{
              backgroundColor: theme.surfaceMuted,
              border: `1px solid ${theme.border}`,
            }}
          >
            <div
              className="flex items-center justify-between pb-2.5 mb-3"
              style={{ borderBottom: `1px solid ${theme.border}` }}
            >
              <h2
                className="text-xs font-black uppercase tracking-wider font-display"
                style={{ color: theme.text }}
              >
                Finish Order & Performance
              </h2>
              <span className="text-xs font-semibold" style={{ color: theme.textMuted }}>
                {results.length} Recorded
              </span>
            </div>

            <div className="space-y-2 max-h-[540px] overflow-hidden">
              {results.length === 0 ? (
                <div
                  className="py-12 flex flex-col items-center justify-center gap-1.5"
                  style={{ color: theme.textMuted }}
                >
                  <Timer className="w-7 h-7 opacity-40" />
                  <p className="font-bold text-xs">No results recorded yet for this match.</p>
                </div>
              ) : (
                results.map((res, idx) => {
                  const char = res.character;
                  const player = res.player;
                  return (
                    <div
                      key={res.id}
                      className="uma-stagger-in flex items-center justify-between px-3 py-2 rounded-lg"
                      style={
                        {
                          backgroundColor: theme.surface,
                          border: `1px solid ${theme.border}`,
                          "--uma-delay": `${idx * 55}ms`,
                        } as React.CSSProperties
                      }
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {getRankBadge(res.rank)}

                        <div
                          className="relative w-11 h-11 rounded-lg overflow-hidden shrink-0"
                          style={{
                            backgroundColor: theme.surfaceMuted,
                            border: `1px solid ${theme.border}`,
                          }}
                        >
                          {char?.thumbImg ? (
                            <Image
                              src={char.thumbImg}
                              alt={char.nameEn}
                              fill
                              sizes="44px"
                              className="object-cover"
                            />
                          ) : null}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3
                              className="text-sm font-extrabold font-display truncate"
                              style={{ color: theme.text }}
                            >
                              {char ? char.nameEn : "Uma Runner"}
                            </h3>
                            {char?.nameJp && (
                              <span
                                className="text-[11px] truncate"
                                style={{ color: theme.textMuted }}
                              >
                                ({char.nameJp})
                              </span>
                            )}
                          </div>
                          <p
                            className="text-xs font-semibold truncate"
                            style={{ color: theme.primaryDeep }}
                          >
                            Trainer: {player.name}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        {res.time && (
                          <div
                            className="flex items-center gap-1 px-2 py-1 rounded text-xs"
                            style={{
                              backgroundColor: theme.surfaceMuted,
                              border: `1px solid ${theme.border}`,
                              color: theme.text,
                            }}
                          >
                            <Timer className="w-3 h-3" style={{ color: theme.textMuted }} />
                            <span className="font-mono font-bold">{res.time}</span>
                          </div>
                        )}

                        {res.categoryStats && (
                          <div
                            className="flex items-center gap-1 px-2 py-1 rounded text-xs max-w-[180px] truncate"
                            style={{
                              backgroundColor: theme.surfaceMuted,
                              border: `1px solid ${theme.border}`,
                              color: theme.textMuted,
                            }}
                          >
                            <Activity
                              className="w-3 h-3 shrink-0"
                              style={{ color: theme.primaryDeep }}
                            />
                            <span className="truncate">{res.categoryStats}</span>
                          </div>
                        )}

                        <div className="text-right min-w-[60px]">
                          <span
                            className="text-lg font-black font-display"
                            style={{ color: theme.primaryDeep }}
                          >
                            +{res.points}
                          </span>
                          <span
                            className="text-[9px] font-bold block -mt-1"
                            style={{ color: theme.textMuted }}
                          >
                            PTS
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
