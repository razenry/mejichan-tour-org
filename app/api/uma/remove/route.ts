import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { realtimeHub } from "@/lib/events";
import { assertTournamentAccess } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { memberUmaId, participantId, matchId, removeParticipant } = body as {
      memberUmaId?: string;
      participantId?: string;
      matchId?: string;
      removeParticipant?: boolean;
    };

    if (!memberUmaId && !participantId) {
      return NextResponse.json(
        { success: false, error: "memberUmaId or participantId is required" },
        { status: 400 }
      );
    }

    const memberUma = memberUmaId
      ? await prisma.memberUma.findUnique({
          where: { id: memberUmaId },
          include: { match: { include: { group: true } } },
        })
      : await prisma.memberUma.findUnique({
          where: { participantId: participantId! },
          include: { match: { include: { group: true } } },
        });

    if (!memberUma) {
      if (removeParticipant && participantId) {
        const participant = await prisma.matchParticipant.findUnique({
          where: { id: participantId },
          include: { match: { include: { group: true } } },
        });
        if (!participant) {
          return NextResponse.json(
            { success: false, error: "Participant not found" },
            { status: 404 }
          );
        }
        const pAccess = await assertTournamentAccess(req, participant.match.group.tournamentId);
        if (!pAccess.ok) return pAccess.response;
        await prisma.matchParticipant.delete({ where: { id: participantId } });
        realtimeHub.broadcast(participant.match.group.tournamentId, "uma_removed", {
          matchId: matchId || participant.matchId,
          participantId,
        });
        return NextResponse.json({ success: true, message: "Participant removed" });
      }
      return NextResponse.json({ success: false, error: "Member Uma not found" }, { status: 404 });
    }

    const tournamentId = memberUma.match.group.tournamentId;
    const access = await assertTournamentAccess(req, tournamentId);
    if (!access.ok) return access.response;

    if (removeParticipant) {
      await prisma.matchParticipant.delete({ where: { id: memberUma.participantId } });
    } else {
      await prisma.memberUma.delete({ where: { id: memberUma.id } });
    }

    realtimeHub.broadcast(tournamentId, "uma_removed", {
      matchId: matchId || memberUma.matchId,
      memberUmaId: memberUma.id,
      participantId: memberUma.participantId,
    });

    return NextResponse.json({ success: true, message: "Uma removed successfully" });
  } catch (error: unknown) {
    console.error("Error removing Uma:", error);
    const message = error instanceof Error ? error.message : "Error removing Uma";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
