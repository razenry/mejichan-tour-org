"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import {
  extractMatchParticipants,
  resolveEffectiveDisplayMode,
} from "@/lib/overlayLayout";
import { hexToRgba, resolveThemeTokens } from "@/lib/themes";
import { resolveOverlayAnimation } from "@/lib/animations";
import {
  decodeRoomGroundCondition,
  decodeRoomSeason,
  decodeRoomWeather,
} from "@/lib/umaImages";
import { UmaArtwork } from "@/components/overlay/UmaArtwork";
import { Trophy, Sparkles, Radio, Lock } from "lucide-react";

interface LobbyOverlayProps {
  data: OverlayData;
}

function chooseBalancedColumns(count: number): number {
  if (count <= 1) return 1;
  if (count <= 3) return count;
  if (count === 4) return 4;
  if (count <= 6) return 3;
  if (count <= 8) return 4;
  if (count <= 9) return 3;
  if (count <= 12) return 4;
  if (count <= 15) return 5;
  return 6;
}

export function LobbyOverlay({ data }: LobbyOverlayProps) {
  const match = data.currentMatch;
  const tournament = data.tournament;
  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);
  const confirmedRoom = data.confirmedRoom ?? null;
  const roomRacers = confirmedRoom
    ? confirmedRoom.participants.filter((p) => !p.isSpectator)
    : [];

  const viewportClass =
    data.canvasPreset === "720p"
      ? "overlay-viewport-720p"
      : data.canvasPreset === "vertical"
      ? "overlay-viewport-vertical"
      : "overlay-viewport";

  const is720p = data.canvasPreset === "720p";

  if (!match && roomRacers.length === 0) {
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
            No Match or Confirmed Room Yet
          </h2>
          <p className="text-xs mt-1.5 text-white/60">
            Confirm a detected Mejichan room or publish a match in Race Control to display the lobby roster.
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

  const matchHeading = match
    ? match.title || `${match.group.name} Match ${match.matchNumber}`
    : confirmedRoom?.roomName || `Room #${confirmedRoom?.roomId}`;

  const visibleTeams = teams.filter((t) => t.participants.length > 0);
  const useSlantedTeamPanels =
    effectiveMode === "team" && visibleTeams.length >= 1 && visibleTeams.length <= 4;

  const liveWeather = decodeRoomWeather(confirmedRoom?.weather);
  const liveGround = decodeRoomGroundCondition(confirmedRoom?.groundCondition);
  const liveSeason = decodeRoomSeason(confirmedRoom?.season);
  const displayWeather = liveWeather || match?.weather || null;
  const displayGround = liveGround || match?.trackCondition || null;
  const displaySurface = match?.surface || (liveSeason ? liveSeason : "TURF");
  const roomParticipantTotal = confirmedRoom?.currentEntryNum ?? participants.length;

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
      {/* TOP ESPORTS HEADER BAR */}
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
            <div className="flex items-center gap-3 min-w-0 flex-wrap">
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
              {confirmedRoom && (
                <span
                  className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider inline-flex items-center gap-1.5"
                  style={{
                    backgroundColor: confirmedRoom.rosterLocked
                      ? "rgba(250, 204, 21, 0.16)"
                      : "rgba(56, 189, 248, 0.16)",
                    color: confirmedRoom.rosterLocked ? "#FDE68A" : "#7DD3FC",
                    border: confirmedRoom.rosterLocked
                      ? "1px solid rgba(250, 204, 21, 0.4)"
                      : "1px solid rgba(56, 189, 248, 0.35)",
                  }}
                >
                  {confirmedRoom.rosterLocked ? (
                    <Lock className="w-3 h-3" />
                  ) : (
                    <Radio className="w-3 h-3" />
                  )}
                  {confirmedRoom.roomName ? `${confirmedRoom.roomName} · ` : ""}
                  ROOM #{confirmedRoom.roomId}
                  {confirmedRoom.entryNum
                    ? ` · ${roomParticipantTotal}/${confirmedRoom.entryNum}`
                    : ` · ${participants.length} UMAS`}
                  {confirmedRoom.rosterLocked ? " · LOCKED" : ""}
                </span>
              )}
            </div>
          ) : (
            <div />
          )}

          {showTrack && (match || displayWeather || displayGround) && (
            <div className="flex items-center gap-4 shrink-0">
              {match && (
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
              )}

              <div className="text-right leading-tight">
                {match && (
                  <div
                    className={`${
                      is720p ? "text-base" : "text-xl"
                    } font-black font-display uppercase tracking-wide flex items-center justify-end gap-1.5`}
                  >
                    <span className="text-white">{match.trackName}</span>
                    <span style={{ color: "#FACC15" }}>{match.distance}M</span>
                  </div>
                )}
                <div
                  className={`${
                    is720p ? "text-[10px]" : "text-xs"
                  } font-bold uppercase tracking-widest text-white/65`}
                >
                  {[
                    displaySurface?.toUpperCase(),
                    liveSeason && match?.surface ? liveSeason.toUpperCase() : null,
                    displayWeather?.toUpperCase(),
                    displayGround?.toUpperCase(),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
            </div>
          )}
        </header>
      )}

      {/* MAIN BODY */}
      {showRoster && useSlantedTeamPanels ? (
        /* SLANTED FULL-BLEED VS TEAM PANELS (Supports both Mejichan 2-4 Trainer Rooms & Manual Teams) */
        <div className="relative flex-1 min-h-0 flex w-full overflow-hidden">
          {visibleTeams.map((team, tIdx) => {
            const teamColor = team.teamColor || theme.primaryDeep;
            const shortCode = (team.teamShortName || team.teamName)
              .slice(0, 6)
              .toUpperCase();
            const isFirst = tIdx === 0;
            const isLast = tIdx === visibleTeams.length - 1;
            const slantPct = visibleTeams.length <= 3 ? "4%" : "2.5%";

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
                  ? 175
                  : 245
                : memberCount === 3
                ? is720p
                  ? 145
                  : 210
                : is720p
                ? 110
                : 155;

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
                {/* Watermark Team Logo Background */}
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

                {/* Vertical Rotated Team/Trainer Label on Bottom-Left */}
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

                {/* Diagonal Staircase Character Standees (Top-Right -> Center -> Bottom-Left) + Floating Motion */}
                <div
                  className={`relative z-10 flex flex-col items-center justify-center ${
                    memberCount <= 3 ? "gap-1.5" : "gap-1"
                  } w-full h-full py-4 pl-12 pr-6`}
                >
                  {team.participants.slice(0, 5).map((member, mIdx) => {
                    const visibleCount = Math.min(team.participants.length, 5);
                    // Diagonal staircase: top (mIdx=0) -> right, middle -> center, bottom -> left
                    const normPos =
                      visibleCount <= 1 ? 0 : (mIdx / (visibleCount - 1)) * 2 - 1;
                    const maxSpreadX =
                      visibleCount <= 2
                        ? is720p
                          ? 46
                          : 78
                        : visibleCount === 3
                        ? is720p
                          ? 54
                          : 92
                        : is720p
                        ? 38
                        : 64;
                    const stairShiftX = Math.round(-normPos * maxSpreadX);

                    const artUrls = member.uma?.standeeCandidates?.length
                      ? member.uma.standeeCandidates
                      : [member.uma?.renderImg, member.uma?.avatarImg];
                    const styleBadge = member.runningStyle;
                    const sameAsTeam =
                      member.playerName.trim().toLowerCase() ===
                      team.teamName.trim().toLowerCase();
                    const pillPrimary = sameAsTeam
                      ? member.uma?.characterName || member.playerName
                      : member.playerName;
                    const pillSecondary = sameAsTeam
                      ? null
                      : member.uma?.characterName || null;

                    return (
                      <div
                        key={member.id}
                        className="uma-stagger-in relative flex flex-col items-center justify-end"
                        style={
                          {
                            "--uma-delay": `${tIdx * 100 + mIdx * 85}ms`,
                            marginLeft: `${stairShiftX * 2}px`,
                          } as React.CSSProperties
                        }
                      >
                        {/* Weightless staggered levitation wrapper */}
                        <div
                          className={`${
                            anim.floatingEnabled ? "uma-lobby-float" : ""
                          } relative flex flex-col items-center justify-end`}
                          style={
                            {
                              "--uma-float-delay": `${((tIdx * 3 + mIdx) * 0.48).toFixed(2)}s`,
                              "--uma-float-dur": `${(4.1 + ((tIdx + mIdx) % 3) * 0.55).toFixed(2)}s`,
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
                            {/* Soft floating aura beneath character */}
                            <div
                              className="pointer-events-none absolute bottom-1 w-3/4 h-5 rounded-full blur-md opacity-45"
                              style={{ backgroundColor: teamColor }}
                            />
                            <UmaArtwork
                              urls={artUrls}
                              alt={member.uma?.characterName || member.playerName}
                              className="w-full h-full object-contain drop-shadow-[0_16px_26px_rgba(0,0,0,0.68)]"
                              fallback={
                                <div
                                  className="w-20 h-20 rounded-full flex items-center justify-center"
                                  style={{
                                    backgroundColor: "rgba(255,255,255,0.1)",
                                    border: "1px solid rgba(255,255,255,0.2)",
                                  }}
                                >
                                  <Sparkles className="w-8 h-8 text-white/60" />
                                </div>
                              }
                            />
                          </div>

                          {/* Sleek Dark Uma / Player Pill */}
                          <div
                            className="-mt-4 relative z-10 px-4 py-1 rounded-full flex items-center gap-2 shadow-xl"
                            style={{
                              backgroundColor: "rgba(12, 11, 18, 0.94)",
                              border: `1px solid ${hexToRgba(teamColor, 0.55)}`,
                              boxShadow: `0 8px 20px rgba(0,0,0,0.55), 0 0 12px ${hexToRgba(teamColor, 0.22)}`,
                              maxWidth: "280px",
                            }}
                          >
                            {data.showGateNumbers && member.gateNumber && (
                              <span className="text-[10px] font-black font-mono px-1.5 py-0.5 rounded bg-white/15 text-amber-300">
                                #{member.gateNumber}
                              </span>
                            )}
                            <span
                              className={`${
                                is720p ? "text-xs" : "text-sm"
                              } font-extrabold text-white truncate`}
                            >
                              {pillPrimary}
                            </span>
                            {data.showRunningStyle && styleBadge && (
                              <span
                                className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded shrink-0"
                                style={{
                                  backgroundColor: styleBadge.bg,
                                  color: styleBadge.text,
                                }}
                              >
                                {styleBadge.label}
                              </span>
                            )}
                            {member.uma?.rankScore != null && (
                              <span className="text-[10px] font-mono font-black text-amber-300 shrink-0">
                                {member.uma.rankScore.toLocaleString()}
                              </span>
                            )}
                          </div>
                          {pillSecondary && (
                            <span className="mt-0.5 text-[11px] font-bold text-white/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] truncate max-w-[240px]">
                              {pillSecondary}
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
        /* DIAGONAL STAIRCASE LOBBY (Top-Right -> Center -> Bottom-Left) WITH LEVITATING CARDS */
        <div
          className={`relative flex-1 min-h-0 flex items-center justify-center overflow-hidden ${
            is720p ? "px-6 py-8" : "px-12 py-14"
          }`}
        >
          {/* Ambient diagonal energy guide lines behind the staircase */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              background:
                "linear-gradient(155deg, transparent 22%, rgba(250, 204, 21, 0.14) 50%, transparent 78%)",
            }}
          />
          {(() => {
            const cols = chooseBalancedColumns(participants.length);
            const totalRows = Math.ceil(participants.length / cols);
            const stepAmpY =
              participants.length <= 4
                ? is720p
                  ? 54
                  : 88
                : participants.length <= 9
                ? is720p
                  ? 34
                  : 54
                : is720p
                ? 20
                : 32;
            const rowShiftStepX =
              totalRows <= 1 ? 0 : participants.length <= 9 ? (is720p ? 20 : 34) : is720p ? 10 : 18;

            return (
              <div
                className="relative z-10 grid gap-4 w-full max-w-[1640px]"
                style={{
                  gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                }}
              >
                {participants.map((p, idx) => {
                  const colIdx = idx % cols;
                  const rowIdx = Math.floor(idx / cols);
                  // Diagonal slope: right column highest (-stepAmpY), center middle (0), left column lowest (+stepAmpY)
                  const colNorm = cols <= 1 ? 0 : (colIdx / (cols - 1)) * 2 - 1;
                  const stairY = Math.round(-colNorm * stepAmpY);
                  const rowNorm = totalRows <= 1 ? 0 : (rowIdx / (totalRows - 1)) * 2 - 1;
                  const stairX = Math.round(-rowNorm * rowShiftStepX);

                  const artUrls = p.uma?.standeeCandidates?.length
                    ? p.uma.standeeCandidates
                    : [p.uma?.renderImg, p.uma?.avatarImg];
                  const styleBadge = p.runningStyle;
                  const cardColor = p.teamColor || theme.primaryDeep;

                  return (
                    <div
                      key={p.id}
                      data-lobby-stair-idx={idx}
                      className="relative"
                      style={{
                        transform: `translate3d(${stairX}px, ${stairY}px, 0)`,
                      }}
                    >
                      <div
                        className="uma-stagger-in"
                        style={
                          {
                            "--uma-delay": `${idx * 55}ms`,
                          } as React.CSSProperties
                        }
                      >
                      <div
                        className={`${
                          anim.floatingEnabled ? "uma-lobby-float" : ""
                        } uma-card-sheen relative rounded-2xl overflow-hidden flex flex-col items-center p-4 shadow-2xl`}
                        style={
                          {
                            background: `linear-gradient(165deg, ${hexToRgba(
                              cardColor,
                              0.34,
                            )} 0%, rgba(16, 14, 24, 0.96) 100%)`,
                            border: `1px solid ${hexToRgba(cardColor, 0.45)}`,
                            boxShadow: `0 16px 32px rgba(0,0,0,0.52), 0 0 18px ${hexToRgba(cardColor, 0.16)}`,
                            "--uma-float-delay": `${(idx * 0.38).toFixed(2)}s`,
                            "--uma-float-dur": `${(4.2 + (idx % 4) * 0.45).toFixed(2)}s`,
                          } as React.CSSProperties
                        }
                      >
                        <div className="w-full flex items-center justify-between text-[10px] font-black uppercase tracking-wider mb-1">
                          <span className="px-2 py-0.5 rounded bg-black/50 text-amber-300 font-mono">
                            {p.gateNumber ? `G${p.gateNumber}` : `#${idx + 1}`}
                          </span>
                          <span
                            className="px-2 py-0.5 rounded-full text-white truncate max-w-[140px]"
                            style={{ backgroundColor: hexToRgba(cardColor, 0.38) }}
                          >
                            {p.teamName}
                          </span>
                        </div>

                        <div
                          className={`relative flex items-center justify-center ${
                            participants.length <= 6
                              ? "w-36 h-36"
                              : participants.length <= 12
                              ? "w-28 h-28"
                              : "w-24 h-24"
                          }`}
                        >
                          <UmaArtwork
                            urls={artUrls}
                            alt={p.uma?.characterName || p.playerName}
                            className="w-full h-full object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]"
                            fallback={
                              <div className="w-16 h-16 rounded-full bg-white/[0.06] border border-white/15 flex items-center justify-center">
                                <Sparkles className="w-7 h-7 text-white/45" />
                              </div>
                            }
                          />
                        </div>
                        <div
                          className="-mt-2 px-3.5 py-1 rounded-full text-xs font-extrabold text-white truncate max-w-full"
                          style={{
                            backgroundColor: "rgba(10, 9, 15, 0.94)",
                            border: `1px solid ${hexToRgba(cardColor, 0.45)}`,
                          }}
                        >
                          {p.playerName}
                        </div>
                        {p.uma?.characterName && (
                          <span className="mt-1.5 text-sm font-black font-display text-white truncate max-w-full">
                            {p.uma.characterName}
                          </span>
                        )}
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap justify-center">
                          {data.showRunningStyle && styleBadge && (
                            <span
                              className="px-2 py-0.5 rounded text-[9px] font-black uppercase"
                              style={{
                                backgroundColor: styleBadge.bg,
                                color: styleBadge.text,
                              }}
                            >
                              {styleBadge.label}
                            </span>
                          )}
                          {p.uma?.rankScore != null && (
                            <span className="text-[10px] font-mono font-bold text-amber-300/90">
                              {p.uma.rankScore.toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-white/60 text-sm font-bold">
          Waiting for match participants...
        </div>
      )}
    </div>
  );
}
