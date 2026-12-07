import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { UpdateGateSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertTournamentAccess } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = UpdateGateSchema.parse(body);

    let targetParticipantId = validated.participantId;
    if (!targetParticipantId && validated.memberUmaId) {
      const mu = await prisma.memberUma.findUnique({
        where: { id: validated.memberUmaId },
      });
      if (!mu) {
        return NextResponse.json({ success: false, error: "Uma selection not found" }, { status: 404 });
      }
      targetParticipantId = mu.participantId;
    }

    if (!targetParticipantId) {
      return NextResponse.json({ success: false, error: "participantId is required" }, { status: 400 });
    }

    const participant = await prisma.matchParticipant.findUnique({
      where: { id: targetParticipantId },
      include: {
        match: { include: { group: true } },
        uma: true,
      },
    });

    if (!participant) {
      return NextResponse.json({ success: false, error: "Participant not found" }, { status: 404 });
    }

    const access = await assertTournamentAccess(req, participant.match.group.tournamentId);
    if (!access.ok) return access.response;

    if (validated.gateNumber != null) {
      const clash = await prisma.matchParticipant.findFirst({
        where: {
          matchId: participant.matchId,
          gateNumber: validated.gateNumber,
          NOT: { id: participant.id },
        },
      });
      if (clash) {
        return NextResponse.json(
          {
            success: false,
            error: `Gate ${validated.gateNumber} is already assigned to another participant in this match.`,
          },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const savedParticipant =
        validated.gateNumber !== undefined
          ? await tx.matchParticipant.update({
              where: { id: participant.id },
              data: { gateNumber: validated.gateNumber ?? null },
              include: { player: true, team: true },
            })
          : await tx.matchParticipant.findUniqueOrThrow({
              where: { id: participant.id },
              include: { player: true, team: true },
            });

      if (participant.uma) {
        await tx.memberUma.update({
          where: { id: participant.uma.id },
          data: {
            gateNumber:
              validated.gateNumber !== undefined ? validated.gateNumber ?? null : undefined,
            runningStyle:
              validated.runningStyle !== undefined
                ? validated.runningStyle || null
                : undefined,
          },
        });
      }

      return savedParticipant;
    });

    realtimeHub.broadcast(participant.match.group.tournamentId, "gate_updated", {
      participantId: updated.id,
      gateNumber: updated.gateNumber,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    console.error("Error updating gate number:", error);
    const message = error instanceof Error ? error.message : "Error updating gate number";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
