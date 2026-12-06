"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import type {
  RoomTrainedCharaAptitudes,
  RoomTrainedCharaSkill,
} from "@/lib/telemetry/schema";
import { hexToRgba, resolveThemeTokens } from "@/lib/themes";
import {
  BROADCAST_TOKENS,
  BroadcastHeader,
  BroadcastPill,
  BroadcastViewport,
} from "@/components/overlay/BroadcastPrimitives";
import { checkBigThreeRosterMismatch } from "@/lib/race-engine/presentation";
import {
  extractMatchParticipants,
  normalizeRunningStyle,
  type NormalizedUmaStats,
} from "@/lib/overlayLayout";
import { resolveUmaImageUrls } from "@/lib/umaImages";
import { UmaArtwork } from "@/components/overlay/UmaArtwork";
import {
  UmaAptitudeMatrix,
  UmaSkillPills,
  UmaStatsBarGrid,
} from "@/components/overlay/UmaDetailWidgets";
import {
  buildBigThreeOrder,
  computeTotalStats,
  resolveUmaRankGrade,
} from "@/lib/umaAnalysis";
import { AlertTriangle, Award, Crown, Sparkles, Trophy } from "lucide-react";

interface BigThreeOverlayProps {
  data: OverlayData;
  mode: "pre_race" | "post_race";
}

interface ResolvedBigThreeCard {
  slot: 1 | 2 | 3;
  positionLabel: string;
  rankNumber: 1 | 2 | 3;
  charaName: string;
  trainerName: string;
  teamName: string | null;
  teamColor: string;
  outfitName: string | null;
  artworkUrls: string[];
  runningStyle: string | null;
  rankScore: number | null;
  rank: number | null;
  totalStats: number | null;
  stats: NormalizedUmaStats | null;
  aptitudes: RoomTrainedCharaAptitudes | null;
  skills: RoomTrainedCharaSkill[];
  points: number | null;
  subtitle: string | null;
  analysisReason: string | null;
}

const RANK_ACCENTS: Record<1 | 2 | 3, { color: string; label: string }> = {
  1: { color: "#FACC15", label: "1ST PLACE" },
  2: { color: "#E2E8F0", label: "2ND PLACE" },
  3: { color: "#FB923C", label: "3RD PLACE" },
};

const PRE_RACE_BADGE: Record<1 | 2 | 3, { label: string; color: string }> = {
  1: { label: "TOP #1 CONTENDER", color: "#FACC15" },
  2: { label: "TOP #2 CONTENDER", color: "#E2E8F0" },
  3: { label: "TOP #3 CONTENDER", color: "#FB923C" },
};

/**
 * MODE 3 — SPOTLIGHT (Pre-Race Big Three & Post-Race Official Top 3)
 *
 * - `pre_race`: displays featured contenders ordered Top #3 -> Top #2 -> Top #1
 *   (or single-card Spotlight when `bigThreeRevealStep` is 3, 2, or 1), including
 *   full stats, aptitudes, and sorted skills highlighting Unique & Gold skills.
 * - `post_race`: displays ONLY confirmed official Top 3 from `officialResult`
 *   in podium order (#2 left, #1 center elevated, #3 right).
 */
export function BigThreeOverlay({ data, mode }: BigThreeOverlayProps) {
  const tournament = data.tournament;
  const match = data.currentMatch;
  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);
  const is720p = data.canvasPreset === "720p";

  const isPostRace = mode === "post_race";
  const matchHeading = match
    ? match.title || `${match.group.name} · Match ${match.matchNumber}`
    : data.confirmedRoom?.roomName || tournament.name;

  let cards: ResolvedBigThreeCard[] = [];
  let mismatchWarnings: string[] = [];

  const { participants: normalizedParticipants } = extractMatchParticipants(data);

  if (!isPostRace) {
    const pre = data.preRaceBigThree;
    if (pre && pre.entries.length > 0) {
      cards = pre.entries.slice(0, 3).map((e, idx) => {
        const slot = (e.slot >= 1 && e.slot <= 3 ? e.slot : idx + 1) as 1 | 2 | 3;
        const matched =
          normalizedParticipants.find(
            (p) =>
              (e.cardId && p.uma?.cardId === e.cardId && p.playerName.trim().toLowerCase() === e.trainerName.trim().toLowerCase()) ||
              (p.uma?.characterName.trim().toLowerCase() === e.charaName.trim().toLowerCase() &&
                (!e.trainerName ||
                  p.playerName.trim().toLowerCase() === e.trainerName.trim().toLowerCase())),
          ) ??
          normalizedParticipants.find(
            (p) => p.uma?.characterName.trim().toLowerCase() === e.charaName.trim().toLowerCase(),
          );

        const resolvedCardId = e.cardId ?? matched?.uma?.cardId ?? null;
        const resolvedCharaId =
          e.charaId ??
          matched?.uma?.charaId ??
          (resolvedCardId && resolvedCardId >= 100000 ? Math.floor(resolvedCardId / 100) : null);

        const resolvedArt = resolveUmaImageUrls({
          cardId: resolvedCardId,
          charaId: resolvedCharaId,
          dbRenderImg: e.portraitUrl ?? matched?.uma?.renderImg ?? null,
          dbThumbImg: matched?.uma?.avatarImg ?? null,
        });
        const styleMeta = normalizeRunningStyle(e.runningStyle) ?? matched?.runningStyle;
        const stats = e.stats ?? matched?.uma?.stats ?? null;
        const rankScore = e.rankScore ?? matched?.uma?.rankScore ?? null;
        const totalStats = e.totalStats ?? matched?.uma?.totalStats ?? computeTotalStats(stats);

        return {
          slot,
          positionLabel: PRE_RACE_BADGE[slot].label,
          rankNumber: slot,
          charaName: e.charaName,
          trainerName: e.trainerName,
          teamName: e.teamName ?? matched?.teamName ?? null,
          teamColor: e.teamColor || matched?.teamColor || PRE_RACE_BADGE[slot].color,
          outfitName: e.outfitName ?? matched?.uma?.outfitName ?? null,
          artworkUrls: resolvedArt.standeeCandidates,
          runningStyle: styleMeta?.label ?? e.runningStyle ?? null,
          rankScore,
          rank: e.rank ?? matched?.uma?.rank ?? null,
          totalStats,
          stats,
          aptitudes: e.aptitudes ?? matched?.uma?.aptitudes ?? null,
          skills: (e.skills && e.skills.length > 0 ? e.skills : matched?.uma?.skills) ?? [],
          points: null,
          subtitle:
            pre.selectionMethod === "manual"
              ? "Operator Pick"
              : `Analyzed (${pre.selectionMethod.toUpperCase()})`,
          analysisReason: e.analysisReason ?? null,
        };
      });

      const roomParticipants = data.confirmedRoom?.participants ?? [];
      if (roomParticipants.length > 0) {
        const activeViewers = roomParticipants.map((p) => p.viewerId);
        const activeCharas = roomParticipants.flatMap((p) =>
          p.trainedCharas.map((tc) => tc.name || "").filter(Boolean),
        );
        mismatchWarnings = checkBigThreeRosterMismatch(pre, activeViewers, activeCharas);
      }
    }
  } else {
    const official = data.officialResult;
    if (official && official.placements.length > 0) {
      const participantsById = new Map(
        (match?.participants ?? []).map((p) => [p.id, p]),
      );
      const topThree = official.placements
        .filter((p) => p.rank >= 1 && p.rank <= 3)
        .sort((a, b) => a.rank - b.rank)
        .slice(0, 3);

      cards = topThree.map((p) => {
        const mp = participantsById.get(p.participantId);
        const rankNum = Math.min(3, Math.max(1, p.rank)) as 1 | 2 | 3;
        const charaName =
          mp?.uma?.character.nameEn ||
          mp?.uma?.character.nameJp ||
          mp?.player.name ||
          `Participant ${p.participantId.slice(0, 6)}`;
        const matchedNorm =
          normalizedParticipants.find(
            (np) =>
              np.id === p.participantId ||
              (np.uma?.characterName.trim().toLowerCase() === charaName.trim().toLowerCase() &&
                np.playerName.trim().toLowerCase() === (mp?.player.name || "").trim().toLowerCase()),
          ) ??
          normalizedParticipants.find(
            (np) => np.uma?.characterName.trim().toLowerCase() === charaName.trim().toLowerCase(),
          );

        const resolvedArt = resolveUmaImageUrls({
          cardId: mp?.uma?.outfit?.outfitId ?? matchedNorm?.uma?.cardId ?? null,
          charaId: mp?.uma?.character?.charaId ?? matchedNorm?.uma?.charaId ?? null,
          dbRenderImg: mp?.uma?.outfit?.renderImg || mp?.uma?.character?.detailImg || null,
          dbThumbImg: mp?.uma?.outfit?.thumbImg || mp?.uma?.character?.thumbImg || null,
        });

        const stats = matchedNorm?.uma?.stats ?? null;

        return {
          slot: rankNum,
          positionLabel: RANK_ACCENTS[rankNum].label,
          rankNumber: rankNum,
          charaName,
          trainerName: mp?.player.name || matchedNorm?.playerName || "Unknown Trainer",
          teamName: mp?.team?.name ?? matchedNorm?.teamName ?? null,
          teamColor: mp?.team?.color || matchedNorm?.teamColor || RANK_ACCENTS[rankNum].color,
          outfitName:
            mp?.uma?.outfit?.outfitName ||
            mp?.uma?.outfit?.titleEn ||
            matchedNorm?.uma?.outfitName ||
            null,
          artworkUrls: resolvedArt.standeeCandidates,
          runningStyle:
            mp?.uma?.runningStyle ||
            mp?.uma?.outfit?.runningStyle ||
            matchedNorm?.runningStyle?.label ||
            null,
          rankScore: matchedNorm?.uma?.rankScore ?? null,
          rank: matchedNorm?.uma?.rank ?? null,
          totalStats: matchedNorm?.uma?.totalStats ?? computeTotalStats(stats),
          stats,
          aptitudes: matchedNorm?.uma?.aptitudes ?? null,
          skills: matchedNorm?.uma?.skills ?? [],
          points: p.points,
          subtitle: `Official Result v${official.version}`,
          analysisReason: null,
        };
      });
    }
  }

  // Visual ordering:
  // - pre_race: #3 -> #2 -> #1 (built from Top 3 to Top 1)
  // - post_race: podium #2 (left), #1 (center), #3 (right)
  const orderedCards = isPostRace
    ? cards.length === 3
      ? [cards[1], cards[0], cards[2]]
      : cards
    : buildBigThreeOrder(cards);

  const revealStep = !isPostRace ? data.bigThreeRevealStep ?? null : null;
  const focusedRevealCard =
    revealStep && revealStep >= 1 && revealStep <= 3
      ? cards.find((c) => c.rankNumber === revealStep) ?? null
      : null;

  return (
    <BroadcastViewport canvasPreset={data.canvasPreset}>
      <BroadcastHeader
        eyebrow={
          isPostRace
            ? `${tournament.name} · OFFICIAL PODIUM`
            : `${tournament.name} · PRE-RACE ANALYSIS`
        }
        title={
          isPostRace
            ? "Official Top 3"
            : focusedRevealCard
              ? `Big Three Spotlight · #${focusedRevealCard.rankNumber}`
              : "Pre-Race Big Three (#3 → #1)"
        }
        subtitle={matchHeading}
        rightContent={
          <BroadcastPill variant={isPostRace ? "gold" : "info"} is720p={is720p}>
            {isPostRace ? (
              <>
                <Trophy className="w-3.5 h-3.5" />
                CONFIRMED RESULT
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                {focusedRevealCard
                  ? `REVEAL #${focusedRevealCard.rankNumber}`
                  : "TOP 3 CONTENDERS"}
              </>
            )}
          </BroadcastPill>
        }
        is720p={is720p}
      />

      <main
        className={`relative flex-1 min-h-0 flex flex-col justify-center ${
          is720p ? "p-4 gap-3" : "p-8 gap-5"
        }`}
        style={{
          background: `radial-gradient(circle at 50% 18%, ${hexToRgba(
            isPostRace ? "#FACC15" : theme.primaryDeep,
            0.22,
          )} 0%, rgba(9, 8, 13, 0.99) 68%)`,
        }}
      >
        {mismatchWarnings.length > 0 && (
          <div
            className="mx-auto max-w-4xl px-5 py-2 rounded-xl flex items-center gap-2.5 text-xs font-bold"
            style={{
              backgroundColor: "rgba(245, 158, 11, 0.14)",
              border: "1px solid rgba(245, 158, 11, 0.4)",
              color: "#FDE68A",
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Roster Mismatch Detected: {mismatchWarnings.join(" · ")}</span>
          </div>
        )}

        {orderedCards.length === 0 ? (
          <div className="my-auto mx-auto max-w-lg text-center px-8 py-10 rounded-2xl border border-[#2A253D] bg-[#12101A]">
            <Award className="w-12 h-12 mx-auto mb-3 text-amber-300/80" />
            <h2 className="text-2xl font-black font-display text-white">
              {isPostRace
                ? "Official Top 3 Not Confirmed Yet"
                : "No Pre-Race Big Three Selected"}
            </h2>
            <p className="text-sm text-white/55 mt-2">
              {isPostRace
                ? "Confirm official placements in Race Control before publishing Post-Race Top 3."
                : "Use Auto Top 3 (Rating / Stats) or select 3 Uma in Race Control."}
            </p>
          </div>
        ) : focusedRevealCard ? (
          /* Single-Contender Deep Reveal View (#3, #2, or #1) */
          (() => {
            const c = focusedRevealCard;
            const rankBadge = resolveUmaRankGrade(c.rankScore, c.rank);
            const isRank1 = c.rankNumber === 1;
            const accent = PRE_RACE_BADGE[c.rankNumber].color;
            return (
              <div
                className="my-auto max-w-[1620px] w-full mx-auto rounded-3xl overflow-hidden grid grid-cols-12 border"
                style={{
                  background: `linear-gradient(135deg, ${hexToRgba(
                    accent,
                    isRank1 ? 0.28 : 0.18,
                  )} 0%, rgba(18, 16, 26, 0.98) 45%, rgba(9, 8, 13, 0.99) 100%)`,
                  borderColor: isRank1 ? "rgba(250, 204, 21, 0.65)" : "#2A253D",
                  minHeight: is720p ? "510px" : "760px",
                  boxShadow: isRank1
                    ? "0 24px 64px rgba(250, 204, 21, 0.18)"
                    : "0 24px 60px rgba(0, 0, 0, 0.55)",
                }}
              >
                {/* Left Artwork Column */}
                <div className="col-span-5 relative flex flex-col justify-between p-6 border-r border-white/[0.08] overflow-hidden">
                  <div className="flex items-center justify-between gap-2 z-10">
                    <span
                      className="px-4 py-1.5 rounded-full text-xs font-black font-display uppercase tracking-widest inline-flex items-center gap-1.5"
                      style={{
                        backgroundColor: isRank1 ? BROADCAST_TOKENS.gold : accent,
                        color: "#111827",
                      }}
                    >
                      {isRank1 && <Crown className="w-3.5 h-3.5" />}
                      {c.positionLabel}
                    </span>
                    {c.runningStyle && (
                      <span className="px-3 py-1 rounded-lg text-xs font-black uppercase bg-white/10 text-white border border-white/15">
                        {c.runningStyle}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-h-0 flex items-end justify-center pt-4">
                    <UmaArtwork
                      urls={c.artworkUrls}
                      alt={c.charaName}
                      className="max-h-full w-auto object-contain object-bottom drop-shadow-[0_24px_48px_rgba(0,0,0,0.75)]"
                      fallback={
                        <div className="my-auto w-32 h-32 rounded-full flex items-center justify-center bg-white/[0.06] border border-white/15">
                          <Sparkles className="w-12 h-12 text-amber-300/60" />
                        </div>
                      }
                    />
                  </div>
                </div>

                {/* Right Analytical Breakdown Column */}
                <div className="col-span-7 p-8 flex flex-col justify-between gap-5 bg-[#09080D]/80">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300/85">
                          <span>{c.outfitName || c.subtitle}</span>
                          {c.analysisReason && (
                            <>
                              <span>·</span>
                              <span className="text-emerald-300">{c.analysisReason}</span>
                            </>
                          )}
                        </div>
                        <h2
                          className={`${
                            is720p ? "text-3xl" : "text-5xl"
                          } font-black font-display text-white tracking-tight mt-1 truncate`}
                        >
                          {c.charaName}
                        </h2>
                        <div className="mt-2 flex items-center gap-3 flex-wrap">
                          <span className="text-base font-bold text-white/80">
                            Trainer: <span className="text-white">{c.trainerName}</span>
                          </span>
                          {c.teamName && (
                            <span
                              className="px-3 py-0.5 rounded-full text-xs font-extrabold text-white inline-flex items-center gap-1.5"
                              style={{
                                backgroundColor: hexToRgba(c.teamColor, 0.25),
                                border: `1px solid ${hexToRgba(c.teamColor, 0.6)}`,
                              }}
                            >
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: c.teamColor }}
                              />
                              {c.teamName}
                            </span>
                          )}
                        </div>
                      </div>

                      {(c.rankScore != null || rankBadge) && (
                        <div className="shrink-0 px-4 py-2.5 rounded-2xl bg-[#12101A] border border-[#2A253D] text-right">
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
                            {c.rankScore != null && (
                              <span className="font-mono text-2xl font-black text-amber-300">
                                ★ {c.rankScore.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-2">
                      <UmaStatsBarGrid stats={c.stats} compact={false} />
                    </div>

                    <div className="pt-1">
                      <UmaAptitudeMatrix aptitudes={c.aptitudes} compact={false} />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/[0.08] space-y-2">
                    <div className="text-[10px] font-black uppercase tracking-widest text-white/55">
                      Acquired Skills (Unique & Gold Highlighted)
                    </div>
                    {c.skills.length > 0 ? (
                      <UmaSkillPills skills={c.skills} maxVisible={16} />
                    ) : (
                      <div className="text-xs text-white/40 italic">
                        Skill data will appear when synced from Mejichan room telemetry.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()
        ) : (
          /* 3-Column Comparison Grid: Top #3 -> #2 -> #1 (pre_race) or #2 -> #1 -> #3 (post_race) */
          <div className="my-auto grid grid-cols-3 gap-5 max-w-[1740px] w-full mx-auto items-stretch">
            {orderedCards.map((card) => {
              const isHighlightedWinner = card.rankNumber === 1;
              const accent = isPostRace
                ? RANK_ACCENTS[card.rankNumber].color
                : PRE_RACE_BADGE[card.rankNumber].color;
              const rankBadge = resolveUmaRankGrade(card.rankScore, card.rank);
              const showCompactSkills = card.skills.length > 0;

              return (
                <div
                  key={`${card.rankNumber}-${card.charaName}-${card.trainerName}`}
                  className={`relative rounded-3xl overflow-hidden flex flex-col justify-between transition-all ${
                    isHighlightedWinner
                      ? is720p
                        ? "min-h-[530px] ring-1 ring-amber-400/50"
                        : "min-h-[780px] ring-1 ring-amber-400/50"
                      : is720p
                        ? "min-h-[510px]"
                        : "min-h-[745px]"
                  }`}
                  style={{
                    background: `linear-gradient(180deg, ${hexToRgba(
                      accent,
                      isHighlightedWinner ? 0.34 : 0.2,
                    )} 0%, rgba(18, 16, 26, 0.97) 44%, rgba(9, 8, 13, 0.99) 100%)`,
                    border: `1.5px solid ${
                      isHighlightedWinner ? "rgba(250, 204, 21, 0.6)" : "#2A253D"
                    }`,
                    boxShadow: isHighlightedWinner
                      ? "0 24px 60px rgba(250, 204, 21, 0.16)"
                      : "0 20px 50px rgba(0, 0, 0, 0.5)",
                  }}
                >
                  {/* Top Badge Bar */}
                  <div className="px-4 pt-4 pb-2 flex items-center justify-between gap-2 z-10">
                    <span
                      className="px-3 py-1 rounded-full text-[11px] font-black font-display uppercase tracking-widest inline-flex items-center gap-1.5"
                      style={{
                        backgroundColor: isHighlightedWinner
                          ? BROADCAST_TOKENS.gold
                          : "rgba(255,255,255,0.12)",
                        color: isHighlightedWinner ? "#111827" : "#FFFFFF",
                      }}
                    >
                      {isHighlightedWinner && <Crown className="w-3.5 h-3.5" />}
                      {card.positionLabel}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {card.points !== null ? (
                        <span
                          className="font-mono text-xl font-black"
                          style={{ color: BROADCAST_TOKENS.gold }}
                        >
                          +{card.points} <span className="text-[11px] text-white/60">PTS</span>
                        </span>
                      ) : (
                        card.runningStyle && (
                          <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase bg-white/10 text-white/90 border border-white/10">
                            {card.runningStyle}
                          </span>
                        )
                      )}
                    </div>
                  </div>

                  {/* Artwork Cutout */}
                  <div
                    className={`relative flex items-end justify-center px-4 overflow-hidden ${
                      is720p ? "h-[165px]" : "h-[270px]"
                    }`}
                  >
                    <UmaArtwork
                      urls={card.artworkUrls}
                      alt={card.charaName}
                      className="max-h-full w-auto object-contain object-bottom drop-shadow-[0_18px_36px_rgba(0,0,0,0.7)]"
                      fallback={
                        <div className="my-auto w-24 h-24 rounded-full flex items-center justify-center bg-white/[0.06] border border-white/15">
                          <Sparkles className="w-10 h-10 text-white/40" />
                        </div>
                      }
                    />
                  </div>

                  {/* Identity + Full Telemetry Analysis Plate */}
                  <div
                    className="p-4 flex-1 flex flex-col justify-between gap-2.5 z-10"
                    style={{
                      backgroundColor: "rgba(9, 8, 13, 0.94)",
                      borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-amber-300/85">
                        <span className="truncate">
                          {card.outfitName || card.analysisReason || card.subtitle}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {rankBadge && (
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-black"
                              style={{
                                backgroundColor: rankBadge.bg,
                                color: rankBadge.color,
                                border: `1px solid ${rankBadge.border}`,
                              }}
                            >
                              {rankBadge.label}
                            </span>
                          )}
                          {card.rankScore != null && (
                            <span className="font-mono text-[11px] font-black text-amber-300">
                              ★ {card.rankScore.toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>

                      <h3
                        className={`${
                          is720p ? "text-lg" : "text-2xl"
                        } font-black font-display text-white truncate mt-0.5`}
                      >
                        {card.charaName}
                      </h3>

                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white/75 truncate">
                          {card.trainerName}
                        </span>
                        {card.teamName && (
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white shrink-0 flex items-center gap-1"
                            style={{
                              backgroundColor: hexToRgba(card.teamColor, 0.25),
                              border: `1px solid ${hexToRgba(card.teamColor, 0.55)}`,
                            }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: card.teamColor }}
                            />
                            {card.teamName}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Compact Stats */}
                    <UmaStatsBarGrid stats={card.stats} compact={true} />

                    {/* Compact Aptitudes (S/A highlighted + key track/dist) */}
                    <UmaAptitudeMatrix aptitudes={card.aptitudes} compact={true} />

                    {/* Simple Skills prioritizing Unique, Evolved, Gold */}
                    {showCompactSkills && (
                      <div className="pt-1 border-t border-white/[0.06]">
                        <UmaSkillPills
                          skills={card.skills}
                          maxVisible={is720p ? 4 : 6}
                          highlightOnly={false}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </BroadcastViewport>
  );
}
