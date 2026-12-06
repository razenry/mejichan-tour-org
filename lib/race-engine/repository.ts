import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  applyCorrection,
  confirmResult,
  normalizeScoringRules,
  type OfficialPlacement,
  type OfficialResult,
  type PlacementCorrection,
  type ResultOrigin,
  type ScoringRules,
} from "@/lib/race-engine/results";
import type { RoomParticipant } from "@/lib/telemetry/schema";
import { getTrainerFallbackColor, resolveUmaImageUrls } from "@/lib/umaImages";
import { normalizeRunningStyle } from "@/lib/overlayLayout";

/**
 * Transactional persistence for official match results and auditable corrections.
 *
 * - Official results are stored in `OfficialMatchResult` + `OfficialPlacement` as immutable
 *   versioned records (`version = 1, 2, ...`).
 * - Corrections append a `PlacementCorrection` record and create a new `OfficialMatchResult`
 *   version inside the same Prisma transaction.
 * - For backward compatibility with existing overlays (`ResultOverlay` / `/api/overlay/[id]`),
 *   the legacy `MatchResult` rows for the match are synchronized inside the same transaction.
 */

type OfficialResultRow = Prisma.OfficialMatchResultGetPayload<{
  include: { placements: { orderBy: { rank: "asc" } } };
}>;

function toDomainResult(row: OfficialResultRow): OfficialResult {
  return {
    matchId: row.matchId,
    version: row.version,
    status: "OFFICIAL",
    origin: row.origin === "telemetry_confirmed" ? "telemetry_confirmed" : "manual",
    confirmedBy: row.confirmedBy,
    confirmedAtMs: row.confirmedAt.getTime(),
    appliedScoringSnapshot: row.appliedScoringSnapshot
      ? normalizeScoringRules(row.appliedScoringSnapshot)
      : undefined,
    placements: row.placements.map((p) => ({
      participantId: p.participantId,
      rank: p.rank,
      points: p.points,
    })),
  };
}

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

async function syncLegacyMatchResults(
  tx: TxClient,
  matchId: string,
  placements: OfficialPlacement[],
) {
  const participants = await tx.matchParticipant.findMany({
    where: { matchId },
    include: { uma: { select: { characterId: true } } },
  });
  const byParticipant = new Map(participants.map((p) => [p.id, p]));

  await tx.matchResult.deleteMany({ where: { matchId } });
  for (const p of placements) {
    const mp = byParticipant.get(p.participantId);
    if (!mp) continue;
    await tx.matchResult.create({
      data: {
        matchId,
        playerId: mp.playerId,
        characterId: mp.uma?.characterId ?? null,
        rank: p.rank,
        points: p.points,
      },
    });
  }
}

export async function getLatestOfficialResult(matchId: string): Promise<OfficialResult | null> {
  const row = await prisma.officialMatchResult.findFirst({
    where: { matchId },
    orderBy: { version: "desc" },
    include: { placements: { orderBy: { rank: "asc" } } },
  });
  return row ? toDomainResult(row) : null;
}

export async function confirmOfficialResultInDb(input: {
  tournamentId: string;
  matchId: string;
  order: string[];
  origin: ResultOrigin;
  actor: string;
  rules?: ScoringRules;
  hasBlockingIssues?: boolean;
}): Promise<{ ok: true; result: OfficialResult } | { ok: false; error: string }> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.officialMatchResult.findFirst({
      where: { matchId: input.matchId },
      orderBy: { version: "desc" },
    });
    if (existing) {
      return {
        ok: false as const,
        error: `match ${input.matchId} already has an official result (version ${existing.version}); use correction instead`,
      };
    }

    const tournament = await tx.tournament.findUnique({
      where: { id: input.tournamentId },
      select: { scoringRules: true },
    });
    const effectiveRules = input.rules ?? normalizeScoringRules(tournament?.scoringRules);

    const participants = await tx.matchParticipant.findMany({
      where: { matchId: input.matchId, status: "active" },
      select: { id: true },
    });
    const expectedIds = participants.map((p) => p.id);

    const outcome = confirmResult({
      matchId: input.matchId,
      order: input.order,
      expectedParticipantIds: expectedIds,
      origin: input.origin,
      actor: input.actor,
      atMs: Date.now(),
      rules: effectiveRules,
      hasBlockingIssues: input.hasBlockingIssues,
    });
    if (!outcome.ok) return outcome;

    const created = await tx.officialMatchResult.create({
      data: {
        tournamentId: input.tournamentId,
        matchId: input.matchId,
        version: outcome.value.version,
        status: outcome.value.status,
        origin: outcome.value.origin,
        confirmedBy: outcome.value.confirmedBy,
        confirmedAt: new Date(outcome.value.confirmedAtMs),
        appliedScoringSnapshot: outcome.value.appliedScoringSnapshot
          ? (outcome.value.appliedScoringSnapshot as unknown as Prisma.InputJsonValue)
          : undefined,
        placements: {
          create: outcome.value.placements.map((p) => ({
            participantId: p.participantId,
            rank: p.rank,
            points: p.points,
          })),
        },
      },
      include: { placements: { orderBy: { rank: "asc" } } },
    });

    await syncLegacyMatchResults(tx, input.matchId, outcome.value.placements);
    return { ok: true as const, result: toDomainResult(created) };
  });
}

export async function correctOfficialResultInDb(input: {
  tournamentId: string;
  matchId: string;
  newOrder: string[];
  reason: string;
  actor: string;
  rules?: ScoringRules;
}): Promise<
  | { ok: true; result: OfficialResult; correction: PlacementCorrection }
  | { ok: false; error: string }
> {
  return prisma.$transaction(async (tx) => {
    const latestRow = await tx.officialMatchResult.findFirst({
      where: { matchId: input.matchId },
      orderBy: { version: "desc" },
      include: { placements: { orderBy: { rank: "asc" } } },
    });
    if (!latestRow) {
      return { ok: false as const, error: `match ${input.matchId} has no official result to correct` };
    }

    const current = toDomainResult(latestRow);
    // Preserve the scoring rules applied when the match was originally confirmed unless explicitly overridden
    const effectiveRules = input.rules ?? current.appliedScoringSnapshot;
    const outcome = applyCorrection(current, input.newOrder, {
      reason: input.reason,
      actor: input.actor,
      atMs: Date.now(),
      rules: effectiveRules,
    });
    if (!outcome.ok) return outcome;

    const { result, correction } = outcome.value;

    const created = await tx.officialMatchResult.create({
      data: {
        tournamentId: input.tournamentId,
        matchId: input.matchId,
        version: result.version,
        status: result.status,
        origin: result.origin,
        confirmedBy: result.confirmedBy,
        confirmedAt: new Date(result.confirmedAtMs),
        appliedScoringSnapshot: result.appliedScoringSnapshot
          ? (result.appliedScoringSnapshot as unknown as Prisma.InputJsonValue)
          : undefined,
        placements: {
          create: result.placements.map((p) => ({
            participantId: p.participantId,
            rank: p.rank,
            points: p.points,
          })),
        },
      },
      include: { placements: { orderBy: { rank: "asc" } } },
    });

    await tx.placementCorrection.create({
      data: {
        tournamentId: input.tournamentId,
        matchId: input.matchId,
        fromVersion: correction.fromVersion,
        toVersion: correction.toVersion,
        reason: correction.reason,
        actor: correction.actor,
        before: correction.before as unknown as Prisma.InputJsonValue,
        after: correction.after as unknown as Prisma.InputJsonValue,
      },
    });

    await syncLegacyMatchResults(tx, input.matchId, result.placements);
    return { ok: true as const, result: toDomainResult(created), correction };
  });
}

function stableHashCharaId(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (Math.imul(31, h) + input.charCodeAt(i)) | 0;
  }
  return 90_000_000 + (Math.abs(h) % 9_000_000);
}

/**
 * Materializes a confirmed Mejichan room roster into MatchParticipant / MemberUma / Team / Player rows
 * inside a single Prisma transaction so official match result confirmation & tournament standings
 * calculate accurate points cleanly (handling 1 trainer with multiple Umas without unique collision).
 */
export async function syncRoomRosterToMatchParticipants(input: {
  tournamentId: string;
  matchId: string;
  participants: RoomParticipant[];
}): Promise<{ syncedCount: number; participantIds: string[] }> {
  const racers = input.participants.filter((p) => !p.isSpectator);
  if (racers.length === 0) {
    return { syncedCount: 0, participantIds: [] };
  }

  return prisma.$transaction(async (tx) => {
    const existingOfficial = await tx.officialMatchResult.findFirst({
      where: { matchId: input.matchId },
      select: { id: true },
    });

    const tournamentTeams = await tx.team.findMany({
      where: { tournamentId: input.tournamentId },
      orderBy: { order: "asc" },
    });
    const teamByName = new Map(
      tournamentTeams.map((t) => [t.name.trim().toLowerCase(), t]),
    );

    const activeParticipantIds: string[] = [];
    let globalOrder = 0;

    for (let tIdx = 0; tIdx < racers.length; tIdx++) {
      const trainer = racers[tIdx];
      const cleanTrainer = trainer.name.trim() || `Trainer ${tIdx + 1}`;
      const trainerKey = cleanTrainer.toLowerCase();

      let team = teamByName.get(trainerKey);
      if (!team) {
        team = await tx.team.create({
          data: {
            tournamentId: input.tournamentId,
            name: cleanTrainer,
            shortName: cleanTrainer.replace(/\s+/g, "").slice(0, 6).toUpperCase() || null,
            color: getTrainerFallbackColor(tIdx),
            order: tournamentTeams.length + tIdx + 1,
          },
        });
        teamByName.set(trainerKey, team);
      }

      await tx.matchTeam.upsert({
        where: { matchId_teamId: { matchId: input.matchId, teamId: team.id } },
        update: { order: team.order },
        create: { matchId: input.matchId, teamId: team.id, order: team.order },
      });

      const charas =
        trainer.trainedCharas.length > 0
          ? trainer.trainedCharas
          : [
              {
                trainedCharaId: null,
                cardId: trainer.leaderCharaDressId ?? null,
                name: "Uma Pending",
                runningStyle: null,
                skills: [],
              },
            ];

      for (let uIdx = 0; uIdx < charas.length; uIdx++) {
        const tc = charas[uIdx];
        globalOrder += 1;
        const unitKey = tc.trainedCharaId ?? tc.cardId ?? uIdx;
        const playerKey = `mejichan:${trainer.viewerId}:${unitKey}`;

        const player = await tx.player.upsert({
          where: { playerKey },
          update: { name: cleanTrainer },
          create: { playerKey, name: cleanTrainer },
        });

        await tx.teamMember.upsert({
          where: { teamId_playerId: { teamId: team.id, playerId: player.id } },
          update: { order: globalOrder },
          create: { teamId: team.id, playerId: player.id, order: globalOrder },
        });

        const mp = await tx.matchParticipant.upsert({
          where: { matchId_playerId: { matchId: input.matchId, playerId: player.id } },
          update: {
            teamId: team.id,
            order: globalOrder,
            status: "active",
          },
          create: {
            matchId: input.matchId,
            teamId: team.id,
            playerId: player.id,
            order: globalOrder,
            status: "active",
          },
        });
        activeParticipantIds.push(mp.id);

        const charaName =
          tc.name?.trim() || (tc.cardId ? `Uma #${tc.cardId}` : "Unknown Uma");
        const derivedCharaId =
          tc.cardId != null && tc.cardId > 0
            ? tc.cardId >= 100000
              ? Math.floor(tc.cardId / 100)
              : tc.cardId
            : trainer.leaderCharaId && trainer.leaderCharaId > 0
            ? trainer.leaderCharaId
            : stableHashCharaId(charaName);

        let character = await tx.umaCharacter.findFirst({
          where: { OR: [{ charaId: derivedCharaId }, { gameId: derivedCharaId }] },
        });
        if (!character) {
          const art = resolveUmaImageUrls({ cardId: tc.cardId ?? null, charaId: derivedCharaId });
          character = await tx.umaCharacter.create({
            data: {
              charaId: derivedCharaId,
              gameId: derivedCharaId < 90_000_000 ? derivedCharaId : null,
              nameEn: charaName,
              nameJp: charaName,
              thumbImg: art.portraitUrl || "/placeholder-uma.png",
              detailImg: art.standeeUrl || art.portraitUrl || null,
              source: "mejichan",
            },
          });
        }

        const styleCode = normalizeRunningStyle(tc.runningStyle)?.code ?? null;
        await tx.memberUma.upsert({
          where: { participantId: mp.id },
          update: {
            characterId: character.id,
            runningStyle: styleCode,
            selectionOrder: globalOrder,
          },
          create: {
            matchId: input.matchId,
            participantId: mp.id,
            playerId: player.id,
            characterId: character.id,
            runningStyle: styleCode,
            selectionOrder: globalOrder,
          },
        });
      }
    }

    // Withdraw stale manual/unmatched active participants if match has no official result yet
    if (!existingOfficial && activeParticipantIds.length > 0) {
      await tx.matchParticipant.updateMany({
        where: {
          matchId: input.matchId,
          status: "active",
          id: { notIn: activeParticipantIds },
        },
        data: { status: "withdrawn" },
      });
    }

    return { syncedCount: activeParticipantIds.length, participantIds: activeParticipantIds };
  });
}
