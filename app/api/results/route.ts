import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MatchResultSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertMatchAccess } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const matchId = searchParams.get("matchId");

    if (!matchId) {
      return NextResponse.json({ success: false, error: "matchId required" }, { status: 400 });
    }

    const access = await assertMatchAccess(req, matchId);
    if (!access.ok) return access.response;

    const results = await prisma.matchResult.findMany({
      where: { matchId },
      orderBy: { rank: "asc" },
      include: {
        player: {
          include: {
            teamMembers: {
              include: { team: true },
            },
          },
        },
        character: true,
      },
    });

    return NextResponse.json({ success: true, data: results });
  } catch (error) {
    console.error("Error fetching results:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch results" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = MatchResultSchema.parse(body);

    const access = await assertMatchAccess(req, validated.matchId);
    if (!access.ok) return access.response;

    const match = await prisma.match.findUnique({
      where: { id: validated.matchId },
      include: { group: true },
    });

    if (!match) {
      return NextResponse.json({ success: false, error: "Match not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.matchResult.deleteMany({
        where: { matchId: validated.matchId },
      });

      if (validated.results.length > 0) {
        await tx.matchResult.createMany({
          data: validated.results.map((r) => ({
            matchId: validated.matchId,
            playerId: r.playerId,
            characterId: r.characterId || null,
            rank: r.rank,
            points: r.points,
            time: r.time || null,
            categoryStats: r.categoryStats || null,
          })),
        });
      }
    });

    const updatedResults = await prisma.matchResult.findMany({
      where: { matchId: validated.matchId },
      orderBy: { rank: "asc" },
      include: {
        player: true,
        character: true,
      },
    });

    realtimeHub.broadcast(match.group.tournamentId, "results_updated", {
      matchId: validated.matchId,
      results: updatedResults,
    });

    return NextResponse.json({ success: true, data: updatedResults });
  } catch (error: unknown) {
    console.error("Error saving results:", error);
    const message = error instanceof Error ? error.message : "Error saving results";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
