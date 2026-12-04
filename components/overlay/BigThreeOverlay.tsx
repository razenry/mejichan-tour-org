"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import { hexToRgba, resolveThemeTokens } from "@/lib/themes";
import {
  BROADCAST_TOKENS,
  BroadcastHeader,
  BroadcastPill,
  BroadcastViewport,
} from "@/components/overlay/BroadcastPrimitives";
import { checkBigThreeRosterMismatch } from "@/lib/race-engine/presentation";
import { extractMatchParticipants, normalizeRunningStyle } from "@/lib/overlayLayout";
import { resolveUmaImageUrls } from "@/lib/umaImages";
import { UmaArtwork } from "@/components/overlay/UmaArtwork";
import { AlertTriangle, Award, Crown, Sparkles, Trophy } from "lucide-react";

interface BigThreeOverlayProps {
  data: OverlayData;
  mode: "pre_race" | "post_race";
}

interface ResolvedBigThreeCard {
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
  points: number | null;
  subtitle: string | null;
}

const RANK_ACCENTS: Record<1 | 2 | 3, { color: string; label: string; glow: string }> = {
  1: { color: "#FACC15", label: "1ST PLACE", glow: "rgba(250, 204, 21, 0.32)" },
  2: { color: "#E2E8F0", label: "2ND PLACE", glow: "rgba(226, 232, 240, 0.22)" },
  3: { color: "#FB923C", label: "3RD PLACE", glow: "rgba(251, 146, 60, 0.24)" },
};

/**
 * MODE 3 — SPOTLIGHT (Pre-Race Big Three & Post-Race Official Top 3)
 *
 * Shared broadcast design system, strictly separated data sources:
 *  - `pre_race`: displays operator-selected featured contenders from `preRaceBigThree`
 *    (explicitly labelled "FEATURED", never confused with official placement).
 *  - `post_race`: displays ONLY the confirmed official Top 3 from `officialResult`
 *    (never falls back to pre-race selections or temporary live positions).
 */
export function BigThreeOverlay({ data, mode }: BigThreeOverlayProps) {
  const tournament = data.tournament;
  const match = data.currentMatch;
  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);
  const is720p = data.canvasPreset === "720p";

  const isPostRace = mode === "post_race";
  const matchHeading = match
    ? match.title || `${match.group.name} · Match ${match.matchNumber}`
    : tournament.name;

  let cards: ResolvedBigThreeCard[] = [];
  let mismatchWarnings: string[] = [];

  const { participants: normalizedParticipants } = extractMatchParticipants(data);

  if (!isPostRace) {
    const pre = data.preRaceBigThree;
    if (pre && pre.entries.length > 0) {
      cards = pre.entries.slice(0, 3).map((e, idx) => {
        const slot = ((idx + 1) as 1 | 2 | 3);
        const matched = normalizedParticipants.find(
          (p) =>
            p.uma?.characterName.trim().toLowerCase() === e.charaName.trim().toLowerCase() &&
            (!e.trainerName ||
              p.playerName.trim().toLowerCase() === e.trainerName.trim().toLowerCase())
        ) ?? normalizedParticipants.find(
          (p) => p.uma?.characterName.trim().toLowerCase() === e.charaName.trim().toLowerCase()
        );
        const resolvedArt = resolveUmaImageUrls({
          cardId: e.cardId ?? matched?.uma?.cardId ?? null,
          dbRenderImg: e.portraitUrl ?? matched?.uma?.renderImg ?? null,
          dbThumbImg: matched?.uma?.avatarImg ?? null,
        });
        const styleMeta = normalizeRunningStyle(e.runningStyle) ?? matched?.runningStyle;

        return {
          positionLabel: `FEATURED #${e.slot}`,
          rankNumber: slot,
          charaName: e.charaName,
          trainerName: e.trainerName,
          teamName: e.teamName ?? matched?.teamName ?? null,
          teamColor: e.teamColor || matched?.teamColor || theme.primaryDeep,
          outfitName: e.outfitName ?? matched?.uma?.outfitName ?? null,
          artworkUrls: resolvedArt.standeeCandidates,
          runningStyle: styleMeta?.label ?? e.runningStyle ?? null,
          rankScore: matched?.uma?.rankScore ?? null,
          points: null,
          subtitle: pre.selectionMethod === "manual" ? "Featured Pick" : `Selected (${pre.selectionMethod})`,
        };
      });

      // Cross-check selected Pre-Race Big Three against detected room roster if available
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
    // Post-Race Top 3 uses ONLY official confirmed placements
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
        const rankNum = (Math.min(3, Math.max(1, p.rank)) as 1 | 2 | 3);
        const charaName =
          mp?.uma?.character.nameEn ||
          mp?.uma?.character.nameJp ||
          mp?.player.name ||
          `Participant ${p.participantId.slice(0, 6)}`;
        const matchedNorm = normalizedParticipants.find(
          (np) =>
            np.uma?.characterName.trim().toLowerCase() === charaName.trim().toLowerCase() ||
            np.playerName.trim().toLowerCase() === (mp?.player.name || "").trim().toLowerCase()
        );
        const resolvedArt = resolveUmaImageUrls({
          cardId: mp?.uma?.outfit?.outfitId ?? matchedNorm?.uma?.cardId ?? null,
          charaId: mp?.uma?.character?.charaId ?? null,
          dbRenderImg: mp?.uma?.outfit?.renderImg || mp?.uma?.character?.detailImg || null,
          dbThumbImg: mp?.uma?.outfit?.thumbImg || mp?.uma?.character?.thumbImg || null,
        });
        return {
          positionLabel: RANK_ACCENTS[rankNum].label,
          rankNumber: rankNum,
          charaName,
          trainerName: mp?.player.name || "Unknown Trainer",
          teamName: mp?.team?.name ?? matchedNorm?.teamName ?? null,
          teamColor: mp?.team?.color || matchedNorm?.teamColor || RANK_ACCENTS[rankNum].color,
          outfitName: mp?.uma?.outfit?.outfitName || mp?.uma?.outfit?.titleEn || null,
          artworkUrls: resolvedArt.standeeCandidates,
          runningStyle:
            mp?.uma?.runningStyle ||
            mp?.uma?.outfit?.runningStyle ||
            matchedNorm?.runningStyle?.label ||
            null,
          rankScore: matchedNorm?.uma?.rankScore ?? null,
          points: p.points,
          subtitle: `Official Result v${official.version}`,
        };
      });
    }
  }

  // Podium visual order for post-race: #2 (left), #1 (center elevated), #3 (right)
  const orderedCards =
    isPostRace && cards.length === 3
      ? [cards[1], cards[0], cards[2]]
      : cards;

  return (
    <BroadcastViewport canvasPreset={data.canvasPreset}>
      <BroadcastHeader
        eyebrow={
          isPostRace
            ? `${tournament.name} · OFFICIAL PODIUM`
            : `${tournament.name} · PRE-RACE SPOTLIGHT`
        }
        title={isPostRace ? "Official Top 3" : "Pre-Race Big Three"}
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
                FEATURED CONTENDERS
              </>
            )}
          </BroadcastPill>
        }
        is720p={is720p}
      />

      <main
        className={`relative flex-1 min-h-0 flex flex-col justify-center ${
          is720p ? "p-6 gap-4" : "p-10 gap-6"
        }`}
        style={{
          background: `radial-gradient(circle at 50% 18%, ${hexToRgba(
            isPostRace ? "#FACC15" : theme.primaryDeep,
            0.2,
          )} 0%, rgba(9, 8, 13, 0.99) 68%)`,
        }}
      >
        {mismatchWarnings.length > 0 && (
          <div
            className="mx-auto max-w-4xl px-5 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-bold"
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
          <div className="my-auto mx-auto max-w-lg text-center px-8 py-10 rounded-2xl border border-white/10 bg-[#12101A]">
            <Award className="w-12 h-12 mx-auto mb-3 text-amber-300/80" />
            <h2 className="text-2xl font-black font-display text-white">
              {isPostRace
                ? "Official Top 3 Not Confirmed Yet"
                : "No Pre-Race Big Three Selected"}
            </h2>
            <p className="text-sm text-white/55 mt-2">
              {isPostRace
                ? "Confirm the official match placements in Race Control before publishing the Post-Race Top 3."
                : "Select up to 3 featured Uma from the detected roster in Race Control to display here."}
            </p>
          </div>
        ) : (
          <div className="my-auto grid grid-cols-3 gap-6 max-w-[1680px] w-full mx-auto items-end">
            {orderedCards.map((card) => {
              const isCenterWinner = isPostRace && card.rankNumber === 1;
              const accent = isPostRace ? RANK_ACCENTS[card.rankNumber].color : card.teamColor;
              return (
                <div
                  key={`${card.rankNumber}-${card.charaName}`}
                  className={`relative rounded-3xl overflow-hidden flex flex-col justify-between transition-all ${
                    isCenterWinner ? (is720p ? "min-h-[470px] -mt-4" : "min-h-[720px] -mt-6") : is720p ? "min-h-[430px]" : "min-h-[640px]"
                  }`}
                  style={{
                    background: `linear-gradient(180deg, ${hexToRgba(
                      accent,
                      isCenterWinner ? 0.38 : 0.24,
                    )} 0%, rgba(18, 16, 26, 0.96) 58%, rgba(12, 11, 18, 0.99) 100%)`,
                    border: `1.5px solid ${
                      isCenterWinner ? "rgba(250, 204, 21, 0.55)" : "rgba(255, 255, 255, 0.12)"
                    }`,
                    boxShadow: isCenterWinner
                      ? "0 24px 60px rgba(250, 204, 21, 0.18)"
                      : "0 20px 50px rgba(0, 0, 0, 0.5)",
                  }}
                >
                  {/* Top Badge Bar */}
                  <div className="p-5 flex items-center justify-between gap-2 z-10">
                    <span
                      className="px-3.5 py-1 rounded-full text-xs font-black font-display uppercase tracking-widest inline-flex items-center gap-1.5"
                      style={{
                        backgroundColor: isCenterWinner
                          ? BROADCAST_TOKENS.gold
                          : "rgba(255,255,255,0.1)",
                        color: isCenterWinner ? "#111827" : "#FFFFFF",
                      }}
                    >
                      {isCenterWinner && <Crown className="w-3.5 h-3.5" />}
                      {card.positionLabel}
                    </span>

                    {card.points !== null ? (
                      <span
                        className="font-mono text-2xl font-black"
                        style={{ color: BROADCAST_TOKENS.gold }}
                      >
                        +{card.points} <span className="text-xs text-white/60">PTS</span>
                      </span>
                    ) : (
                      card.runningStyle && (
                        <span className="px-2.5 py-1 rounded-md text-[11px] font-black uppercase bg-white/10 text-white/85">
                          {card.runningStyle}
                        </span>
                      )
                    )}
                  </div>

                  {/* Portrait Cutout */}
                  <div className="relative flex-1 flex items-end justify-center px-6 overflow-hidden">
                    <UmaArtwork
                      urls={card.artworkUrls}
                      alt={card.charaName}
                      className="max-h-full w-auto object-contain object-bottom drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)]"
                      fallback={
                        <div className="my-auto w-28 h-28 rounded-full flex items-center justify-center bg-white/[0.06] border border-white/15">
                          <Sparkles className="w-12 h-12 text-white/40" />
                        </div>
                      }
                    />
                  </div>

                  {/* Bottom Identity Plate */}
                  <div
                    className="p-6 z-10"
                    style={{
                      backgroundColor: "rgba(9, 8, 13, 0.92)",
                      borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                    }}
                  >
                    {(card.outfitName || card.rankScore != null) && (
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-widest text-amber-300/85">
                        <span className="truncate">{card.outfitName || card.subtitle}</span>
                        {card.rankScore != null && (
                          <span className="font-mono shrink-0">
                            ★ {card.rankScore.toLocaleString()}
                          </span>
                        )}
                      </div>
                    )}
                    <h3
                      className={`${
                        is720p ? "text-xl" : "text-3xl"
                      } font-black font-display text-white truncate`}
                    >
                      {card.charaName}
                    </h3>
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <span className="text-sm font-bold text-white/75 truncate">
                        {card.trainerName}
                      </span>
                      {card.teamName && (
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold text-white shrink-0 flex items-center gap-1.5"
                          style={{
                            backgroundColor: hexToRgba(card.teamColor, 0.25),
                            border: `1px solid ${hexToRgba(card.teamColor, 0.55)}`,
                          }}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: card.teamColor }}
                          />
                          {card.teamName}
                        </span>
                      )}
                    </div>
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
