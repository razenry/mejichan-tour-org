"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import {
  extractMatchParticipants,
  resolveEffectiveDisplayMode,
} from "@/lib/overlayLayout";
import { hexToRgba, resolveThemeTokens } from "@/lib/themes";
import { resolveOverlayAnimation } from "@/lib/animations";
import { Trophy, Sparkles } from "lucide-react";

interface LobbyOverlayProps {
  data: OverlayData;
}

export function LobbyOverlay({ data }: LobbyOverlayProps) {
  const match = data.currentMatch;
  const tournament = data.tournament;
  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);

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
          className="px-7 py-6 rounded-2xl text-center max-w-md"
          style={{
            backgroundColor: "rgba(18, 16, 24, 0.92)",
            border: "1px solid rgba(255, 255, 255, 0.1)",
          }}
        >
          <Trophy className="w-10 h-10 mx-auto mb-2.5 text-amber-300" />
          <h2 className="text-lg font-black font-display text-white">
            No Match Published Yet
          </h2>
          <p className="text-xs mt-1.5 text-white/60">
            Select and publish a match in Match Control to display the lineup here.
          </p>
        </div>
      </div>
    );
  }

  const showHeader = data.showTournamentHeader ?? data.showEventHeader ?? true;
  const showTrack = data.showTrackInfo ?? true;
  const showRoster = data.showRosterPanel ?? true;
  const effectiveMode = resolveEffectiveDisplayMode(data);
  const { participants, teams } = extractMatchParticipants(data);
  const anim = resolveOverlayAnimation(
    data,
    effectiveMode === "individual" ? "individual" : "lobby"
  );

  const matchHeading =
    match.title || `${match.group.name} Match ${match.matchNumber}`;

  const visibleTeams = teams.filter((t) => t.participants.length > 0);

  return (
    <div
      data-animations={anim.transitionsEnabled ? "on" : "off"}
      data-idle={anim.idleEnabled ? "on" : "off"}
      data-float={anim.floatingEnabled ? "on" : "off"}
      className={`${viewportClass} flex flex-col select-none overflow-hidden`}
      style={{
        backgroundColor: "#09080D",
        color: "#FFFFFF",
      }}
    >
      {/* TOP ESPORTS HEADER BAR (Matches Reference 1) */}
      {(showHeader || showTrack) && (
        <header
          className={`shrink-0 flex items-center justify-between gap-6 ${
            is720p ? "px-6 py-3" : "px-10 py-4"
          }`}
          style={{
            backgroundColor: "#09080D",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          {showHeader ? (
            <div className="flex items-baseline gap-3 min-w-0">
              <h1
                className={`${
                  is720p ? "text-2xl" : "text-4xl"
                } font-black font-display tracking-tight text-white truncate`}
              >
                {matchHeading}
              </h1>
              {tournament.name && (
                <span className="text-xs font-bold uppercase tracking-widest text-white/45 truncate hidden sm:inline">
                  {tournament.name}
                </span>
              )}
            </div>
          ) : (
            <div />
          )}

          {showTrack && (
            <div className="flex items-center gap-4 shrink-0">
              {/* Warm Cream/Gold Race Type Pill */}
              <span
                className={`${
                  is720p ? "px-3.5 py-1 text-xs" : "px-5 py-1.5 text-sm"
                } rounded-full font-black font-display uppercase tracking-wider`}
                style={{
                  backgroundColor: "#FDE68A",
                  color: "#1C1917",
                  boxShadow: "0 2px 12px rgba(253, 230, 138, 0.28)",
                }}
              >
                {match.raceType}
              </span>

              {/* Track Name + Gold Distance + Conditions */}
              <div className="text-right leading-tight">
                <div
                  className={`${
                    is720p ? "text-base" : "text-xl"
                  } font-black font-display uppercase tracking-wide flex items-center justify-end gap-1.5`}
                >
                  <span className="text-white">{match.trackName}</span>
                  <span style={{ color: "#FACC15" }}>{match.distance}M</span>
                </div>
                <div
                  className={`${
                    is720p ? "text-[10px]" : "text-xs"
                  } font-bold uppercase tracking-widest text-white/65`}
                >
                  {(match.surface || "TURF").toUpperCase()} ·{" "}
                  {match.weather.toUpperCase()} ·{" "}
                  {match.trackCondition.toUpperCase()}
                </div>
              </div>
            </div>
          )}
        </header>
      )}

      {/* MAIN BODY */}
      {showRoster && effectiveMode === "team" && visibleTeams.length > 0 ? (
        /* SLANTED FULL-BLEED VS TEAM PANELS (Reference 1) */
        <div className="relative flex-1 min-h-0 flex w-full overflow-hidden">
          {visibleTeams.map((team, tIdx) => {
            const teamColor = team.teamColor || theme.primaryDeep;
            const shortCode = (team.teamShortName || team.teamName)
              .slice(0, 6)
              .toUpperCase();
            const isFirst = tIdx === 0;
            const isLast = tIdx === visibleTeams.length - 1;
            const slantPct = visibleTeams.length <= 3 ? "4%" : "2.5%";

            // Slanted divider geometry matching Reference 1
            const clipPath =
              visibleTeams.length === 1
                ? "none"
                : isFirst
                ? `polygon(0 0, 100% 0, calc(100% - ${slantPct}) 100%, 0 100%)`
                : isLast
                ? `polygon(${slantPct} 0, 100% 0, 100% 100%, 0 100%)`
                : `polygon(${slantPct} 0, 100% 0, calc(100% - ${slantPct}) 100%, 0 100%)`;

            const memberCount = team.participants.length;
            const avatarSize =
              memberCount <= 2
                ? is720p
                  ? 165
                  : 230
                : memberCount === 3
                ? is720p
                  ? 135
                  : 195
                : is720p
                ? 105
                : 145;

            return (
              <div
                key={team.teamId}
                className="relative flex-1 min-w-0 h-full overflow-hidden flex items-center justify-center"
                style={{
                  marginLeft: isFirst ? "0px" : "-18px",
                  clipPath,
                  background: `radial-gradient(circle at 55% 42%, ${hexToRgba(
                    teamColor,
                    0.52
                  )} 0%, ${hexToRgba(teamColor, 0.24)} 52%, rgba(10, 9, 15, 0.96) 100%)`,
                }}
              >
                {/* Watermark Team Logo Background (subtle esports depth) */}
                {data.showTeamLogo !== false && team.teamLogoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={team.teamLogoUrl}
                    alt=""
                    aria-hidden="true"
                    className={`absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity pointer-events-none select-none scale-110 ${
                      anim.idleEnabled ? "uma-idle-breathe" : ""
                    }`}
                  />
                )}

                {/* Subtle dark vignette for crisp readability */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.06) 50%, rgba(0,0,0,0.48) 100%)",
                  }}
                />

                {/* Vertical Rotated Team Label on Bottom-Left (Reference 1 signature detail) */}
                <div
                  className={`absolute ${
                    is720p ? "left-4 bottom-4" : "left-6 bottom-6"
                  } z-20 flex items-end gap-1.5 pointer-events-none`}
                  style={{
                    writingMode: "vertical-rl",
                    transform: "rotate(180deg)",
                  }}
                >
                  <span
                    className={`${
                      is720p ? "text-3xl" : "text-5xl"
                    } font-black font-display tracking-tight leading-none text-white drop-shadow-[0_3px_12px_rgba(0,0,0,0.75)]`}
                  >
                    {shortCode}
                  </span>
                  <span
                    className={`${
                      is720p ? "text-[10px]" : "text-xs"
                    } font-extrabold uppercase tracking-[0.18em] text-white/80 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]`}
                  >
                    {team.teamName}
                  </span>
                </div>

                {/* Stacked Character Cutouts + Dark Name Pills */}
                <div
                  className={`relative z-10 flex flex-col items-center justify-center ${
                    memberCount <= 3 ? "gap-2" : "gap-1.5"
                  } w-full h-full py-4 pl-10 pr-4`}
                >
                  {team.participants.slice(0, 5).map((member, mIdx) => {
                    const imgSrc = member.uma?.avatarImg || null;
                    const styleBadge = member.runningStyle;

                    return (
                      <div
                        key={member.id}
                        className="uma-stagger-in relative flex flex-col items-center justify-end"
                        style={
                          {
                            "--uma-delay": `${tIdx * 90 + mIdx * 70}ms`,
                          } as React.CSSProperties
                        }
                      >
                        <div
                          className="relative flex items-center justify-center"
                          style={{
                            width: `${avatarSize}px`,
                            height: `${avatarSize}px`,
                          }}
                        >
                          {imgSrc ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={imgSrc}
                              alt={member.uma?.characterName || member.playerName}
                              className="w-full h-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)]"
                            />
                          ) : (
                            <div
                              className="w-20 h-20 rounded-full flex items-center justify-center"
                              style={{
                                backgroundColor: "rgba(255,255,255,0.1)",
                                border: "1px solid rgba(255,255,255,0.2)",
                              }}
                            >
                              <Sparkles className="w-8 h-8 text-white/60" />
                            </div>
                          )}
                        </div>

                        {/* Sleek Dark Player Pill */}
                        <div
                          className="-mt-4 relative z-10 px-4 py-1 rounded-full flex items-center gap-2 shadow-xl"
                          style={{
                            backgroundColor: "rgba(12, 11, 18, 0.9)",
                            border: "1px solid rgba(255,255,255,0.14)",
                            maxWidth: "240px",
                          }}
                        >
                          {data.showGateNumbers && member.gateNumber && (
                            <span
                              className="text-[10px] font-black font-mono px-1.5 py-0.5 rounded bg-white/15 text-amber-300"
                            >
                              #{member.gateNumber}
                            </span>
                          )}
                          <span
                            className={`${
                              is720p ? "text-xs" : "text-sm"
                            } font-extrabold text-white truncate`}
                          >
                            {member.playerName}
                          </span>
                          {data.showRunningStyle && styleBadge && (
                            <span
                              className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded"
                              style={{
                                backgroundColor: styleBadge.bg,
                                color: styleBadge.text,
                              }}
                            >
                              {styleBadge.label}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Rotated Gold VS Badges positioned cleanly along panel dividers */}
          {visibleTeams.length > 1 &&
            visibleTeams.length <= 4 &&
            visibleTeams.slice(0, -1).map((t, idx) => {
              const leftPct = ((idx + 1) / visibleTeams.length) * 100;
              return (
                <div
                  key={`vs-${t.teamId}`}
                  className="absolute z-30 pointer-events-none"
                  style={{
                    left: `${leftPct}%`,
                    top: is720p ? "16px" : "24px",
                    transform: "translateX(-50%) rotate(-8deg)",
                  }}
                >
                  <span
                    className={`${
                      is720p ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-base"
                    } rounded-md font-black font-display uppercase tracking-wider shadow-lg inline-block`}
                    style={{
                      backgroundColor: "#FDE047",
                      color: "#111827",
                      boxShadow: "0 6px 20px rgba(0,0,0,0.45)",
                    }}
                  >
                    VS
                  </span>
                </div>
              );
            })}
        </div>
      ) : showRoster && participants.length > 0 ? (
        /* INDIVIDUAL MODE ESPORTS GRID (same cohesive dark broadcast language) */
        <div
          className={`flex-1 min-h-0 flex items-center justify-center ${
            is720p ? "p-5" : "p-8"
          }`}
        >
          <div
            className="grid gap-4 w-full max-w-[1680px]"
            style={{
              gridTemplateColumns: `repeat(${Math.min(
                participants.length <= 4 ? participants.length : participants.length <= 8 ? 4 : 6,
                participants.length
              )}, minmax(0, 1fr))`,
            }}
          >
            {participants.map((p, idx) => {
              const imgSrc = p.uma?.avatarImg || null;
              const styleBadge = p.runningStyle;
              return (
                <div
                  key={p.id}
                  className="uma-stagger-in relative rounded-2xl overflow-hidden flex flex-col items-center p-4"
                  style={
                    {
                      background: `linear-gradient(180deg, ${hexToRgba(
                        p.teamColor || theme.primaryDeep,
                        0.28
                      )} 0%, rgba(16, 14, 24, 0.95) 100%)`,
                      border: "1px solid rgba(255,255,255,0.1)",
                      "--uma-delay": `${idx * 45}ms`,
                    } as React.CSSProperties
                  }
                >
                  <div className="relative w-28 h-28 flex items-center justify-center">
                    {imgSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imgSrc}
                        alt={p.uma?.characterName || p.playerName}
                        className="w-full h-full object-contain drop-shadow-lg"
                      />
                    ) : (
                      <Sparkles className="w-8 h-8 text-white/40" />
                    )}
                  </div>
                  <div
                    className="-mt-2 px-3 py-1 rounded-full text-xs font-extrabold text-white truncate max-w-full"
                    style={{
                      backgroundColor: "rgba(10, 9, 15, 0.9)",
                      border: "1px solid rgba(255,255,255,0.14)",
                    }}
                  >
                    {p.playerName}
                  </div>
                  {p.uma?.characterName && (
                    <span className="mt-1.5 text-[11px] font-bold text-white/75 truncate max-w-full">
                      {p.uma.characterName}
                    </span>
                  )}
                  {data.showRunningStyle && styleBadge && (
                    <span
                      className="mt-1 px-2 py-0.5 rounded text-[9px] font-black uppercase"
                      style={{
                        backgroundColor: styleBadge.bg,
                        color: styleBadge.text,
                      }}
                    >
                      {styleBadge.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-white/60 text-sm font-bold">
          Waiting for match participants...
        </div>
      )}
    </div>
  );
}
