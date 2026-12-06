"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import type {
  RoomTrainedCharaAptitudes,
  RoomTrainedCharaSkill,
} from "@/lib/telemetry/schema";
import {
  extractMatchParticipants,
  normalizeRunningStyle,
  type NormalizedUmaStats,
} from "@/lib/overlayLayout";
import { resolveOverlayAnimation } from "@/lib/animations";
import { hexToRgba } from "@/lib/themes";
import { resolveUmaImageUrls } from "@/lib/umaImages";
import { normalizeScoringRules, pointsFor } from "@/lib/race-engine/results";
import { resolveUmaRankGrade } from "@/lib/umaAnalysis";
import { UmaArtwork } from "@/components/overlay/UmaArtwork";
import {
  UmaAptitudeMatrix,
  UmaSkillPills,
  UmaStatsBarGrid,
} from "@/components/overlay/UmaDetailWidgets";
import {
  BroadcastHeader,
  BroadcastPill,
  BroadcastViewport,
} from "@/components/overlay/BroadcastPrimitives";
import { Crown, Sparkles, Trophy, User } from "lucide-react";

interface ResultOverlayProps {
  data: OverlayData;
}

interface ResolvedFinisherRow {
  key: string;
  rank: number;
  points: number;
  charaName: string;
  trainerName: string;
  outfitName: string | null;
  teamId: string | null;
  teamName: string;
  teamShortName: string;
  teamColor: string;
  runningStyleLabel: string | null;
  time: string | null;
  portraitUrls: string[];
  standeeUrls: string[];
  rankScore: number | null;
  rankGrade: number | null;
  stats: NormalizedUmaStats | null;
  aptitudes: RoomTrainedCharaAptitudes | null;
  skills: RoomTrainedCharaSkill[];
}

export function ResultOverlay({ data }: ResultOverlayProps) {
  const match = data.currentMatch;
  const tournament = data.tournament;
  const anim = resolveOverlayAnimation(data, "result");
  const is720p = data.canvasPreset === "720p";

  const { participants: normalizedParticipants, teams: normalizedTeams } =
    extractMatchParticipants(data);
  const scoringRules = normalizeScoringRules(
    data.officialResult?.appliedScoringSnapshot ?? data.scoringRules,
  );

  // Build unified #1 -> last finisher list across OfficialResult -> DB matchResults -> Provisional Live
  let resultOriginBadge = "NO RESULT";
  let resultSourceKind: "archive" | "official" | "db" | "provisional" | "empty" = "empty";
  let finishers: ResolvedFinisherRow[] = [];

  const matchParticipantsById = new Map(
    (match?.participants ?? []).map((p) => [p.id, p]),
  );

  if (data.latestArchive && Array.isArray(data.latestArchive.entries) && data.latestArchive.entries.length > 0) {
    resultSourceKind = "archive";
    resultOriginBadge = `CATATAN HASIL PANITIA · RACE #${data.latestArchive.raceNumber}`;
    finishers = [...data.latestArchive.entries]
      .sort((a, b) => a.finalPosition - b.finalPosition || a.participantNumber - b.participantNumber)
      .map((ent, idx) => {
        const matchedNorm =
          normalizedParticipants.find(
            (np) =>
              np.identityNumber === ent.participantNumber ||
              (np.playerName.trim().toLowerCase() === ent.playerName.trim().toLowerCase() &&
                np.uma?.characterName.trim().toLowerCase() === ent.umaName.trim().toLowerCase()),
          ) ??
          normalizedParticipants.find(
            (np) =>
              np.uma?.characterName.trim().toLowerCase() === ent.umaName.trim().toLowerCase(),
          );
        const art = resolveUmaImageUrls({
          cardId: matchedNorm?.uma?.cardId ?? null,
          charaId: matchedNorm?.uma?.charaId ?? null,
          dbRenderImg: matchedNorm?.uma?.renderImg ?? null,
          dbThumbImg: matchedNorm?.uma?.avatarImg ?? null,
        });
        const teamName = ent.teamName || matchedNorm?.teamName || ent.playerName;
        return {
          key: `arch-${idx}-${ent.participantNumber}-${ent.playerName}`,
          rank: ent.finalPosition,
          points: pointsFor(ent.finalPosition, scoringRules),
          charaName: ent.umaName,
          trainerName: ent.playerName,
          outfitName: matchedNorm?.uma?.outfitName ?? null,
          teamId: matchedNorm?.teamId ?? null,
          teamName,
          teamShortName: (matchedNorm?.teamShortName || teamName).toUpperCase(),
          teamColor: matchedNorm?.teamColor || "#6366F1",
          runningStyleLabel: matchedNorm?.runningStyle?.label ?? null,
          time: ent.note || null,
          portraitUrls:
            matchedNorm?.uma?.portraitCandidates?.length
              ? matchedNorm.uma.portraitCandidates
              : art.portraitCandidates,
          standeeUrls:
            matchedNorm?.uma?.standeeCandidates?.length
              ? matchedNorm.uma.standeeCandidates
              : art.standeeCandidates,
          rankScore: matchedNorm?.uma?.rankScore ?? null,
          rankGrade: matchedNorm?.uma?.rank ?? null,
          stats: matchedNorm?.uma?.stats ?? null,
          aptitudes: matchedNorm?.uma?.aptitudes ?? null,
          skills: matchedNorm?.uma?.skills ?? [],
        };
      });
  } else if (data.officialResult && data.officialResult.placements.length > 0) {
    resultSourceKind = "official";
    resultOriginBadge = `OFFICIAL RESULT v${data.officialResult.version}`;
    finishers = [...data.officialResult.placements]
      .sort((a, b) => a.rank - b.rank)
      .map((pl) => {
        const mp = matchParticipantsById.get(pl.participantId);
        const matchedNorm =
          normalizedParticipants.find((np) => np.id === pl.participantId) ??
          normalizedParticipants.find(
            (np) =>
              mp &&
              np.playerName.trim().toLowerCase() === mp.player.name.trim().toLowerCase() &&
              (!mp.uma?.character.nameEn ||
                np.uma?.characterName.trim().toLowerCase() ===
                  mp.uma.character.nameEn.trim().toLowerCase()),
          );

        const charaName =
          mp?.uma?.character.nameEn ||
          mp?.uma?.character.nameJp ||
          matchedNorm?.uma?.characterName ||
          mp?.player.name ||
          `Participant ${pl.participantId.slice(0, 6)}`;
        const trainerName =
          mp?.player.name || matchedNorm?.playerName || "Unknown Trainer";

        const art = resolveUmaImageUrls({
          cardId: mp?.uma?.outfit?.outfitId ?? matchedNorm?.uma?.cardId ?? null,
          charaId: mp?.uma?.character?.charaId ?? matchedNorm?.uma?.charaId ?? null,
          dbRenderImg: mp?.uma?.outfit?.renderImg || mp?.uma?.character?.detailImg || null,
          dbThumbImg: mp?.uma?.outfit?.thumbImg || mp?.uma?.character?.thumbImg || null,
        });

        const teamColor = mp?.team?.color || matchedNorm?.teamColor || "#6366F1";
        const teamName = mp?.team?.name || matchedNorm?.teamName || trainerName;

        return {
          key: pl.participantId,
          rank: pl.rank,
          points: pl.points,
          charaName,
          trainerName,
          outfitName:
            mp?.uma?.outfit?.outfitName ||
            mp?.uma?.outfit?.titleEn ||
            matchedNorm?.uma?.outfitName ||
            null,
          teamId: mp?.team?.id ?? matchedNorm?.teamId ?? null,
          teamName,
          teamShortName: (mp?.team?.shortName || teamName).toUpperCase(),
          teamColor,
          runningStyleLabel:
            mp?.uma?.runningStyle ||
            mp?.uma?.outfit?.runningStyle ||
            matchedNorm?.runningStyle?.label ||
            null,
          time: null,
          portraitUrls:
            matchedNorm?.uma?.portraitCandidates?.length
              ? matchedNorm.uma.portraitCandidates
              : art.portraitCandidates,
          standeeUrls:
            matchedNorm?.uma?.standeeCandidates?.length
              ? matchedNorm.uma.standeeCandidates
              : art.standeeCandidates,
          rankScore: matchedNorm?.uma?.rankScore ?? null,
          rankGrade: matchedNorm?.uma?.rank ?? null,
          stats: matchedNorm?.uma?.stats ?? null,
          aptitudes: matchedNorm?.uma?.aptitudes ?? null,
          skills: matchedNorm?.uma?.skills ?? [],
        };
      });
  } else if (match?.matchResults && match.matchResults.length > 0) {
    resultSourceKind = "db";
    resultOriginBadge = `CONFIRMED MATCH RESULT`;
    finishers = [...match.matchResults]
      .sort((a, b) => a.rank - b.rank)
      .map((r) => {
        const matchedNorm =
          normalizedParticipants.find(
            (np) =>
              np.playerName.trim().toLowerCase() === r.player.name.trim().toLowerCase() &&
              (!r.character?.nameEn ||
                np.uma?.characterName.trim().toLowerCase() ===
                  r.character.nameEn.trim().toLowerCase()),
          ) ??
          normalizedParticipants.find(
            (np) =>
              r.character?.nameEn &&
              np.uma?.characterName.trim().toLowerCase() === r.character.nameEn.trim().toLowerCase(),
          );

        const art = resolveUmaImageUrls({
          cardId: matchedNorm?.uma?.cardId ?? null,
          charaId: matchedNorm?.uma?.charaId ?? null,
          dbRenderImg: matchedNorm?.uma?.renderImg ?? null,
          dbThumbImg: r.character?.thumbImg ?? null,
        });

        return {
          key: r.id,
          rank: r.rank,
          points: r.points,
          charaName: r.character?.nameEn || matchedNorm?.uma?.characterName || r.player.name,
          trainerName: r.player.name,
          outfitName: matchedNorm?.uma?.outfitName ?? null,
          teamId: matchedNorm?.teamId ?? null,
          teamName: matchedNorm?.teamName ?? r.player.name,
          teamShortName: (matchedNorm?.teamShortName || matchedNorm?.teamName || r.player.name).toUpperCase(),
          teamColor: matchedNorm?.teamColor || "#6366F1",
          runningStyleLabel: matchedNorm?.runningStyle?.label ?? null,
          time: r.time || null,
          portraitUrls:
            matchedNorm?.uma?.portraitCandidates?.length
              ? matchedNorm.uma.portraitCandidates
              : art.portraitCandidates,
          standeeUrls:
            matchedNorm?.uma?.standeeCandidates?.length
              ? matchedNorm.uma.standeeCandidates
              : art.standeeCandidates,
          rankScore: matchedNorm?.uma?.rankScore ?? null,
          rankGrade: matchedNorm?.uma?.rank ?? null,
          stats: matchedNorm?.uma?.stats ?? null,
          aptitudes: matchedNorm?.uma?.aptitudes ?? null,
          skills: matchedNorm?.uma?.skills ?? [],
        };
      });
  } else if (data.liveRace && data.liveRace.runners.length > 0) {
    resultSourceKind = "provisional";
    resultOriginBadge = "PROVISIONAL LIVE ORDER";
    const standingsMap = new Map(data.liveRace.standings.map((s) => [s.gate, s.rank]));

    finishers = [...data.liveRace.runners]
      .sort((a, b) => {
        const ra = a.finishOrder && a.finishOrder > 0 ? a.finishOrder : standingsMap.get(a.gate) ?? a.curOrder ?? a.gate;
        const rb = b.finishOrder && b.finishOrder > 0 ? b.finishOrder : standingsMap.get(b.gate) ?? b.curOrder ?? b.gate;
        return ra - rb || a.gate - b.gate;
      })
      .map((runner, idx) => {
        const rank = idx + 1;
        const matchedNorm =
          normalizedParticipants.find((np) => np.gateNumber === runner.gate) ??
          normalizedParticipants.find(
            (np) =>
              runner.charaName &&
              np.uma?.characterName.trim().toLowerCase() === runner.charaName.trim().toLowerCase(),
          );
        const art = resolveUmaImageUrls({
          cardId: matchedNorm?.uma?.cardId ?? null,
          charaId: matchedNorm?.uma?.charaId ?? runner.charaId ?? null,
          dbThumbImg: matchedNorm?.uma?.avatarImg ?? null,
          dbRenderImg: matchedNorm?.uma?.renderImg ?? null,
        });

        const teamName = matchedNorm?.teamName || runner.trainerName || `Gate ${runner.gate}`;
        return {
          key: `live-${runner.gate}`,
          rank,
          points: pointsFor(rank, scoringRules),
          charaName: matchedNorm?.uma?.characterName || runner.charaName || `Gate ${runner.gate}`,
          trainerName: matchedNorm?.playerName || runner.trainerName || "Trainer",
          outfitName: matchedNorm?.uma?.outfitName ?? null,
          teamId: matchedNorm?.teamId ?? null,
          teamName,
          teamShortName: (matchedNorm?.teamShortName || teamName).toUpperCase(),
          teamColor: matchedNorm?.teamColor || "#6366F1",
          runningStyleLabel:
            matchedNorm?.runningStyle?.label ??
            normalizeRunningStyle(undefined)?.label ??
            null,
          time: null,
          portraitUrls:
            matchedNorm?.uma?.portraitCandidates?.length
              ? matchedNorm.uma.portraitCandidates
              : art.portraitCandidates,
          standeeUrls:
            matchedNorm?.uma?.standeeCandidates?.length
              ? matchedNorm.uma.standeeCandidates
              : art.standeeCandidates,
          rankScore: matchedNorm?.uma?.rankScore ?? null,
          rankGrade: matchedNorm?.uma?.rank ?? null,
          stats: matchedNorm?.uma?.stats ?? null,
          aptitudes: matchedNorm?.uma?.aptitudes ?? null,
          skills: matchedNorm?.uma?.skills ?? [],
        };
      });
  }

  // Recompute match team points directly from finishers & configured tournament rules
  const teamScoreMap = new Map<
    string,
    { teamName: string; shortName: string; color: string; points: number; firsts: number }
  >();

  if (match?.matchTeams) {
    match.matchTeams.forEach((mt) => {
      teamScoreMap.set(mt.team.name.trim().toLowerCase(), {
        teamName: mt.team.name,
        shortName: (mt.team.shortName || mt.team.name).toUpperCase(),
        color: mt.team.color,
        points: 0,
        firsts: 0,
      });
    });
  } else {
    normalizedTeams.forEach((nt) => {
      teamScoreMap.set(nt.teamName.trim().toLowerCase(), {
        teamName: nt.teamName,
        shortName: (nt.teamShortName || nt.teamName).toUpperCase(),
        color: nt.teamColor,
        points: 0,
        firsts: 0,
      });
    });
  }

  finishers.forEach((f) => {
    const key = f.teamName.trim().toLowerCase();
    const existing = teamScoreMap.get(key) ?? {
      teamName: f.teamName,
      shortName: f.teamShortName,
      color: f.teamColor,
      points: 0,
      firsts: 0,
    };
    existing.points += f.points;
    if (f.rank === 1) existing.firsts += 1;
    teamScoreMap.set(key, existing);
  });

  const computedTeamStandings = Array.from(teamScoreMap.values()).sort(
    (a, b) => b.points - a.points || b.firsts - a.firsts,
  );

  const focusedRank = data.focusedResultRank ?? null;
  const focusedFinisher =
    focusedRank && focusedRank >= 1
      ? finishers.find((f) => f.rank === focusedRank) ?? null
      : null;

  const groupHeading = match?.group?.name || tournament.stage || "Match Results";
  const subtitle = match
    ? `${groupHeading} · Match ${match.matchNumber}`
    : data.confirmedRoom?.roomName || tournament.name;

  return (
    <BroadcastViewport canvasPreset={data.canvasPreset}>
      <BroadcastHeader
        eyebrow={`${tournament.name} · END OF MATCH RESULTS`}
        title={
          focusedFinisher
            ? `Rank #${focusedFinisher.rank} Breakdown · ${focusedFinisher.charaName}`
            : "Official Finisher Leaderboard (#1 → Last)"
        }
        subtitle={subtitle}
        rightContent={
          <BroadcastPill
            variant={
              resultSourceKind === "official" || resultSourceKind === "archive"
                ? "gold"
                : "info"
            }
            is720p={is720p}
          >
            <Trophy className="w-3.5 h-3.5" />
            {resultOriginBadge}
          </BroadcastPill>
        }
        is720p={is720p}
      />

      <main
        className={`flex-1 min-h-0 flex flex-col justify-between ${
          is720p ? "p-4 gap-3" : "p-7 gap-4"
        }`}
        style={{
          background:
            "radial-gradient(circle at 50% 12%, rgba(250, 204, 21, 0.14) 0%, rgba(9, 8, 13, 0.99) 68%)",
        }}
      >
        {/* Top Team Match Points Strip */}
        {computedTeamStandings.length > 0 && (
          <div className="max-w-[1740px] w-full mx-auto flex items-center gap-2.5 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-widest text-white/50 mr-1">
              MATCH TEAM SCORE
            </span>
            {computedTeamStandings.map((team, idx) => (
              <div
                key={team.teamName}
                className="px-3 py-1 rounded-xl flex items-center gap-2 border"
                style={{
                  backgroundColor:
                    idx === 0 ? "rgba(250, 204, 21, 0.12)" : "#12101A",
                  borderColor:
                    idx === 0 ? "rgba(250, 204, 21, 0.45)" : "#2A253D",
                }}
              >
                <span className="font-mono text-xs font-black text-white/60">
                  #{idx + 1}
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: team.color }}
                />
                <span className="text-xs font-black font-display text-white">
                  {team.shortName}
                </span>
                <span className="font-mono text-sm font-black text-amber-300">
                  {team.points} pts
                </span>
              </div>
            ))}
          </div>
        )}

        {finishers.length === 0 ? (
          <div className="my-auto mx-auto max-w-lg text-center px-8 py-10 rounded-2xl border border-[#2A253D] bg-[#12101A]">
            <Trophy className="w-12 h-12 mx-auto mb-3 text-amber-300/80" />
            <h2 className="text-2xl font-black font-display text-white">
              No Race Results Recorded Yet
            </h2>
            <p className="text-sm text-white/55 mt-2">
              Finish a race or confirm official placements in Race Control to display the complete finisher breakdown.
            </p>
          </div>
        ) : focusedFinisher ? (
          /* Single-Finisher Deep Detail View (#1 .. last selectable from Race Control) */
          (() => {
            const f = focusedFinisher;
            const rankBadge = resolveUmaRankGrade(f.rankScore, f.rankGrade);
            const isChampion = f.rank === 1;
            const accent = isChampion
              ? "#FACC15"
              : f.rank === 2
                ? "#E2E8F0"
                : f.rank === 3
                  ? "#FB923C"
                  : f.teamColor;

            return (
              <div className="flex-1 min-h-0 flex flex-col gap-3 max-w-[1740px] w-full mx-auto">
                <div
                  className="flex-1 min-h-0 rounded-3xl overflow-hidden grid grid-cols-12 border"
                  style={{
                    backgroundColor: "#12101A",
                    borderColor: isChampion ? "rgba(250, 204, 21, 0.65)" : "#2A253D",
                    boxShadow: isChampion
                      ? "0 24px 64px rgba(250, 204, 21, 0.16)"
                      : "0 20px 52px rgba(0, 0, 0, 0.55)",
                  }}
                >
                  {/* Left Standee */}
                  <div
                    className="col-span-4 relative flex flex-col justify-between p-6 border-r border-white/[0.08] overflow-hidden"
                    style={{
                      background: `linear-gradient(180deg, ${hexToRgba(
                        accent,
                        isChampion ? 0.3 : 0.18,
                      )} 0%, rgba(18, 16, 26, 0.97) 60%, rgba(9, 8, 13, 0.99) 100%)`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 z-10">
                      <span
                        className="px-4 py-1.5 rounded-full text-xs font-black font-display uppercase tracking-widest inline-flex items-center gap-1.5"
                        style={{
                          backgroundColor: isChampion ? "#FACC15" : "rgba(255,255,255,0.14)",
                          color: isChampion ? "#111827" : "#FFFFFF",
                        }}
                      >
                        {isChampion && <Crown className="w-3.5 h-3.5" />}
                        RANK #{f.rank}
                      </span>

                      <span className="font-mono text-2xl font-black text-amber-300">
                        +{f.points} <span className="text-xs text-white/60">PTS</span>
                      </span>
                    </div>

                    <div className="flex-1 min-h-0 flex items-end justify-center pt-3">
                      <UmaArtwork
                        urls={f.standeeUrls}
                        alt={f.charaName}
                        className="max-h-full w-auto object-contain object-bottom drop-shadow-[0_22px_44px_rgba(0,0,0,0.75)]"
                        fallback={
                          <div className="my-auto w-28 h-28 rounded-full flex items-center justify-center bg-white/[0.06] border border-white/15">
                            <Sparkles className="w-12 h-12 text-amber-300/60" />
                          </div>
                        }
                      />
                    </div>
                  </div>

                  {/* Right Full Details */}
                  <div className="col-span-8 p-6 flex flex-col justify-between gap-4 bg-[#09080D]/85">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300/85">
                            <span>{f.outfitName || "Race Finisher"}</span>
                            {f.runningStyleLabel && (
                              <span className="px-2 py-0.5 rounded bg-white/10 text-white text-[10px]">
                                {f.runningStyleLabel}
                              </span>
                            )}
                          </div>
                          <h2
                            className={`${
                              is720p ? "text-3xl" : "text-5xl"
                            } font-black font-display text-white tracking-tight truncate mt-0.5`}
                          >
                            {f.charaName}
                          </h2>
                          <div className="mt-2 flex items-center gap-2.5 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#12101A] border border-[#2A253D] text-xs font-bold text-white/90">
                              <User className="w-3.5 h-3.5 text-amber-300" />
                              Trainer: {f.trainerName}
                            </span>
                            <span
                              className="px-3 py-1 rounded-full text-xs font-extrabold text-white inline-flex items-center gap-1.5"
                              style={{
                                backgroundColor: hexToRgba(f.teamColor, 0.22),
                                border: `1px solid ${hexToRgba(f.teamColor, 0.55)}`,
                              }}
                            >
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: f.teamColor }}
                              />
                              {f.teamName}
                            </span>
                          </div>
                        </div>

                        {(f.rankScore != null || rankBadge) && (
                          <div className="shrink-0 px-4 py-2 rounded-2xl bg-[#12101A] border border-[#2A253D] text-right">
                            <div className="text-[10px] font-black uppercase tracking-widest text-white/50">
                              RATING SCORE
                            </div>
                            <div className="flex items-center justify-end gap-2 mt-0.5">
                              {rankBadge && (
                                <span
                                  className="px-2 py-0.5 rounded text-sm font-black font-display"
                                  style={{
                                    backgroundColor: rankBadge.bg,
                                    color: rankBadge.color,
                                    border: `1px solid ${rankBadge.border}`,
                                  }}
                                >
                                  {rankBadge.label}
                                </span>
                              )}
                              {f.rankScore != null && (
                                <span className="font-mono text-2xl font-black text-amber-300">
                                  ★ {f.rankScore.toLocaleString()}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <UmaStatsBarGrid stats={f.stats} compact={false} />
                      <UmaAptitudeMatrix aptitudes={f.aptitudes} compact={false} />
                    </div>

                    <div className="pt-3 border-t border-white/[0.08] space-y-1.5">
                      <div className="text-[10px] font-black uppercase tracking-widest text-white/55">
                        Acquired Skills ({f.skills.length})
                      </div>
                      {f.skills.length > 0 ? (
                        <UmaSkillPills skills={f.skills} maxVisible={24} />
                      ) : (
                        <div className="text-xs text-white/40 italic">
                          No detailed skill list captured for this entry.
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom #1..Last Quick Position Strip */}
                <div className="shrink-0 flex items-center gap-1.5 overflow-hidden flex-wrap">
                  {finishers.map((item) => {
                    const active = item.rank === f.rank;
                    return (
                      <div
                        key={item.key}
                        className="px-2.5 py-1 rounded-xl flex items-center gap-1.5 border text-xs font-bold"
                        style={{
                          backgroundColor: active
                            ? "rgba(250, 204, 21, 0.2)"
                            : "#12101A",
                          borderColor: active
                            ? "rgba(250, 204, 21, 0.7)"
                            : "#2A253D",
                        }}
                      >
                        <span className="font-mono font-black text-amber-300">
                          #{item.rank}
                        </span>
                        <span className="text-white truncate max-w-[110px]">
                          {item.charaName}
                        </span>
                        <span className="font-mono text-[11px] text-white/60">
                          +{item.points}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()
        ) : (
          /* Full Ranked #1 -> Last Detail Table (Stats, Aptitudes, Top Skills, Points) */
          <div className="max-w-[1740px] w-full mx-auto flex-1 min-h-0 rounded-2xl overflow-hidden bg-[#12101A] border border-[#2A253D] flex flex-col shadow-[0_20px_50px_rgba(0,0,0,0.55)]">
            <div className="grid grid-cols-12 items-center px-5 py-2.5 text-[10px] font-black uppercase tracking-[0.16em] text-white/50 border-b border-white/[0.08] bg-[#191624]">
              <div className="col-span-1">RANK</div>
              <div className="col-span-3">UMA MUSUME &amp; TRAINER</div>
              <div className="col-span-4">STATS &amp; KEY APTITUDES</div>
              <div className="col-span-3">KEY SKILLS (UNIQUE / GOLD)</div>
              <div className="col-span-1 text-right text-amber-300">PTS</div>
            </div>

            <div className="flex-1 min-h-0 divide-y divide-white/[0.06] overflow-y-auto">
              {finishers.map((f, idx) => {
                const rankBadge = resolveUmaRankGrade(f.rankScore, f.rankGrade);
                const isFirst = f.rank === 1;
                const isTop3 = f.rank <= 3;

                return (
                  <div
                    key={f.key}
                    data-animations={anim.transitionsEnabled ? "on" : "off"}
                    className={`uma-stagger-in grid grid-cols-12 items-center px-5 ${
                      finishers.length > 9 ? "py-1.5" : "py-2.5"
                    } gap-3`}
                    style={
                      {
                        backgroundColor: isFirst
                          ? "rgba(250, 204, 21, 0.08)"
                          : isTop3
                            ? "rgba(255, 255, 255, 0.025)"
                            : "transparent",
                        "--uma-delay": `${idx * 35}ms`,
                      } as React.CSSProperties
                    }
                  >
                    {/* Rank + Grade */}
                    <div className="col-span-1 flex items-center gap-1.5">
                      <span
                        className="font-mono font-black text-base"
                        style={{
                          color: isFirst
                            ? "#FACC15"
                            : f.rank === 2
                              ? "#E2E8F0"
                              : f.rank === 3
                                ? "#FB923C"
                                : "rgba(255,255,255,0.7)",
                        }}
                      >
                        #{f.rank}
                      </span>
                      {isFirst && <Crown className="w-4 h-4 text-amber-300 shrink-0" />}
                    </div>

                    {/* Photo + Uma Name + Trainer + Style + Rating */}
                    <div className="col-span-3 flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl overflow-hidden border bg-black/50 shrink-0"
                        style={{ borderColor: hexToRgba(f.teamColor, 0.6) }}
                      >
                        <UmaArtwork
                          urls={f.portraitUrls}
                          alt={f.charaName}
                          className="w-full h-full object-cover object-top"
                          fallback={
                            <div className="w-full h-full flex items-center justify-center text-xs font-black text-white/50">
                              #{f.rank}
                            </div>
                          }
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-black font-display text-sm text-white truncate">
                            {f.charaName}
                          </span>
                          {rankBadge && (
                            <span
                              className="px-1.5 py-0.2 rounded text-[9px] font-black shrink-0"
                              style={{
                                backgroundColor: rankBadge.bg,
                                color: rankBadge.color,
                                border: `1px solid ${rankBadge.border}`,
                              }}
                            >
                              {rankBadge.label}
                            </span>
                          )}
                          {f.rankScore != null && (
                            <span className="font-mono text-[10px] font-bold text-amber-300 shrink-0">
                              ★{f.rankScore.toLocaleString()}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-white/65 truncate">
                          <span className="truncate font-semibold">{f.trainerName}</span>
                          <span className="text-white/30">·</span>
                          <span
                            className="font-bold truncate"
                            style={{ color: f.teamColor }}
                          >
                            {f.teamShortName}
                          </span>
                          {f.runningStyleLabel && (
                            <span className="px-1.5 py-0.2 rounded bg-white/10 text-[9px] font-black text-white/80 shrink-0">
                              {f.runningStyleLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Compact Stats + Key Aptitudes */}
                    <div className="col-span-4 space-y-1 min-w-0">
                      <UmaStatsBarGrid stats={f.stats} compact={true} />
                      <UmaAptitudeMatrix aptitudes={f.aptitudes} compact={true} />
                    </div>

                    {/* Highlight Skills */}
                    <div className="col-span-3 min-w-0">
                      {f.skills.length > 0 ? (
                        <UmaSkillPills
                          skills={f.skills}
                          maxVisible={is720p ? 2 : 3}
                          highlightOnly={false}
                        />
                      ) : (
                        <span className="text-[11px] text-white/35">—</span>
                      )}
                    </div>

                    {/* Points */}
                    <div className="col-span-1 text-right">
                      <span
                        className="inline-block font-mono text-lg font-black"
                        style={{ color: "#FACC15" }}
                      >
                        +{f.points}
                      </span>
                      {f.time && (
                        <div className="font-mono text-[10px] text-white/50">{f.time}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </BroadcastViewport>
  );
}
