import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { generateRaceResultPdf } from "@/lib/pdf/raceResultPdf";
import { Prisma } from "@prisma/client";

const cleanupIds: string[] = [];

afterAll(async () => {
  for (const id of cleanupIds) {
    await prisma.tournament.delete({ where: { id } }).catch(() => {});
  }
  await prisma.$disconnect();
});

describe("PostgreSQL Integration — Manual Race Result Recording Archive & PDF Documentation", () => {
  it("stores manual race archive with up to 18 participants without mutating Match status or OfficialMatchResult", async () => {
    const t = await prisma.tournament.create({
      data: { name: "Manual Archive Integration Cup" },
    });
    cleanupIds.push(t.id);

    const group = await prisma.group.create({
      data: { tournamentId: t.id, name: "Group M", order: 1 },
    });
    const match = await prisma.match.create({
      data: {
        groupId: group.id,
        matchNumber: 3,
        title: "Match 3 Exhibition",
        status: "Upcoming",
        trackName: "Nakayama",
        distance: 2000,
      },
    });

    const entries = Array.from({ length: 18 }, (_, i) => ({
      participantNumber: i + 1,
      gate: i + 1,
      playerName: `Player_${i + 1}`,
      umaName: `Uma_${i + 1}`,
      teamName: `Squad ${((i % 3) + 1)}`,
      finalPosition: 18 - i,
      telemetryRank: i + 1,
      note: i === 17 ? "Official finish #1 confirmed manually" : null,
    }));

    const saved = await prisma.raceResultArchive.create({
      data: {
        tournamentId: t.id,
        matchId: match.id,
        raceNumber: 3,
        raceTitle: match.title,
        trackName: match.trackName,
        raceType: match.raceType,
        distance: match.distance,
        recordedBy: "panitia-1",
        committeeNotes: "Manual audit adjustment at rank #1 vs telemetry.",
        entries: entries as unknown as Prisma.InputJsonValue,
      },
    });

    // Verify match status & official result remain completely untouched
    const reloadedMatch = await prisma.match.findUnique({ where: { id: match.id } });
    const officialResultsCount = await prisma.officialMatchResult.count({
      where: { matchId: match.id },
    });
    expect(reloadedMatch?.status).toBe("Upcoming");
    expect(officialResultsCount).toBe(0);

    // Update archive via PATCH pattern
    const corrected = [...entries].sort((a, b) => a.finalPosition - b.finalPosition);
    const updated = await prisma.raceResultArchive.update({
      where: { id: saved.id },
      data: {
        committeeNotes: "Updated note after steward review.",
        entries: corrected as unknown as Prisma.InputJsonValue,
      },
    });

    // Generate PDF directly from persisted DB record
    const pdfBytes = await generateRaceResultPdf({
      id: updated.id,
      tournamentName: t.name,
      raceNumber: updated.raceNumber,
      raceTitle: updated.raceTitle,
      trackName: updated.trackName,
      raceType: updated.raceType,
      distance: updated.distance,
      weather: updated.weather,
      trackCondition: updated.trackCondition,
      raceDate: updated.raceDate,
      recordedBy: updated.recordedBy,
      committeeNotes: updated.committeeNotes,
      entries: corrected,
      createdAt: updated.createdAt,
    });

    expect(pdfBytes.byteLength).toBeGreaterThan(2000);
    expect(Buffer.from(pdfBytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");
  });
});
