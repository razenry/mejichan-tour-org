import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRaceSnapshot, raceSessionStore } from "@/lib/race-engine/sessionStore";
import { getLatestOfficialResult } from "@/lib/race-engine/repository";
import { normalizeScoringRules } from "@/lib/race-engine/results";
import type { RoomParticipant } from "@/lib/telemetry/schema";
import {
  deriveOperatorWorkflow,
  type PresentationMode,
  type PreRaceBigThreeState,
} from "@/lib/race-engine/presentation";
import { assertTournamentAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tournamentId: string }> },
) {
  try {
    const { tournamentId } = await params;
    const access = await assertTournamentAccess(req, tournamentId);
    if (!access.ok) return access.response;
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
          focusedUmaKey: true,
          focusedResultRank: true,
          bigThreeRevealStep: true,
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
    const [officialResult, corrections, archives] = await Promise.all([
      matchId ? getLatestOfficialResult(matchId) : Promise.resolve(null),
      matchId
        ? prisma.placementCorrection.findMany({
            where: { matchId },
            orderBy: { toVersion: "desc" },
            take: 20,
          })
        : Promise.resolve([]),
      prisma.raceResultArchive.findMany({
        where: matchId ? { matchId } : { tournamentId },
        orderBy: [{ raceDate: "desc" }, { createdAt: "desc" }],
        take: 20,
      }),
    ]);

    // Hydrate latest confirmed RoomSession from Postgres when in-memory room cleared
    // (e.g., operator left lobby screen or server restarted) so Race Control can still
    // display the confirmed Mejichan roster and pick Pre-Race Big Three.
    let persistedConfirmedRoom: {
      roomId: string;
      roomName: string | null;
      entryNum: number | null;
      currentEntryNum: number | null;
      raceInstanceId: number | null;
      isLocalSpectator: boolean;
      associatedMatchId: string | null;
      confirmedBy: string | null;
      confirmedAtMs: number | null;
      rosterLocked: boolean;
      participants: RoomParticipant[];
    } | null = null;

    if (!snapshot.state.room || (matchId && snapshot.state.room.associatedMatchId && snapshot.state.room.associatedMatchId !== matchId)) {
      const dbRoom = await prisma.roomSession.findFirst({
        where: {
          tournamentId,
          confirmedAt: { not: null },
          confirmationStatus: { not: "CANCELLED" },
          ...(matchId ? { matchId } : {}),
        },
        orderBy: [{ confirmedAt: "desc" }, { updatedAt: "desc" }],
      });
      if (dbRoom) {
        const rawRoster = (dbRoom.lockedRaceRoster ?? dbRoom.rosterSnapshot) as unknown;
        const participants = Array.isArray(rawRoster) ? (rawRoster as RoomParticipant[]) : [];
        if (participants.length > 0) {
          persistedConfirmedRoom = {
            roomId: dbRoom.roomId,
            roomName: dbRoom.roomName,
            entryNum: dbRoom.entryNum,
            currentEntryNum: dbRoom.currentEntryNum,
            raceInstanceId: dbRoom.raceInstanceId,
            isLocalSpectator: dbRoom.spectatorDetected,
            associatedMatchId: dbRoom.matchId,
            confirmedBy: dbRoom.confirmedBy,
            confirmedAtMs: dbRoom.confirmedAt ? dbRoom.confirmedAt.getTime() : null,
            rosterLocked: Boolean(dbRoom.rosterLockedAt),
            participants,
          };
        }
      }
    }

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
        persistedConfirmedRoom,
        officialResult,
        corrections,
        archives,
        scoringRules,
        presentationMode,
        preRaceBigThree,
        focusedUmaKey: overlay?.focusedUmaKey ?? null,
        focusedResultRank: overlay?.focusedResultRank ?? null,
        bigThreeRevealStep: overlay?.bigThreeRevealStep ?? null,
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
