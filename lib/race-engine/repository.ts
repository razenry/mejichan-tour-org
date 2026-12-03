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
