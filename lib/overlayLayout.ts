import type { OverlayData } from "@/lib/useOverlayRealtime";
import type {
  RoomTrainedCharaAptitudes,
  RoomTrainedCharaSkill,
} from "@/lib/telemetry/schema";
import type { RunnerStatusEffect } from "@/lib/race-engine/status";
import { getTrainerFallbackColor, resolveUmaImageUrls } from "@/lib/umaImages";
import { computeTotalStats, sortUmaSkills } from "@/lib/umaAnalysis";

export type ParticipantDisplayMode = "individual" | "team";
export type LayoutPreset = "compact" | "balanced" | "comfortable";
export type SizeToken = "sm" | "md" | "lg";
export type SpacingToken = "tight" | "normal" | "relaxed";
export type OverlayAlignment =
  | "top-left"
  | "top-center"
  | "top-right"
  | "center"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export interface RunningStyleMeta {
  code: string;
  label: string;
  shortLabel: string;
  bg: string;
  text: string;
  border: string;
}

export const RUNNING_STYLE_OPTIONS = [
  { value: "", label: "Auto (from Outfit)" },
  { value: "Front", label: "Front Runner (Nige)" },
  { value: "Pace", label: "Pace Chaser (Senko)" },
  { value: "Late", label: "Late Surger (Sashi)" },
  { value: "End", label: "End Closer (Oikomi)" },
] as const;

export function normalizeRunningStyle(raw?: string | number | null): RunningStyleMeta | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().toLowerCase();
  if (!s) return null;

  if (s === "1" || s.includes("front") || s.includes("nige") || s.includes("runner")) {
    return {
      code: "Front",
      label: "Front",
      shortLabel: "FRT",
      bg: "#FEF3C7",
      text: "#92400E",
      border: "#F59E0B",
    };
  }
  if (s === "2" || s.includes("pace") || s.includes("senko") || s.includes("leader")) {
    return {
      code: "Pace",
      label: "Pace",
      shortLabel: "PAC",
      bg: "#DCFCE7",
      text: "#166534",
      border: "#22C55E",
    };
  }
  if (s === "3" || s.includes("late") || s.includes("sashi") || s.includes("betweener")) {
    return {
      code: "Late",
      label: "Late",
      shortLabel: "LAT",
      bg: "#DBEAFE",
      text: "#1E40AF",
      border: "#3B82F6",
    };
  }
  if (s === "4" || s.includes("end") || s.includes("oikomi") || s.includes("chaser")) {
    return {
      code: "End",
      label: "End",
      shortLabel: "END",
      bg: "#FCE7F3",
      text: "#9D174D",
      border: "#EC4899",
    };
  }

  const label = String(raw).trim();
  return {
    code: label,
    label,
    shortLabel: label.slice(0, 3).toUpperCase(),
    bg: "#E2E8F0",
    text: "#334155",
    border: "#94A3B8",
  };
}

export function getGateBadgeStyle(gate: number): { bg: string; text: string; border: string } {
  switch (gate) {
    case 1:
      return { bg: "#FFFFFF", text: "#111827", border: "#CBD5E1" };
    case 2:
      return { bg: "#1F2937", text: "#FFFFFF", border: "#4B5563" };
    case 3:
      return { bg: "#DC2626", text: "#FFFFFF", border: "#F87171" };
    case 4:
      return { bg: "#2563EB", text: "#FFFFFF", border: "#60A5FA" };
    case 5:
      return { bg: "#FACC15", text: "#111827", border: "#EAB308" };
    case 6:
      return { bg: "#16A34A", text: "#FFFFFF", border: "#4ADE80" };
    case 7:
      return { bg: "#F97316", text: "#FFFFFF", border: "#FB923C" };
    case 8:
      return { bg: "#EC4899", text: "#FFFFFF", border: "#F472B6" };
    default:
      return { bg: "#246B4B", text: "#FFFFFF", border: "#7BCB9A" };
  }
}

export interface NormalizedUmaStats {
  speed?: number | null;
  stamina?: number | null;
  power?: number | null;
  guts?: number | null;
  wiz?: number | null;
}

export interface NormalizedParticipant {
  id: string;
  playerId: string;
  playerName: string;
  teamId: string | null;
  teamName: string;
  teamShortName: string | null;
  teamColor: string;
  teamLogoUrl: string | null;
  teamOrder: number;
  order: number;
  gateNumber: number | null;
  identityNumber?: number;
  identityCode?: string;
  liveRank?: number | null;
  liveBasis?: "finishOrder" | "curOrder" | "distance" | null;
  liveRankDelta?: number;
  liveRankChangedAtMs?: number | null;
  liveFinished?: boolean;
  liveDistance?: number | null;
  liveSpeed?: number | null;
  liveAccel?: number | null;
  isAccelerating?: boolean;
  liveStatuses?: RunnerStatusEffect[];
  runningStyle: RunningStyleMeta | null;
  source?: "mejichan" | "manual";
  uma: {
    characterName: string;
    characterNameJp: string;
    outfitName: string | null;
    avatarImg: string;
    renderImg?: string;
    portraitCandidates?: string[];
    standeeCandidates?: string[];
    accentColor: string | null;
    cardId?: number | null;
    charaId?: number | null;
    trainedCharaId?: number | null;
    rank?: number | null;
    rankScore?: number | null;
    totalStats?: number | null;
    stats?: NormalizedUmaStats | null;
    aptitudes?: RoomTrainedCharaAptitudes | null;
    skills?: RoomTrainedCharaSkill[];
  } | null;
}

export interface TeamGroupData {
  teamId: string;
  teamName: string;
  teamShortName: string | null;
  teamColor: string;
  teamLogoUrl: string | null;
  teamOrder: number;
  participants: NormalizedParticipant[];
}

export function resolveEffectiveDisplayMode(data: OverlayData): ParticipantDisplayMode | null {
  const allowIndividual = data.enableIndividualMode ?? true;
  const allowTeam = data.enableTeamMode ?? true;

  if (!allowIndividual && !allowTeam) {
    return null;
  }
  if (allowIndividual && !allowTeam) {
    return "individual";
  }
  if (!allowIndividual && allowTeam) {
    return "team";
  }
  return data.participantDisplayMode === "individual" ? "individual" : "team";
}

function sortByGateOrOrder(a: NormalizedParticipant, b: NormalizedParticipant): number {
  const ga = a.gateNumber ?? Number.MAX_SAFE_INTEGER;
  const gb = b.gateNumber ?? Number.MAX_SAFE_INTEGER;
  if (ga !== gb) return ga - gb;
  if (a.order !== b.order) return a.order - b.order;
  return a.playerName.localeCompare(b.playerName);
}

function normalizeNameKey(value?: string | null): string {
  return (value ?? "").trim().toLowerCase();
}

/**
 * Extracts a normalized list of participants (up to 18) and grouped teams from OverlayData.
 *
 * Source priority:
 *  1. Verified & operator-confirmed Mejichan Room (`data.confirmedRoom`) matching the active match
 *     — automatically resolves Uma Musume portraits & standees from `cardId`, maps running styles,
 *     exposes verified `rankScore` & stats, and enriches with tournament team colors/logos if matched.
 *  2. Manual match participants (`currentMatch.participants` / `matchTeams` / `memberUmas`).
 *  3. Active live telemetry runners (`data.liveRace.runners`) when no room or manual roster exists.
 */
export function extractMatchParticipants(data: OverlayData): {
  participants: NormalizedParticipant[];
  teams: TeamGroupData[];
} {
  const match = data.currentMatch;
  const tournament = data.tournament;

  const teamOrderMap = new Map<string, number>();
  (match?.matchTeams ?? []).forEach((mt, idx) => {
    teamOrderMap.set(mt.team.id, mt.order ?? idx + 1);
  });
  (tournament?.teams ?? []).forEach((t, idx) => {
    if (!teamOrderMap.has(t.id)) {
      teamOrderMap.set(t.id, t.order ?? idx + 1);
    }
  });

  // Build lookup tables for tournament teams/players and live race gates
  const tournamentTeams =
    match?.matchTeams && match.matchTeams.length > 0
      ? match.matchTeams.map((mt) => mt.team)
      : (tournament?.teams ?? []);

  const teamByPlayerName = new Map<
    string,
    {
      teamId: string;
      teamName: string;
      teamShortName: string | null;
      teamColor: string;
      teamLogoUrl: string | null;
      teamOrder: number;
    }
  >();
  for (const team of tournamentTeams) {
    const teamMeta = {
      teamId: team.id,
      teamName: team.name,
      teamShortName: team.shortName ?? null,
      teamColor: team.color || "#E11D48",
      teamLogoUrl: team.logoUrl ?? null,
      teamOrder: teamOrderMap.get(team.id) ?? 999,
    };
    teamByPlayerName.set(normalizeNameKey(team.name), teamMeta);
    for (const m of team.members ?? []) {
      if (m.player?.name) {
        teamByPlayerName.set(normalizeNameKey(m.player.name), teamMeta);
      }
    }
  }
  for (const mp of match?.participants ?? []) {
    if (mp.player?.name && mp.team) {
      teamByPlayerName.set(normalizeNameKey(mp.player.name), {
        teamId: mp.team.id,
        teamName: mp.team.name,
        teamShortName: mp.team.shortName ?? null,
        teamColor: mp.team.color || "#E11D48",
        teamLogoUrl: mp.team.logoUrl ?? null,
        teamOrder: teamOrderMap.get(mp.team.id) ?? 999,
      });
    }
  }

  // Lookup manual Uma metadata (JP name, outfit title, DB image) if already cataloged in the match
  const manualUmaByCharaName = new Map<
    string,
    {
      nameJp: string;
      outfitName: string | null;
      dbRenderImg: string | null;
      dbThumbImg: string | null;
      accentColor: string | null;
    }
  >();
  for (const mp of match?.participants ?? []) {
    const char = mp.uma?.character;
    if (!char) continue;
    manualUmaByCharaName.set(normalizeNameKey(char.nameEn), {
      nameJp: char.nameJp || "",
      outfitName: mp.uma?.outfit?.outfitName || mp.uma?.outfit?.titleEn || null,
      dbRenderImg: mp.uma?.outfit?.renderImg || char.detailImg || null,
      dbThumbImg: mp.uma?.outfit?.thumbImg || char.thumbImg || null,
      accentColor: char.colorMain || null,
    });
  }
  for (const mu of match?.memberUmas ?? []) {
    const char = mu.character;
    if (!char) continue;
    const key = normalizeNameKey(char.nameEn);
    if (!manualUmaByCharaName.has(key)) {
      manualUmaByCharaName.set(key, {
        nameJp: char.nameJp || "",
        outfitName: mu.outfit?.outfitName || mu.outfit?.titleEn || null,
        dbRenderImg: mu.outfit?.renderImg || char.detailImg || null,
        dbThumbImg: mu.outfit?.thumbImg || char.thumbImg || null,
        accentColor: char.colorMain || null,
      });
    }
  }

  const liveRunners = data.liveRace?.runners ?? [];

  // -------------------------------------------------------------------------
  // 1. CONFIRMED MEJICHAN ROOM (Primary live game source of truth)
  // -------------------------------------------------------------------------
  const room = data.confirmedRoom;
  const roomMatchesActive =
    room &&
    (!match?.id || !room.associatedMatchId || room.associatedMatchId === match.id);

  if (roomMatchesActive && room && Array.isArray(room.participants)) {
    const racers = room.participants.filter((p) => !p.isSpectator);
    if (racers.length > 0) {
      const mejichanList: NormalizedParticipant[] = [];
      const usedLiveGates = new Set<number>();
      let globalOrder = 0;

      racers.forEach((trainer, trainerIdx) => {
        const trainerName = (trainer.name || "").trim() || `Trainer ${trainerIdx + 1}`;
        const trainerKey = normalizeNameKey(trainerName);
        const matchedTeam = teamByPlayerName.get(trainerKey);
        const fallbackColor = getTrainerFallbackColor(trainerIdx);

        const teamId = matchedTeam?.teamId ?? `mejichan-trainer-${trainer.viewerId ?? trainerIdx}`;
        const teamName = matchedTeam?.teamName ?? trainerName;
        const teamShortName =
          matchedTeam?.teamShortName ??
          trainerName.replace(/\s+/g, "").slice(0, 6).toUpperCase();
        const teamColor = matchedTeam?.teamColor ?? fallbackColor;
        const teamLogoUrl = matchedTeam?.teamLogoUrl ?? null;
        const teamOrder = matchedTeam?.teamOrder ?? trainerIdx + 1;

        const charas = trainer.trainedCharas ?? [];

        if (charas.length > 0) {
          charas.forEach((tc, umaIdx) => {
            globalOrder += 1;
            const charaName =
              (tc.name || "").trim() ||
              (tc.cardId ? `Uma #${tc.cardId}` : "Unknown Uma");
            const charaKey = normalizeNameKey(charaName);
            const manualMeta = manualUmaByCharaName.get(charaKey);

            // Attempt to match live race gate number deterministically:
            // 1) (viewerId + trainedCharaId), 2) (viewerId + cardId), 3) (trainerName + charaName)
            const matchedRunner = liveRunners.find((r) => {
              if (usedLiveGates.has(r.gate)) return false;
              if (
                trainer.viewerId &&
                r.viewerId === trainer.viewerId &&
                tc.trainedCharaId &&
                r.trainedCharaId === tc.trainedCharaId
              ) {
                return true;
              }
              if (
                trainer.viewerId &&
                r.viewerId === trainer.viewerId &&
                tc.cardId &&
                r.cardId === tc.cardId
              ) {
                return true;
              }
              const sameTrainer =
                !r.trainerName || normalizeNameKey(r.trainerName) === trainerKey;
              const sameCharaName = normalizeNameKey(r.charaName) === charaKey;
              const sameCharaId =
                tc.cardId != null &&
                r.charaId != null &&
                (r.charaId === tc.cardId || r.charaId === Math.floor(tc.cardId / 100));
              return (sameTrainer && sameCharaName) || (sameTrainer && sameCharaId);
            });
            if (matchedRunner) {
              usedLiveGates.add(matchedRunner.gate);
            }

            const derivedCharaId =
              tc.cardId != null
                ? tc.cardId >= 100000
                  ? Math.floor(tc.cardId / 100)
                  : tc.cardId
                : (trainer.leaderCharaId ?? null);

            const artwork = resolveUmaImageUrls({
              cardId: tc.cardId ?? null,
              charaId: derivedCharaId,
              dbRenderImg: manualMeta?.dbRenderImg ?? null,
              dbThumbImg: manualMeta?.dbThumbImg ?? null,
            });

            const hasStats =
              tc.speed != null ||
              tc.stamina != null ||
              tc.power != null ||
              tc.guts != null ||
              tc.wiz != null;
            const umaStatsObj: NormalizedUmaStats | null = hasStats
              ? {
                  speed: tc.speed ?? null,
                  stamina: tc.stamina ?? null,
                  power: tc.power ?? null,
                  guts: tc.guts ?? null,
                  wiz: tc.wiz ?? null,
                }
              : null;
            const totalStats = computeTotalStats(umaStatsObj);
            const sortedSkills = sortUmaSkills(tc.skills ?? []);

            mejichanList.push({
              id: `mejichan-${trainer.viewerId ?? trainerIdx}-${tc.trainedCharaId ?? tc.cardId ?? umaIdx}`,
              playerId: `mejichan-player-${trainer.viewerId ?? trainerIdx}`,
              playerName: trainerName,
              teamId,
              teamName,
              teamShortName,
              teamColor,
              teamLogoUrl,
              teamOrder,
              order: globalOrder,
              gateNumber: matchedRunner?.gate ?? null,
              runningStyle: normalizeRunningStyle(tc.runningStyle),
              source: "mejichan",
              uma: {
                characterName: charaName,
                characterNameJp: manualMeta?.nameJp || "",
                outfitName: manualMeta?.outfitName ?? null,
                avatarImg: artwork.portraitUrl || artwork.standeeUrl || "",
                renderImg: artwork.standeeUrl || artwork.portraitUrl || "",
                portraitCandidates: artwork.portraitCandidates,
                standeeCandidates: artwork.standeeCandidates,
                accentColor: manualMeta?.accentColor || teamColor,
                cardId: tc.cardId ?? null,
                charaId: derivedCharaId,
                trainedCharaId: tc.trainedCharaId ?? null,
                rank: tc.rank ?? null,
                rankScore: tc.rankScore ?? null,
                totalStats,
                stats: umaStatsObj,
                aptitudes: tc.aptitudes ?? null,
                skills: sortedSkills,
              },
            });
          });
        } else {
          // Trainer joined room but hasn't populated trainedCharas yet; show leader portrait if available
          globalOrder += 1;
          const artwork = resolveUmaImageUrls({
            cardId: trainer.leaderCharaDressId ?? null,
            charaId: trainer.leaderCharaId ?? null,
          });
          mejichanList.push({
            id: `mejichan-${trainer.viewerId ?? trainerIdx}-pending`,
            playerId: `mejichan-player-${trainer.viewerId ?? trainerIdx}`,
            playerName: trainerName,
            teamId,
            teamName,
            teamShortName,
            teamColor,
            teamLogoUrl,
            teamOrder,
            order: globalOrder,
            gateNumber: null,
            runningStyle: null,
            source: "mejichan",
            uma:
              artwork.portraitUrl || artwork.standeeUrl
                ? {
                    characterName: "Selecting Uma...",
                    characterNameJp: "",
                    outfitName: null,
                    avatarImg: artwork.portraitUrl || artwork.standeeUrl || "",
                    renderImg: artwork.standeeUrl || artwork.portraitUrl || "",
                    portraitCandidates: artwork.portraitCandidates,
                    standeeCandidates: artwork.standeeCandidates,
                    accentColor: teamColor,
                    cardId: trainer.leaderCharaDressId ?? null,
                    trainedCharaId: null,
                    rankScore: null,
                    stats: null,
                  }
                : null,
          });
        }
      });

      const clamped = mejichanList.slice(0, 18);
      return buildParticipantsResult(clamped, data);
    }
  }

  // -------------------------------------------------------------------------
  // 2. MANUAL MATCH PARTICIPANTS (Standard configured tournament matches)
  // -------------------------------------------------------------------------
  const list: NormalizedParticipant[] = [];
  const seenPlayerIds = new Set<string>();

  if (match && match.participants && match.participants.length > 0) {
    for (const p of match.participants) {
      if (p.status === "withdrawn") continue;
      if (seenPlayerIds.has(p.playerId)) continue;
      seenPlayerIds.add(p.playerId);

      const umaSel = p.uma || (match.memberUmas ?? []).find((u) => u.playerId === p.playerId);
      const char = umaSel?.character;
      const outfit = umaSel?.outfit;
      const artwork = resolveUmaImageUrls({
        cardId: outfit?.outfitId ?? null,
        charaId: char?.charaId ?? null,
        dbRenderImg: outfit?.renderImg || char?.detailImg || null,
        dbThumbImg: outfit?.thumbImg || char?.thumbImg || null,
      });
      const avatarImg = artwork.portraitUrl || outfit?.thumbImg || char?.thumbImg || "";
      const outfitName = outfit?.outfitName || outfit?.titleEn || null;
      const rawStyle = umaSel?.runningStyle ?? outfit?.runningStyle ?? null;

      list.push({
        id: p.id,
        playerId: p.playerId,
        playerName: p.player?.name || "Unknown Player",
        teamId: p.teamId || null,
        teamName: p.team?.name || "Individual",
        teamShortName: p.team?.shortName ?? null,
        teamColor: p.team?.color || "#E11D48",
        teamLogoUrl: p.team?.logoUrl ?? null,
        teamOrder: p.teamId ? (teamOrderMap.get(p.teamId) ?? 999) : 9999,
        order: p.order ?? list.length,
        gateNumber: p.gateNumber ?? umaSel?.gateNumber ?? null,
        runningStyle: normalizeRunningStyle(rawStyle),
        source: "manual",
        uma: char
          ? {
              characterName: char.nameEn,
              characterNameJp: char.nameJp,
              outfitName,
              avatarImg,
              renderImg: artwork.standeeUrl || avatarImg,
              portraitCandidates: artwork.portraitCandidates,
              standeeCandidates: artwork.standeeCandidates,
              accentColor: char.colorMain || null,
              cardId: outfit?.outfitId ?? null,
            }
          : null,
      });
    }
  }

  // Fallback for teams/members with MemberUma or matchTeams when MatchParticipant rows are sparse
  if (match) {
    const displayTeams =
      match.matchTeams && match.matchTeams.length > 0
        ? match.matchTeams.map((mt) => mt.team)
        : (tournament?.teams ?? []);

    for (const team of displayTeams) {
      for (const member of team.members ?? []) {
        const p = member.player;
        if (!p || seenPlayerIds.has(p.id)) continue;
        const umaSel = (match.memberUmas ?? []).find((u) => u.playerId === p.id);
        if (!umaSel && list.length > 0) continue;
        seenPlayerIds.add(p.id);

        const char = umaSel?.character;
        const outfit = umaSel?.outfit;
        const artwork = resolveUmaImageUrls({
          cardId: outfit?.outfitId ?? null,
          charaId: char?.charaId ?? null,
          dbRenderImg: outfit?.renderImg || char?.detailImg || null,
          dbThumbImg: outfit?.thumbImg || char?.thumbImg || null,
        });
        const avatarImg = artwork.portraitUrl || outfit?.thumbImg || char?.thumbImg || "";
        const outfitName = outfit?.outfitName || outfit?.titleEn || null;
        const rawStyle = umaSel?.runningStyle ?? outfit?.runningStyle ?? null;

        list.push({
          id: p.id,
          playerId: p.id,
          playerName: p.name,
          teamId: team.id,
          teamName: team.name,
          teamShortName: team.shortName ?? null,
          teamColor: team.color || "#E11D48",
          teamLogoUrl: team.logoUrl ?? null,
          teamOrder: teamOrderMap.get(team.id) ?? 999,
          order: member.order ?? list.length,
          gateNumber: umaSel?.gateNumber ?? null,
          runningStyle: normalizeRunningStyle(rawStyle),
          source: "manual",
          uma: char
            ? {
                characterName: char.nameEn,
                characterNameJp: char.nameJp,
                outfitName,
                avatarImg,
                renderImg: artwork.standeeUrl || avatarImg,
                portraitCandidates: artwork.portraitCandidates,
                standeeCandidates: artwork.standeeCandidates,
                accentColor: char.colorMain || null,
                cardId: outfit?.outfitId ?? null,
              }
            : null,
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. LIVE TELEMETRY FALLBACK (when a live race is running without room/manual setup)
  // -------------------------------------------------------------------------
  if (list.length === 0 && liveRunners.length > 0) {
    liveRunners.forEach((r, idx) => {
      const trainerName = (r.trainerName || "").trim() || `Gate ${r.gate}`;
      const matchedTeam = teamByPlayerName.get(normalizeNameKey(trainerName));
      const fallbackColor = getTrainerFallbackColor(idx);
      const artwork = resolveUmaImageUrls({ charaId: r.charaId ?? null });

      list.push({
        id: `live-gate-${r.gate}`,
        playerId: `live-trainer-${normalizeNameKey(trainerName) || r.gate}`,
        playerName: trainerName,
        teamId: matchedTeam?.teamId ?? `live-team-${normalizeNameKey(trainerName) || r.gate}`,
        teamName: matchedTeam?.teamName ?? trainerName,
        teamShortName: matchedTeam?.teamShortName ?? trainerName.slice(0, 6).toUpperCase(),
        teamColor: matchedTeam?.teamColor ?? fallbackColor,
        teamLogoUrl: matchedTeam?.teamLogoUrl ?? null,
        teamOrder: matchedTeam?.teamOrder ?? idx + 1,
        order: r.gate,
        gateNumber: r.gate,
        runningStyle: null,
        source: "mejichan",
        uma: {
          characterName: r.charaName || `Runner #${r.gate}`,
          characterNameJp: "",
          outfitName: null,
          avatarImg: artwork.portraitUrl || artwork.standeeUrl || "",
          renderImg: artwork.standeeUrl || artwork.portraitUrl || "",
          portraitCandidates: artwork.portraitCandidates,
          standeeCandidates: artwork.standeeCandidates,
          accentColor: fallbackColor,
          cardId: r.charaId ?? null,
        },
      });
    });
  }

  return buildParticipantsResult(list.slice(0, 18), data);
}

function buildParticipantsResult(
  clamped: NormalizedParticipant[],
  data: OverlayData,
): {
  participants: NormalizedParticipant[];
  teams: TeamGroupData[];
} {
  const gateMappings = data.gateMappings ?? [];
  const mappingByParticipant = new Map(
    gateMappings.map((m) => [m.participantId, m.gate]),
  );
  const liveRunners = data.liveRace?.runners ?? [];
  const standingsByGate = new Map(
    (data.liveRace?.standings ?? []).map((s) => [s.gate, s]),
  );
  const runnerByGate = new Map(liveRunners.map((r) => [r.gate, r]));

  const usedIds = new Set<number>();
  for (const p of clamped) {
    const mappedGate = mappingByParticipant.get(p.id) ?? p.gateNumber;
    if (mappedGate && mappedGate >= 1 && mappedGate <= 18) {
      usedIds.add(mappedGate);
    }
  }
  let nextFallback = 1;
  const allocateFallback = () => {
    while (usedIds.has(nextFallback) && nextFallback <= 18) {
      nextFallback += 1;
    }
    const assigned = Math.min(18, nextFallback);
    usedIds.add(assigned);
    return assigned;
  };

  const enriched = clamped.map((p) => {
    const confirmedGate = mappingByParticipant.get(p.id) ?? p.gateNumber;
    const identityNumber =
      confirmedGate && confirmedGate >= 1 && confirmedGate <= 18
        ? confirmedGate
        : allocateFallback();
    const identityCode = String(identityNumber).padStart(2, "0");

    const liveGate = p.gateNumber ?? mappingByParticipant.get(p.id) ?? null;
    const matchedRunner =
      (liveGate != null ? runnerByGate.get(liveGate) : undefined) ??
      liveRunners.find(
        (r) =>
          p.uma?.characterName &&
          normalizeNameKey(r.charaName) === normalizeNameKey(p.uma.characterName) &&
          (!r.trainerName || normalizeNameKey(r.trainerName) === normalizeNameKey(p.playerName)),
      );
    const st = matchedRunner ? standingsByGate.get(matchedRunner.gate) : undefined;

    return {
      ...p,
      gateNumber: confirmedGate ?? matchedRunner?.gate ?? p.gateNumber,
      identityNumber,
      identityCode,
      liveRank: st?.rank ?? matchedRunner?.finishOrder ?? matchedRunner?.curOrder ?? null,
      liveBasis: st?.basis ?? null,
      liveRankDelta: matchedRunner?.rankDelta ?? 0,
      liveRankChangedAtMs: matchedRunner?.rankChangedAtMs ?? null,
      liveFinished: matchedRunner?.finished ?? false,
      liveDistance: matchedRunner?.distance ?? null,
      liveSpeed: matchedRunner?.speed ?? null,
      liveAccel: matchedRunner?.accel ?? null,
      isAccelerating: matchedRunner?.isAccelerating ?? false,
      liveStatuses: matchedRunner?.statuses ?? [],
    };
  });

  const sortedIndividual = [...enriched].sort(sortByGateOrOrder);

  // Group by team (never reserve empty team containers for teams with 0 participants)
  const groupMap = new Map<string, TeamGroupData>();
  for (const p of enriched) {
    const key = p.teamId || "__unassigned__";
    let group = groupMap.get(key);
    if (!group) {
      group = {
        teamId: key,
        teamName: p.teamId ? p.teamName : "Solo Participants",
        teamShortName: p.teamId ? p.teamShortName : "SOLO",
        teamColor: p.teamColor,
        teamLogoUrl: p.teamLogoUrl,
        teamOrder: p.teamOrder,
        participants: [],
      };
      groupMap.set(key, group);
    }
    group.participants.push(p);
  }

  const teams = Array.from(groupMap.values())
    .sort((a, b) => a.teamOrder - b.teamOrder || a.teamName.localeCompare(b.teamName))
    .map((g) => ({
      ...g,
      participants: [...g.participants].sort(sortByGateOrOrder),
    }));

  return {
    participants: sortedIndividual,
    teams,
  };
}

export interface ComputedLayoutMetrics {
  canvasWidth: number;
  canvasHeight: number;
  maxWidth: number;
  maxHeight: number;
  individualColumns: number;
  teamGridColumns: number;
  portraitPx: number;
  gatePx: number;
  gapPx: number;
  teamGapPx: number;
  cardPadX: number;
  cardPadY: number;
  playerFontPx: number;
  umaFontPx: number;
  metaFontPx: number;
  cardWidthPx: number;
  cardMinWidthPx: number;
  cardMaxWidthPx: number;
}

export interface LayoutComputeInput {
  participantCount: number;
  teamCount: number;
  maxTeamSize: number;
  mode: ParticipantDisplayMode;
  canvasPreset?: "1080p" | "720p" | "vertical";
  layoutPreset?: LayoutPreset;
  displayDensity?: "compact" | "balanced" | "spacious";
  autoFit?: boolean;
  gridColumns?: number | null;
  portraitSize?: SizeToken;
  cardSpacing?: SpacingToken;
  textSize?: SizeToken;
  maxOverlayWidth?: number | null;
  maxOverlayHeight?: number | null;
}

export function getCanvasDimensions(preset?: "1080p" | "720p" | "vertical"): {
  width: number;
  height: number;
} {
  if (preset === "720p") return { width: 1280, height: 720 };
  if (preset === "vertical") return { width: 1080, height: 1920 };
  return { width: 1920, height: 1080 };
}

export function computeOverlayLayout(input: LayoutComputeInput): ComputedLayoutMetrics {
  const { width: canvasWidth, height: canvasHeight } = getCanvasDimensions(input.canvasPreset);
  const is720p = input.canvasPreset === "720p";
  const isVertical = input.canvasPreset === "vertical";
  const count = Math.max(1, input.participantCount);
  const autoFit = input.autoFit ?? true;

  // Map legacy displayDensity if layoutPreset not explicitly changed
  const preset: LayoutPreset =
    input.layoutPreset ||
    (input.displayDensity === "compact"
      ? "compact"
      : input.displayDensity === "spacious"
      ? "comfortable"
      : "balanced");

  // Base scale factors by preset
  const presetScale = preset === "compact" ? 0.9 : preset === "comfortable" ? 1.12 : 1;
  const canvasScale = is720p ? 0.82 : 1;
  const denseScale = autoFit && count > 12 ? 0.88 : autoFit && count > 9 ? 0.94 : 1;

  // Portrait size — clearly distinguishable across sm / md / lg
  const basePortrait =
    input.portraitSize === "sm" ? 30 : input.portraitSize === "lg" ? 58 : 44;
  const portraitPx = Math.max(
    26,
    Math.min(72, Math.round(basePortrait * canvasScale * (autoFit ? denseScale : 1)))
  );

  const gatePx = Math.max(20, Math.min(32, Math.round(portraitPx * 0.56)));

  // Spacing — clearly distinguishable across tight / normal / relaxed
  const baseGap =
    input.cardSpacing === "tight" ? 4 : input.cardSpacing === "relaxed" ? 16 : 9;
  const gapPx = Math.max(3, Math.round(baseGap * canvasScale));
  const teamGapPx = Math.max(5, Math.round((baseGap + 4) * canvasScale));

  const cardPadX = Math.max(
    6,
    Math.round(
      (input.cardSpacing === "tight"
        ? 7
        : input.cardSpacing === "relaxed"
        ? 14
        : 10) * canvasScale
    )
  );
  const cardPadY = Math.max(
    4,
    Math.round(
      (input.cardSpacing === "tight"
        ? 4
        : input.cardSpacing === "relaxed"
        ? 10
        : 7) * canvasScale
    )
  );

  // Typography — clearly distinguishable across sm / md / lg while staying readable
  const playerBase = input.textSize === "sm" ? 11.5 : input.textSize === "lg" ? 16.5 : 13.5;
  const umaBase = input.textSize === "sm" ? 10 : input.textSize === "lg" ? 14 : 12;
  const metaBase = input.textSize === "sm" ? 9 : input.textSize === "lg" ? 12 : 10.5;

  const playerFontPx = Math.max(10, Math.min(19, Math.round(playerBase * canvasScale)));
  const umaFontPx = Math.max(9, Math.min(16, Math.round(umaBase * canvasScale)));
  const metaFontPx = Math.max(8, Math.min(14, Math.round(metaBase * canvasScale)));

  // Individual column count (content-driven, or exact manual override)
  let individualColumns: number;
  if (input.gridColumns && input.gridColumns >= 1 && input.gridColumns <= 9) {
    individualColumns = Math.min(count, input.gridColumns);
  } else if (isVertical) {
    if (count <= 2) individualColumns = count;
    else if (count <= 6) individualColumns = 2;
    else individualColumns = 3;
  } else {
    if (count === 1) individualColumns = 1;
    else if (count <= 3) individualColumns = count;
    else if (count <= 6) individualColumns = 3;
    else if (count <= 9) individualColumns = 3;
    else if (count <= 12) individualColumns = 4;
    else individualColumns = is720p ? 5 : 6;
  }

  // Team outer grid column count (honors manual gridColumns directly in Team Mode!)
  const teamCount = Math.max(1, input.teamCount);
  let teamGridColumns: number;
  if (input.gridColumns && input.gridColumns >= 1 && input.gridColumns <= 9) {
    teamGridColumns = Math.min(teamCount, input.gridColumns);
  } else if (isVertical) {
    teamGridColumns = Math.min(teamCount, 2);
  } else if (is720p) {
    teamGridColumns = Math.min(teamCount, 4);
  } else {
    teamGridColumns = Math.min(teamCount, 5);
  }

  // Uniform card width so every participant container has the exact same size
  const safeMarginX = is720p ? 32 : 56;
  const safeMarginY = is720p ? 32 : 56;
  const defaultMaxW = canvasWidth - safeMarginX;
  const defaultMaxH = Math.round(canvasHeight * 0.82);

  const maxWidth =
    input.maxOverlayWidth && input.maxOverlayWidth >= 240
      ? Math.min(canvasWidth - 16, input.maxOverlayWidth)
      : defaultMaxW;
  const maxHeight =
    input.maxOverlayHeight && input.maxOverlayHeight >= 120
      ? Math.min(canvasHeight - safeMarginY, input.maxOverlayHeight)
      : defaultMaxH;

  const baseCardWidth = is720p ? 248 : 308;
  const textWidthBonus = input.textSize === "lg" ? 28 : input.textSize === "sm" ? -18 : 0;
  let cardWidthPx = Math.round((baseCardWidth + textWidthBonus) * presetScale);

  // When Auto Fit is enabled, smoothly scale cardWidthPx to fit all active columns inside maxWidth
  if (autoFit) {
    const containerOverhead = Math.max(6, gapPx) * 2 + 8;
    if (input.mode === "individual" && individualColumns > 0) {
      const maxAllowed = Math.floor(
        (maxWidth - containerOverhead - gapPx * (individualColumns - 1)) / individualColumns
      );
      if (maxAllowed >= 150) {
        cardWidthPx = Math.min(cardWidthPx, maxAllowed);
      }
    } else if (input.mode === "team" && teamGridColumns > 0) {
      const teamInnerOverhead = Math.max(6, gapPx) * 2 + 4;
      const maxAllowed = Math.floor(
        (maxWidth - teamGapPx * (teamGridColumns - 1)) / teamGridColumns - teamInnerOverhead
      );
      if (maxAllowed >= 155) {
        cardWidthPx = Math.min(cardWidthPx, maxAllowed);
      }
    }
  }

  const cardMinWidthPx = cardWidthPx;
  const cardMaxWidthPx = cardWidthPx;

  return {
    canvasWidth,
    canvasHeight,
    maxWidth,
    maxHeight,
    individualColumns,
    teamGridColumns,
    portraitPx,
    gatePx,
    gapPx,
    teamGapPx,
    cardPadX,
    cardPadY,
    playerFontPx,
    umaFontPx,
    metaFontPx,
    cardWidthPx,
    cardMinWidthPx,
    cardMaxWidthPx,
  };
}

/**
 * Determines internal columns inside a single TeamCompactGroup based on THAT team's
 * actual participant count (so a 1-player or 3-player team stays compact and an
 * 18-player team cleanly fits without vertical clipping).
 */
export function computeTeamInternalColumns(
  teamMemberCount: number,
  totalTeams: number,
  canvasPreset?: "1080p" | "720p" | "vertical",
  manualColumns?: number | null
): number {
  if (manualColumns && manualColumns >= 1 && manualColumns <= 6 && totalTeams === 1) {
    return Math.min(teamMemberCount, manualColumns);
  }
  if (teamMemberCount <= 1) return 1;
  if (canvasPreset === "vertical") {
    return teamMemberCount <= 4 ? 1 : 2;
  }
  if (totalTeams === 1) {
    if (teamMemberCount <= 3) return teamMemberCount;
    if (teamMemberCount <= 6) return 3;
    if (teamMemberCount <= 12) return 4;
    return canvasPreset === "720p" ? 5 : 6;
  }
  if (teamMemberCount <= 4) return 1;
  if (teamMemberCount <= 10) return 2;
  return 3;
}

export function getAlignmentClasses(align?: OverlayAlignment | string | null): {
  justify: string;
  items: string;
} {
  switch (align) {
    case "top-left":
      return { justify: "justify-start", items: "items-start" };
    case "top-center":
      return { justify: "justify-center", items: "items-start" };
    case "top-right":
      return { justify: "justify-end", items: "items-start" };
    case "center":
      return { justify: "justify-center", items: "items-center" };
    case "bottom-center":
      return { justify: "justify-center", items: "items-end" };
    case "bottom-right":
      return { justify: "justify-end", items: "items-end" };
    case "bottom-left":
    default:
      return { justify: "justify-start", items: "items-end" };
  }
}

export const DEFAULT_OVERLAY_LAYOUT_RESET = {
  participantDisplayMode: "team" as const,
  enableIndividualMode: true,
  enableTeamMode: true,
  showRunningStyle: true,
  showTeamLogo: true,
  showTeamColor: true,
  showPortrait: true,
  showGateNumbers: true,
  showPlayerName: true,
  showUmaName: true,
  showOutfitName: true,
  showTeamName: true,
  layoutPreset: "balanced" as const,
  displayDensity: "balanced" as const,
  autoFit: true,
  gridColumns: null,
  portraitSize: "md" as const,
  cardSpacing: "normal" as const,
  textSize: "md" as const,
  overlayAlign: "bottom-left" as const,
  maxOverlayWidth: null,
  maxOverlayHeight: null,
  opaqueBackground: false,
  umaImageStyle: "portrait" as const,
  canvasPreset: "1080p" as const,
};
