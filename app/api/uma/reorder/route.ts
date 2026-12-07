import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ReorderParticipantsSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertMatchAccess } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = ReorderParticipantsSchema.parse(body);

    const access = await assertMatchAccess(req, validated.matchId);
    if (!access.ok) return access.response;

    const match = await prisma.match.findUnique({
      where: { id: validated.matchId },
      include: { group: true },
    });

    if (!match) {
      return NextResponse.json({ success: false, error: "Match not found" }, { status: 404 });
    }

    await prisma.$transaction(
      validated.orders.map((item) =>
        prisma.matchParticipant.update({
          where: { id: item.participantId },
          data: { order: item.order },
        })
      )
    );

    realtimeHub.broadcast(match.group.tournamentId, "uma_reordered", {
      matchId: validated.matchId,
      teamId: validated.teamId,
    });

    return NextResponse.json({ success: true, message: "Participants reordered successfully" });
  } catch (error: unknown) {
    console.error("Error reordering participants:", error);
    const message = error instanceof Error ? error.message : "Error reordering participants";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
