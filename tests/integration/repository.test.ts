import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  confirmOfficialResultInDb,
  correctOfficialResultInDb,
  getLatestOfficialResult,
} from "@/lib/race-engine/repository";

const dbUrl = process.env.DATABASE_URL ?? "";
const isLocalTestDb = dbUrl.includes("127.0.0.1:5433") || dbUrl.includes("localhost:5433");

describe.skipIf(!isLocalTestDb)("Race Engine DB repository (local Postgres)", () => {
  let tournamentId = "";
  let matchId = "";
  let participantIds: string[] = [];

  beforeAll(async () => {
    const t = await prisma.tournament.create({
      data: { name: "Integration Test Cup", status: "Live" },
    });
    tournamentId = t.id;

    const group = await prisma.group.create({
      data: { tournamentId, name: "Group A", order: 1 },
    });

    const match = await prisma.match.create({
      data: { groupId: group.id, matchNumber: 1, trackName: "Tokyo", distance: 2400 },
    });
    matchId = match.id;

    const team = await prisma.team.create({
      data: { tournamentId, name: "Team Alpha", color: "#E11D48", order: 1 },
    });

    for (let i = 1; i <= 3; i++) {
      const player = await prisma.player.create({
        data: { name: `Player ${i}` },
      });
      const mp = await prisma.matchParticipant.create({
        data: { matchId, teamId: team.id, playerId: player.id, order: i - 1, gateNumber: i },
      });
      participantIds.push(mp.id);
    }
  });

  afterAll(async () => {
    if (tournamentId) {
      await prisma.tournament.delete({ where: { id: tournamentId } });
    }
    await prisma.$disconnect();
  });

  it("confirms v1 official result, rejects duplicate confirm, and records auditable v2 correction", async () => {
    const confirmed = await confirmOfficialResultInDb({
      tournamentId,
      matchId,
      order: participantIds,
      origin: "telemetry_confirmed",
      actor: "operator-1",
    });
    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) return;
    expect(confirmed.result.version).toBe(1);

    // Duplicate confirmation must be rejected
    const dup = await confirmOfficialResultInDb({
      tournamentId,
      matchId,
      order: participantIds,
      origin: "manual",
      actor: "operator-1",
    });
    expect(dup.ok).toBe(false);

    // Apply correction: swap 1st and 2nd
    const swapped = [participantIds[1], participantIds[0], participantIds[2]];
    const corrected = await correctOfficialResultInDb({
      tournamentId,
      matchId,
      newOrder: swapped,
      reason: "photo finish review",
      actor: "operator-1",
    });
    expect(corrected.ok).toBe(true);
    if (!corrected.ok) return;
    expect(corrected.result.version).toBe(2);

    // Both v1 and v2 exist in DB; latest is v2
    const allVersions = await prisma.officialMatchResult.findMany({
      where: { matchId },
      orderBy: { version: "asc" },
    });
    expect(allVersions.map((v) => v.version)).toEqual([1, 2]);

    const latest = await getLatestOfficialResult(matchId);
    expect(latest?.version).toBe(2);
    expect(latest?.placements[0].participantId).toBe(participantIds[1]);

    // Audit trail row exists
    const corrections = await prisma.placementCorrection.findMany({ where: { matchId } });
    expect(corrections).toHaveLength(1);
    expect(corrections[0].reason).toBe("photo finish review");
    expect(corrections[0].fromVersion).toBe(1);
    expect(corrections[0].toVersion).toBe(2);

    // Legacy MatchResult table stays synced for existing ResultOverlay
    const legacy = await prisma.matchResult.findMany({
      where: { matchId },
      orderBy: { rank: "asc" },
    });
    expect(legacy).toHaveLength(3);
    expect(legacy[0].rank).toBe(1);
    expect(legacy[0].points).toBe(10);
  });

  it("persists RaceSession, RaceEvent, and GameIdentityMapping with FK integrity", async () => {
    const session = await prisma.raceSession.create({
      data: {
        tournamentId,
        matchId,
        externalSessionId: "sim-1",
        raceKey: "race-1",
        status: "COMPLETED",
        simulated: true,
        sourceKind: "simulator",
      },
    });

    await prisma.raceEvent.create({
      data: {
        raceSessionId: session.id,
        kind: "race_detected",
        detail: "3 runners",
      },
    });

    const mapping = await prisma.gameIdentityMapping.create({
      data: {
        tournamentId,
        matchId,
        raceSessionId: session.id,
        participantId: participantIds[0],
        gate: 1,
        detectedCharaName: "Special Week",
        confidence: "confirmed",
        confirmed: true,
        confirmedBy: "operator-1",
        confirmedAt: new Date(),
      },
    });

    expect(mapping.gate).toBe(1);
    const events = await prisma.raceEvent.findMany({ where: { raceSessionId: session.id } });
    expect(events).toHaveLength(1);
  });
});
