import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MatchUpdateSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertMatchAccess } from "@/lib/auth";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const access = await assertMatchAccess(req, id);
    if (!access.ok) return access.response;

    const body = await req.json();
    const validated = MatchUpdateSchema.parse(body);
    const { teamIds, ...matchData } = validated;

    const match = await prisma.match.findUnique({
      where: { id },
      include: { group: true },
    });

    if (!match) {
      return NextResponse.json({ success: false, error: "Match not found" }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.match.update({
        where: { id },
        data: matchData,
      });

      if (teamIds) {
        await tx.matchTeam.deleteMany({ where: { matchId: id } });
        if (teamIds.length > 0) {
          await tx.matchTeam.createMany({
            data: teamIds.map((teamId, index) => ({
              matchId: id,
              teamId,
              order: index + 1,
            })),
            skipDuplicates: true,
          });
        }
      }

      return saved;
    });

    realtimeHub.broadcast(match.group.tournamentId, "match_updated", {
      matchId: updated.id,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    console.error("Error updating match:", error);
    const message = error instanceof Error ? error.message : "Error updating match";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const access = await assertMatchAccess(req, id);
    if (!access.ok) return access.response;

    const match = await prisma.match.findUnique({
      where: { id },
      include: { group: true },
    });

    if (!match) {
      return NextResponse.json({ success: false, error: "Match not found" }, { status: 404 });
    }

    await prisma.match.delete({ where: { id } });

    realtimeHub.broadcast(match.group.tournamentId, "match_deleted", { id });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Error deleting match:", error);
    const message = error instanceof Error ? error.message : "Error deleting match";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
