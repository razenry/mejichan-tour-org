import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeStandings, type OfficialResult } from "@/lib/race-engine/results";
import { assertOverlayOrUserAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tournamentId: string }> },
) {
  try {
    const { tournamentId } = await params;
    const access = await assertOverlayOrUserAccess(req, tournamentId);
    if (!access.ok) return access.response;

    const tournament = await prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: {
        id: true,
        name: true,
        day: true,
        stage: true,
        status: true,
        teams: { select: { id: true, name: true, shortName: true, color: true, logoUrl: true } },
      },
    });
    if (!tournament) {
      return NextResponse.json({ success: false, error: "Tournament not found" }, { status: 404 });
    }

    const officialRows = await prisma.officialMatchResult.findMany({
      where: { tournamentId },
      orderBy: [{ matchId: "asc" }, { version: "desc" }],
      include: {
        placements: { orderBy: { rank: "asc" } },
      },
    });

    const participants = await prisma.matchParticipant.findMany({
      where: { match: { group: { tournamentId } } },
      select: {
        id: true,
        playerId: true,
        teamId: true,
        player: { select: { id: true, name: true } },
        team: { select: { id: true, name: true, shortName: true, color: true } },
      },
    });

    const participantMeta = new Map(participants.map((p) => [p.id, p]));

    const domainResults: OfficialResult[] = officialRows.map((row) => ({
      matchId: row.matchId,
      version: row.version,
      status: "OFFICIAL",
      origin: row.origin === "telemetry_confirmed" ? "telemetry_confirmed" : "manual",
      confirmedBy: row.confirmedBy,
      confirmedAtMs: row.confirmedAt.getTime(),
      placements: row.placements.map((p) => ({
        participantId: p.participantId,
        rank: p.rank,
        points: p.points,
      })),
    }));

    const teamStandingsRaw = computeStandings(
      domainResults,
      (pid) => participantMeta.get(pid)?.teamId ?? pid,
    );
    const playerStandingsRaw = computeStandings(
      domainResults,
      (pid) => {
        const meta = participantMeta.get(pid);
        return meta?.player.name.trim().toLowerCase() || meta?.playerId || pid;
      },
    );

    const teamById = new Map(tournament.teams.map((t) => [t.id, t]));
    const playerByKey = new Map<string, (typeof participants)[number]>();
    for (const p of participants) {
      const k = p.player.name.trim().toLowerCase();
      if (k && !playerByKey.has(k)) playerByKey.set(k, p);
      playerByKey.set(p.playerId, p);
    }

    const teamStandings = teamStandingsRaw.map((row) => ({
      ...row,
      team: teamById.get(row.entityId) ?? null,
    }));

    const playerStandings = playerStandingsRaw.map((row) => {
      const meta = playerByKey.get(row.entityId);
      return {
        ...row,
        playerName: meta?.player.name ?? row.entityId,
        team: meta?.team ?? null,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        tournament,
        teamStandings,
        playerStandings,
        officialMatchesCount: new Set(domainResults.map((r) => r.matchId)).size,
      },
    });
  } catch (error) {
    console.error("Error computing tournament standings:", error);
    return NextResponse.json(
      { success: false, error: "Failed to compute standings" },
      { status: 500 },
    );
  }
}
