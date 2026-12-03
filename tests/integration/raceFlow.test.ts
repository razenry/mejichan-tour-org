import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { realtimeHub } from "@/lib/events";
import { getRaceSnapshot, raceSessionStore } from "@/lib/race-engine/sessionStore";
import { confirmOfficialResultInDb } from "@/lib/race-engine/repository";
import { top3 } from "@/lib/race-engine/placement";
import { SimulatedSession } from "../fixtures/simulator";

const dbUrl = process.env.DATABASE_URL ?? "";
const isLocalTestDb = dbUrl.includes("127.0.0.1:5433") || dbUrl.includes("localhost:5433");

describe.skipIf(!isLocalTestDb)("Full simulated race flow -> DB -> realtime", () => {
  let tournamentId = "";
  let matchId = "";
  let participantIds: string[] = [];

  beforeAll(async () => {
    const t = await prisma.tournament.create({
      data: { name: "Race Flow E2E Cup", status: "Live" },
    });
    tournamentId = t.id;
    const group = await prisma.group.create({
      data: { tournamentId, name: "Finals", order: 1 },
    });
    const match = await prisma.match.create({
      data: { groupId: group.id, matchNumber: 1, trackName: "Tokyo", distance: 2400 },
    });
    matchId = match.id;
    const team = await prisma.team.create({
      data: { tournamentId, name: "Team Beta", color: "#3B82F6", order: 1 },
    });

    for (let i = 1; i <= 4; i++) {
      const player = await prisma.player.create({ data: { name: `Runner ${i}` } });
      const mp = await prisma.matchParticipant.create({
        data: { matchId, teamId: team.id, playerId: player.id, order: i - 1, gateNumber: i },
      });
      participantIds.push(mp.id);
    }
  });

  afterAll(async () => {
    raceSessionStore.clear(tournamentId);
    if (tournamentId) {
      await prisma.tournament.delete({ where: { id: tournamentId } });
    }
    await prisma.$disconnect();
  });

  it("drives RaceSession -> provisional Top 3 -> official confirmation without persisting raw frames", async () => {
    const receivedEvents: string[] = [];
    const off = realtimeHub.subscribe(tournamentId, (e) => receivedEvents.push(e.type));

    const sim = new SimulatedSession("e2e-session-1", "e2e-race-1");
    await raceSessionStore.ingestTelemetry(tournamentId, sim.heartbeat(), { matchId });
    await raceSessionStore.ingestTelemetry(tournamentId, sim.raceDetected([1, 2, 3, 4]), { matchId });

    // Save confirmed identity mappings
    for (let i = 0; i < 4; i++) {
      await prisma.gameIdentityMapping.create({
        data: {
          tournamentId,
          matchId,
          raceSessionId: raceSessionStore.getRuntimeMeta(tournamentId).dbSessionId,
          participantId: participantIds[i],
          gate: i + 1,
          detectedCharaName: `Uma ${i + 1}`,
          confirmed: true,
          confirmedBy: "operator",
          confirmedAt: new Date(),
        },
      });
    }

    await raceSessionStore.dispatch(
      tournamentId,
      { type: "operator_confirm_mapping", atMs: Date.now() },
      { matchId },
    );

    // Send frames + skill + finishes (gate 3 wins, then 1, 4, 2)
    await raceSessionStore.ingestTelemetry(
      tournamentId,
      sim.frame([
        { gate: 1, distance: 100, curOrder: 2 },
        { gate: 2, distance: 80, curOrder: 4 },
        { gate: 3, distance: 120, curOrder: 1 },
        { gate: 4, distance: 90, curOrder: 3 },
      ]),
    );
    await raceSessionStore.ingestTelemetry(tournamentId, sim.skill(3, 1001));
    await raceSessionStore.ingestTelemetry(tournamentId, sim.finished(3, 1));
    await raceSessionStore.ingestTelemetry(tournamentId, sim.finished(1, 2));
    await raceSessionStore.ingestTelemetry(tournamentId, sim.finished(4, 3));
    await raceSessionStore.ingestTelemetry(tournamentId, sim.finished(2, 4));
    await raceSessionStore.ingestTelemetry(tournamentId, sim.ended([3, 1, 4, 2]));

    off();

    const snap = await getRaceSnapshot(tournamentId, matchId);
    expect(snap.state.status).toBe("COMPLETED");
    expect(snap.state.simulated).toBe(true);
    expect(snap.provisional).not.toBeNull();
    expect(top3(snap.provisional!).map((p) => p.gate)).toEqual([3, 1, 4]);

    // Map provisional gates -> participantIds and confirm official result
    const byGate = new Map(snap.mappings.map((m) => [m.gate, m.participantId]));
    const orderedParticipants = snap.provisional!.placements.map((p) => byGate.get(p.gate)!);

    const official = await confirmOfficialResultInDb({
      tournamentId,
      matchId,
      order: orderedParticipants,
      origin: "telemetry_confirmed",
      actor: "operator",
    });
    expect(official.ok).toBe(true);
    if (!official.ok) return;
    expect(official.result.placements.map((p) => p.participantId)).toEqual([
      participantIds[2],
      participantIds[0],
      participantIds[3],
      participantIds[1],
    ]);

    // Verify DB RaceEvent contains meaningful events and NO raw frames
    const dbSessionId = raceSessionStore.getRuntimeMeta(tournamentId).dbSessionId!;
    const dbEvents = await prisma.raceEvent.findMany({ where: { raceSessionId: dbSessionId } });
    expect(dbEvents.length).toBeGreaterThanOrEqual(6);
    expect(dbEvents.some((e) => e.kind === "race_completed")).toBe(true);
    expect(dbEvents.some((e) => e.kind === "frame")).toBe(false);
    expect(receivedEvents).toContain("race_state_updated");
  });
});
