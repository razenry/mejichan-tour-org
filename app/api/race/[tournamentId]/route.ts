import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRaceSnapshot, raceSessionStore } from "@/lib/race-engine/sessionStore";
import { getLatestOfficialResult } from "@/lib/race-engine/repository";
import { normalizeScoringRules } from "@/lib/race-engine/results";
import {
  deriveOperatorWorkflow,
  type PresentationMode,
  type PreRaceBigThreeState,
} from "@/lib/race-engine/presentation";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tournamentId: string }> },
) {
  try {
    const { tournamentId } = await params;
    const queryMatchId = req.nextUrl.searchParams.get("matchId");

    const [tournament, overlay] = await Promise.all([
      prisma.tournament.findUnique({
        where: { id: tournamentId },
        select: { id: true, name: true, scoringRules: true },
      }),
      prisma.overlaySettings.findUnique({
        where: { tournamentId },
        select: {
          currentMatchId: true,
          overlayMode: true,
          preRaceBigThree: true,
          idleAnnouncement: true,
          idleShowStandings: true,
        },
      }),
    ]);

    let matchId = queryMatchId ?? raceSessionStore.getRuntimeMeta(tournamentId).matchId;
    if (!matchId) {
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

    const presentationMode = (overlay?.overlayMode ?? "idle") as PresentationMode;
    const preRaceBigThree = (overlay?.preRaceBigThree ?? null) as PreRaceBigThreeState | null;
    const scoringRules = normalizeScoringRules(tournament?.scoringRules);
    const workflow = deriveOperatorWorkflow({
      gameState: snapshot.state,
      presentationMode,
      hasOfficialResult: Boolean(officialResult),
      hasPreRaceBigThree: Boolean(preRaceBigThree && preRaceBigThree.entries?.length > 0),
    });

    return NextResponse.json({
      success: true,
      data: {
        tournamentId,
        matchId,
        ...snapshot,
        officialResult,
        corrections,
        scoringRules,
        presentationMode,
        preRaceBigThree,
        idleAnnouncement: overlay?.idleAnnouncement ?? null,
        idleShowStandings: overlay?.idleShowStandings ?? true,
        workflow,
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
