"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import { hexToRgba, resolveThemeTokens } from "@/lib/themes";
import { resolveOverlayAnimation } from "@/lib/animations";
import { extractMatchParticipants, type NormalizedParticipant } from "@/lib/overlayLayout";
import { resolveUmaImageUrls } from "@/lib/umaImages";
import { UmaArtwork } from "@/components/overlay/UmaArtwork";
import {
  UmaAptitudeMatrix,
  UmaSkillPills,
  UmaStatsBarGrid,
} from "@/components/overlay/UmaDetailWidgets";
import { analyzeContenders, resolveUmaRankGrade } from "@/lib/umaAnalysis";
import {
  BroadcastHeader,
  BroadcastPill,
  BroadcastViewport,
} from "@/components/overlay/BroadcastPrimitives";
import {
  AlertTriangle,
  Radio,
  Ruler,
  Shield,
  Sparkles,
  Star,
  User,
  Weight,
} from "lucide-react";

interface ProfileOverlayProps {
  data: OverlayData;
}

function matchFocusedParticipant(
  participants: NormalizedParticipant[],
  focusedUmaKey?: string | null,
): NormalizedParticipant | null {
  const key = focusedUmaKey?.trim().toLowerCase();
  if (!key) return null;

  return (
    participants.find((p) => p.id.trim().toLowerCase() === key) ??
    participants.find(
      (p) =>
        p.uma?.trainedCharaId != null &&
        String(p.uma.trainedCharaId) === key,
    ) ??
    participants.find(
      (p) =>
        p.uma?.cardId != null &&
        `${p.playerName.trim().toLowerCase()}:${p.uma.cardId}` === key,
    ) ??
    participants.find(
      (p) =>
        `${p.playerName.trim().toLowerCase()}:${p.uma?.characterName.trim().toLowerCase() ?? ""}` ===
        key,
    ) ??
    participants.find(
      (p) => p.uma?.characterName.trim().toLowerCase() === key,
    ) ??
    null
  );
}

export function ProfileOverlay({ data }: ProfileOverlayProps) {
  const char = data.focusedCharacter;
  const player = data.focusedPlayer;
  const tournament = data.tournament;
  const team = player?.teamMembers[0]?.team;
  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);
  const is720p = data.canvasPreset === "720p";
  const anim = resolveOverlayAnimation(data, "spotlight");
  const { participants } = extractMatchParticipants(data);

  // 1. Explicit focusedUmaKey from Race Control takes top priority
  // 2. Otherwise if no legacy focusedCharacter, pick top contender by Rating/Score
  const explicitUma = matchFocusedParticipant(participants, data.focusedUmaKey);
  const autoFeatured =
    !explicitUma && !char && participants.length > 0
      ? analyzeContenders(
          participants.filter((p) => p.uma).map((p) => ({
            ...p,
            rankScore: p.uma?.rankScore ?? null,
            stats: p.uma?.stats ?? null,
          })),
          "rating",
        )[0]?.item ?? null
      : null;

  const selectedParticipant = explicitUma ?? autoFeatured;

  if (selectedParticipant && selectedParticipant.uma) {
    const fUma = selectedParticipant.uma;
    const accent = selectedParticipant.teamColor || "#FACC15";
    const rankBadge = resolveUmaRankGrade(fUma.rankScore, fUma.rank);

    return (
      <BroadcastViewport
        canvasPreset={data.canvasPreset}
        transparent={!data.opaqueBackground}
      >
        <BroadcastHeader
          eyebrow={`${tournament.name} · CONTENDER PROFILE`}
          title={fUma.characterName}
          subtitle={
            data.confirmedRoom?.roomName
              ? `${data.confirmedRoom.roomName} · Room #${data.confirmedRoom.roomId}`
              : data.currentMatch?.title || "Verified Contender Breakdown"
          }
          rightContent={
            <BroadcastPill variant="gold" is720p={is720p}>
              <Radio className="w-3.5 h-3.5" />
              UMA PROFILE
            </BroadcastPill>
          }
          is720p={is720p}
        />

        <main
          className={`flex-1 min-h-0 flex items-center justify-center ${
            is720p ? "p-4" : "p-8"
          }`}
          style={{
            background: `radial-gradient(circle at 30% 25%, ${hexToRgba(
              accent,
              0.2,
            )} 0%, rgba(9, 8, 13, 0.99) 70%)`,
          }}
        >
          <div
            data-animations={anim.transitionsEnabled ? "on" : "off"}
            className="w-full max-w-[1640px] rounded-3xl overflow-hidden border border-[#2A253D] grid grid-cols-12 shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
            style={{
              backgroundColor: "#12101A",
              minHeight: is720p ? "500px" : "740px",
            }}
          >
            {/* Left Column: Standee Artwork + Gate/Style/Team */}
            <div
              className="col-span-5 relative flex flex-col justify-between p-6 border-r border-white/[0.08] overflow-hidden"
              style={{
                background: `linear-gradient(180deg, ${hexToRgba(
                  accent,
                  0.22,
                )} 0%, rgba(18, 16, 26, 0.96) 65%, rgba(9, 8, 13, 0.99) 100%)`,
              }}
            >
              <div className="flex items-center justify-between gap-2 z-10 flex-wrap">
                {selectedParticipant.teamName && (
                  <span
                    className="px-3 py-1 rounded-full text-xs font-extrabold text-white inline-flex items-center gap-1.5"
                    style={{
                      backgroundColor: hexToRgba(accent, 0.25),
                      border: `1px solid ${hexToRgba(accent, 0.6)}`,
                    }}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                    {selectedParticipant.teamName}
                  </span>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  {selectedParticipant.gateNumber != null && (
                    <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 font-mono text-xs font-black text-white">
                      GATE #{selectedParticipant.gateNumber}
                    </span>
                  )}
                  {selectedParticipant.runningStyle && (
                    <span
                      className="px-3 py-1 rounded-lg text-xs font-black uppercase"
                      style={{
                        backgroundColor: selectedParticipant.runningStyle.bg,
                        color: selectedParticipant.runningStyle.text,
                        border: `1px solid ${selectedParticipant.runningStyle.border}`,
                      }}
                    >
                      {selectedParticipant.runningStyle.label}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex-1 min-h-0 flex items-end justify-center pt-4">
                <UmaArtwork
                  urls={fUma.standeeCandidates ?? [fUma.renderImg || fUma.avatarImg, fUma.avatarImg]}
                  alt={fUma.characterName}
                  className="max-h-full w-auto object-contain object-bottom drop-shadow-[0_24px_48px_rgba(0,0,0,0.75)]"
                  fallback={
                    <div className="my-auto w-28 h-28 rounded-full flex items-center justify-center bg-white/[0.06] border border-white/15">
                      <Sparkles className="w-12 h-12 text-amber-300/60" />
                    </div>
                  }
                />
              </div>

              <div
                className="absolute bottom-0 inset-x-0 h-1.5"
                style={{ backgroundColor: accent }}
              />
            </div>

            {/* Right Column: Rating, Trainer, Full Stats, Full Aptitude Matrix, All Skills */}
            <div className="col-span-7 p-7 flex flex-col justify-between gap-4 bg-[#09080D]/85">
              <div className="space-y-4">
                {/* Identity & Rating Header */}
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300/85">
                      <span>{fUma.outfitName || "Trained Contender"}</span>
                      {fUma.cardId != null && (
                        <span className="font-mono text-white/45">· #{fUma.cardId}</span>
                      )}
                    </div>
                    <h2
                      className={`${
                        is720p ? "text-3xl" : "text-5xl"
                      } font-black font-display tracking-tight text-white truncate mt-0.5`}
                    >
                      {fUma.characterName}
                    </h2>
                    <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#12101A] border border-[#2A253D] text-xs font-bold text-white/90">
                      <User className="w-3.5 h-3.5 text-amber-300" />
                      <span>Trainer: {selectedParticipant.playerName}</span>
                    </div>
                  </div>

                  {(fUma.rankScore != null || rankBadge) && (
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
                        {fUma.rankScore != null && (
                          <span className="font-mono text-2xl font-black text-amber-300">
                            ★ {fUma.rankScore.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Full Stats Grid */}
                <UmaStatsBarGrid stats={fUma.stats} compact={false} />

                {/* Full Aptitude Matrix */}
                <UmaAptitudeMatrix aptitudes={fUma.aptitudes} compact={false} />
              </div>

              {/* Complete Acquired Skills List */}
              <div className="pt-3 border-t border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/55">
                    Acquired Skills ({fUma.skills?.length ?? 0}) — Unique / Evolved / Gold Highlighted
                  </span>
                </div>
                {fUma.skills && fUma.skills.length > 0 ? (
                  <UmaSkillPills skills={fUma.skills} maxVisible={24} />
                ) : (
                  <div className="text-xs text-white/45 italic">
                    Skill data will populate automatically from Mejichan room telemetry.
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </BroadcastViewport>
    );
  }

  if (!char) {
    return (
      <BroadcastViewport
        canvasPreset={data.canvasPreset}
        transparent={!data.opaqueBackground}
      >
        <BroadcastHeader
          eyebrow={`${tournament.name} · CONTENDER PROFILE`}
          title="Uma Musume Profile"
          subtitle="Operator Spotlight"
          is720p={is720p}
        />
        <main className="flex-1 flex items-center justify-center p-8">
          <div className="p-8 rounded-2xl text-center max-w-md bg-[#12101A] border border-[#2A253D]">
            <Sparkles className="w-10 h-10 mx-auto mb-3 text-amber-300" />
            <h2 className="text-xl font-black font-display text-white">
              No Uma Profile Selected
            </h2>
            <p className="text-xs mt-2 text-white/55">
              Confirm a Mejichan room or pick a contender in Race Control → Uma Profile Selector.
            </p>
          </div>
        </main>
      </BroadcastViewport>
    );
  }

  /* Legacy Character Profile Fallback (styled cleanly in Broadcast Dark) */
  return (
    <BroadcastViewport
      canvasPreset={data.canvasPreset}
      transparent={!data.opaqueBackground}
    >
      <BroadcastHeader
        eyebrow={`${tournament.name} · CHARACTER SPOTLIGHT`}
        title={char.nameEn}
        subtitle={char.nameJp || undefined}
        rightContent={
          team && player ? (
            <BroadcastPill variant="gold" is720p={is720p}>
              <User className="w-3.5 h-3.5" />
              {player.name} ({team.name})
            </BroadcastPill>
          ) : undefined
        }
        is720p={is720p}
      />
      <main
        className="flex-1 min-h-0 flex items-center justify-center p-8"
        style={{ backgroundColor: "#09080D" }}
      >
        <div
          className="w-full max-w-[1440px] rounded-3xl overflow-hidden grid grid-cols-12 border border-[#2A253D]"
          style={{ backgroundColor: "#12101A" }}
        >
          <div className="col-span-5 flex items-center justify-center p-6 bg-[#191624] border-r border-white/[0.08]">
            <div className="relative w-[320px] h-[440px] flex items-center justify-center">
              <UmaArtwork
                urls={
                  resolveUmaImageUrls({
                    charaId: char.charaId,
                    dbRenderImg: char.detailImg,
                    dbThumbImg: char.thumbImg,
                  }).standeeCandidates
                }
                alt={char.nameEn}
                className="w-full h-full object-contain drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)]"
                fallback={<Sparkles className="w-12 h-12 text-amber-300/60" />}
              />
            </div>
          </div>

          <div className="col-span-7 p-8 flex flex-col justify-center space-y-4">
            {char.slogan && (
              <p
                className="text-sm font-semibold italic pl-3 text-amber-300/90"
                style={{ borderLeft: "3px solid #FACC15" }}
              >
                &quot;{char.slogan}&quot;
              </p>
            )}
            <div className="grid grid-cols-3 gap-3">
              {char.height !== null && char.height !== undefined && (
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center gap-2.5">
                  <Ruler className="w-4 h-4 text-amber-300 shrink-0" />
                  <div>
                    <span className="text-[10px] uppercase font-bold block text-white/50">
                      Height
                    </span>
                    <span className="text-sm font-black font-mono text-white">
                      {char.height} cm
                    </span>
                  </div>
                </div>
              )}
              {char.weight && (
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center gap-2.5">
                  <Weight className="w-4 h-4 text-amber-300 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-bold block text-white/50">
                      Weight
                    </span>
                    <span className="text-sm font-black truncate block text-white">
                      {char.weight}
                    </span>
                  </div>
                </div>
              )}
              {(char.colorMain || char.colorSub) && (
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center gap-2.5">
                  <div className="flex -space-x-1">
                    {char.colorMain && (
                      <div
                        className="w-4 h-4 rounded-full border border-white/20"
                        style={{ backgroundColor: char.colorMain }}
                      />
                    )}
                    {char.colorSub && (
                      <div
                        className="w-4 h-4 rounded-full border border-white/20"
                        style={{ backgroundColor: char.colorSub }}
                      />
                    )}
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold block text-white/50">
                      Signature
                    </span>
                    <span className="text-xs font-mono font-bold text-white">
                      {char.colorMain}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {char.profile && (
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                <span className="text-[10px] font-bold uppercase tracking-wider block mb-1 text-amber-300">
                  Official Biography
                </span>
                <p className="text-xs leading-relaxed text-white/80">{char.profile}</p>
              </div>
            )}

            {(char.strengths || char.weaknesses) && (
              <div className="grid grid-cols-2 gap-3">
                {char.strengths && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/25">
                    <div className="flex items-center gap-1.5 text-xs font-bold mb-1 text-emerald-300">
                      <Star className="w-3.5 h-3.5" />
                      <span>Strengths</span>
                    </div>
                    <p className="text-xs text-white/80">{char.strengths}</p>
                  </div>
                )}
                {char.weaknesses && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/25">
                    <div className="flex items-center gap-1.5 text-xs font-bold mb-1 text-rose-300">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Weaknesses</span>
                    </div>
                    <p className="text-xs text-white/80">{char.weaknesses}</p>
                  </div>
                )}
              </div>
            )}

            <div className="pt-2 flex items-center justify-between text-[11px] text-white/45 border-t border-white/[0.07]">
              <span className="flex items-center gap-1.5 font-bold text-amber-300">
                <Shield className="w-3.5 h-3.5" />
                AUTHENTIC CHARACTER DATA
              </span>
              <span>{theme.label}</span>
            </div>
          </div>
        </div>
      </main>
    </BroadcastViewport>
  );
}
