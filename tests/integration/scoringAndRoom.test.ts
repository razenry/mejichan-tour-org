import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { confirmOfficialResultInDb, getLatestOfficialResult, syncRoomRosterToMatchParticipants } from "@/lib/race-engine/repository";
import { raceSessionStore } from "@/lib/race-engine/sessionStore";
import { TELEMETRY_SCHEMA_VERSION } from "@/lib/telemetry/schema";

const cleanupTournamentIds: string[] = [];

afterAll(async () => {
  for (const id of cleanupTournamentIds) {
    await prisma.tournament.delete({ where: { id } }).catch(() => {});
  }
  raceSessionStore.clear();
  await prisma.$disconnect();
});

describe("PostgreSQL Integration — Versioned Scoring Rules & RoomSession Locking", () => {
  it("preserves historical Match 1 points when Tournament.scoringRules change before Match 2", async () => {
    const t = await prisma.tournament.create({
      data: {
        name: "Scoring Snapshot Integration Test",
        scoringRules: {
          version: 1,
          pointsByRank: [10, 5, 1],
          defaultPoints: 0,
          dnfPoints: 0,
          dqPoints: 0,
        },
      },
    });
    cleanupTournamentIds.push(t.id);

    const group = await prisma.group.create({
      data: { tournamentId: t.id, name: "Group A", order: 1 },
    });
    const team = await prisma.team.create({
      data: { tournamentId: t.id, name: "Team A", color: "#E11D48" },
    });
    const p1 = await prisma.player.create({ data: { name: "Alpha" } });
    const p2 = await prisma.player.create({ data: { name: "Beta" } });

    const m1 = await prisma.match.create({
      data: { groupId: group.id, matchNumber: 1, title: "Match 1" },
    });
    const m2 = await prisma.match.create({
      data: { groupId: group.id, matchNumber: 2, title: "Match 2" },
    });

    const mp1a = await prisma.matchParticipant.create({
      data: { matchId: m1.id, teamId: team.id, playerId: p1.id, gateNumber: 1 },
    });
    const mp1b = await prisma.matchParticipant.create({
      data: { matchId: m1.id, teamId: team.id, playerId: p2.id, gateNumber: 2 },
    });
    const mp2a = await prisma.matchParticipant.create({
      data: { matchId: m2.id, teamId: team.id, playerId: p1.id, gateNumber: 1 },
    });
    const mp2b = await prisma.matchParticipant.create({
      data: { matchId: m2.id, teamId: team.id, playerId: p2.id, gateNumber: 2 },
    });

    // Confirm Match 1 under v1 rules [10, 5, 1]
    const r1 = await confirmOfficialResultInDb({
      tournamentId: t.id,
      matchId: m1.id,
      order: [mp1a.id, mp1b.id],
      origin: "manual",
      actor: "tester",
    });
    expect(r1.ok).toBe(true);
    if (r1.ok) {
      expect(r1.result.placements.map((p) => p.points)).toEqual([10, 5]);
      expect(r1.result.appliedScoringSnapshot?.version).toBe(1);
    }

    // Operator updates Tournament.scoringRules to v2 [25, 0]
    await prisma.tournament.update({
      where: { id: t.id },
      data: {
        scoringRules: {
          version: 2,
          pointsByRank: [25, 0],
          defaultPoints: 0,
          dnfPoints: 0,
          dqPoints: 0,
        },
      },
    });

    // Confirm Match 2 under v2 rules [25, 0]
    const r2 = await confirmOfficialResultInDb({
      tournamentId: t.id,
      matchId: m2.id,
      order: [mp2b.id, mp2a.id],
      origin: "manual",
      actor: "tester",
    });
    expect(r2.ok).toBe(true);
    if (r2.ok) {
      expect(r2.result.placements.map((p) => p.points)).toEqual([25, 0]);
      expect(r2.result.appliedScoringSnapshot?.version).toBe(2);
    }

    // Re-read Match 1 from DB — historical points MUST remain [10, 5] under v1 snapshot
    const m1Reloaded = await getLatestOfficialResult(m1.id);
    expect(m1Reloaded?.placements.map((p) => p.points)).toEqual([10, 5]);
    expect(m1Reloaded?.appliedScoringSnapshot?.version).toBe(1);
  });

  it("persists RoomSession, confirms spectator match, and locks race roster snapshot in DB", async () => {
    const t = await prisma.tournament.create({
      data: { name: "RoomSession Integration Test" },
    });
    cleanupTournamentIds.push(t.id);

    const group = await prisma.group.create({
      data: { tournamentId: t.id, name: "Group R", order: 1 },
    });
    const match = await prisma.match.create({
      data: { groupId: group.id, matchNumber: 1, title: "Room Match 1" },
    });

    const source = { kind: "hachimi-plugin" as const, version: "mejichan-0.1.0", simulated: false };

    await raceSessionStore.ingestTelemetry(t.id, {
      schemaVersion: TELEMETRY_SCHEMA_VERSION,
      source,
      sessionId: "mej-int-1",
      seq: 1,
      sentAtMs: Date.now(),
      type: "room_detected",
      room: {
        roomId: "777123",
        roomName: "Spec Test Room",
        entryNum: 18,
        currentEntryNum: 2,
        isAllowWatching: true,
        isLocalSpectator: true,
        localViewerId: 9000,
        localJoinType: 2,
        participants: [
          {
            viewerId: 101,
            name: "Racer One",
            isSpectator: false,
            trainedCharas: [{ cardId: 100101, name: "Special Week" }],
          },
          {
            viewerId: 102,
            name: "Racer Two",
            isSpectator: false,
            trainedCharas: [{ cardId: 100201, name: "Silence Suzuka" }],
          },
        ],
      },
    });

    let dbRoom = await prisma.roomSession.findFirst({ where: { tournamentId: t.id } });
    expect(dbRoom?.roomId).toBe("777123");
    expect(dbRoom?.spectatorDetected).toBe(true);
    expect(dbRoom?.confirmationStatus).toBe("PENDING_CONFIRMATION");
    expect(dbRoom?.matchId).toBeNull();

    // Operator confirms room
    await raceSessionStore.dispatch(
      t.id,
      { type: "operator_confirm_room", atMs: Date.now(), matchId: match.id, actor: "op" },
      { matchId: match.id },
    );

    // Race starts -> roster locks in DB
    await raceSessionStore.ingestTelemetry(t.id, {
      schemaVersion: TELEMETRY_SCHEMA_VERSION,
      source,
      sessionId: "mej-int-1",
      seq: 2,
      sentAtMs: Date.now(),
      type: "race_detected",
      raceKey: "r-int-1",
      roomId: "777123",
      courseDistance: 2000,
      runners: [
        { gate: 1, charaName: "Special Week", trainerName: "Racer One", viewerId: 101 },
        { gate: 2, charaName: "Silence Suzuka", trainerName: "Racer Two", viewerId: 102 },
      ],
    });

    dbRoom = await prisma.roomSession.findFirst({ where: { tournamentId: t.id } });
    expect(dbRoom?.confirmationStatus).toBe("CONFIRMED");
    expect(dbRoom?.matchId).toBe(match.id);
    expect(dbRoom?.rosterLockedAt).not.toBeNull();
    expect(Array.isArray(dbRoom?.lockedRaceRoster)).toBe(true);
    expect((dbRoom?.lockedRaceRoster as unknown[]).length).toBe(2);
  });

  it("syncs multi-Uma Mejichan trainer rosters without collision and confirms configurable scores", async () => {
    const t = await prisma.tournament.create({
      data: {
        name: "Sync Roster & Custom Rules Integration",
        scoringRules: {
          version: 1,
          pointsByRank: [15, 10, 5, 2],
          defaultPoints: 0,
          dnfPoints: 0,
          dqPoints: 0,
        },
      },
    });
    cleanupTournamentIds.push(t.id);

    const group = await prisma.group.create({
      data: { tournamentId: t.id, name: "Finals", order: 1 },
    });
    const match = await prisma.match.create({
      data: { groupId: group.id, matchNumber: 1, title: "Grand Final" },
    });

    const synced = await syncRoomRosterToMatchParticipants({
      tournamentId: t.id,
      matchId: match.id,
      participants: [
        {
          viewerId: 50001,
          name: "CoachMulti",
          joinType: 1,
          isSpectator: false,
          trainedCharas: [
            { trainedCharaId: 9001, cardId: 100101, name: "Special Week", runningStyle: 2, skills: [] },
            { trainedCharaId: 9002, cardId: 100201, name: "Silence Suzuka", runningStyle: 1, skills: [] },
            { trainedCharaId: 9003, cardId: 100601, name: "Oguri Cap", runningStyle: 3, skills: [] },
          ],
        },
        {
          viewerId: 50002,
          name: "CamBot",
          joinType: 2,
          isSpectator: true,
          trainedCharas: [],
        },
      ],
    });

    expect(synced.syncedCount).toBe(3);
    expect(synced.participantIds).toHaveLength(3);

    const official = await confirmOfficialResultInDb({
      tournamentId: t.id,
      matchId: match.id,
      order: [...synced.participantIds].reverse(),
      origin: "manual",
      actor: "op-sync-test",
    });

    expect(official.ok).toBe(true);
    if (official.ok) {
      expect(official.result.placements.map((p) => p.points)).toEqual([15, 10, 5]);
    }
  });
});
