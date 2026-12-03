import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRaceSnapshot, raceSessionStore } from "@/lib/race-engine/sessionStore";
import { getLatestOfficialResult } from "@/lib/race-engine/repository";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tournamentId: string }> },
) {
  try {
    const { tournamentId } = await params;
    const queryMatchId = req.nextUrl.searchParams.get("matchId");

    let matchId = queryMatchId ?? raceSessionStore.getRuntimeMeta(tournamentId).matchId;
    if (!matchId) {
      const overlay = await prisma.overlaySettings.findUnique({
        where: { tournamentId },
        select: { currentMatchId: true },
      });
      matchId = overlay?.currentMatchId ?? null;
    }

    const snapshot = await getRaceSnapshot(tournamentId, matchId);
    const officialResult = matchId ? await getLatestOfficialResult(matchId) : null;
    const corrections = matchId
      ? await prisma.placementCorrection.findMany({
          where: { matchId },
          orderBy: { toVersion: "desc" },
          take: 20,
        })
      : [];

    return NextResponse.json({
      success: true,
      data: {
        tournamentId,
        matchId,
        ...snapshot,
        officialResult,
        corrections,
      },
    });
  } catch (error) {
    console.error("Error reading race snapshot:", error);
    return NextResponse.json(
      { success: false, error: "Failed to read race state" },
      { status: 500 },
    );
  }
}
