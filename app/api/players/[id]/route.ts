import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PlayerSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertPlayerAccess, assertTeamAccess } from "@/lib/auth";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const pAccess = await assertPlayerAccess(req, id);
    if (!pAccess.ok) return pAccess.response;

    const body = await req.json();
    const validated = PlayerSchema.partial().parse(body);

    // Reassign team if teamId is provided
    if (validated.teamId) {
      const tAccess = await assertTeamAccess(req, validated.teamId);
      if (!tAccess.ok) return tAccess.response;

      const targetTeam = await prisma.team.findUnique({
        where: { id: validated.teamId },
        include: { members: true, tournament: true },
      });
      if (!targetTeam) {
        return NextResponse.json({ success: false, error: "Target team not found" }, { status: 404 });
      }
      const alreadyOnTarget = targetTeam.members.some((m) => m.playerId === id);
      const maxPlayersPerTeam = Math.min(targetTeam.tournament.maxPlayersPerTeam ?? 18, 18);
      if (!alreadyOnTarget && targetTeam.members.length >= maxPlayersPerTeam) {
        return NextResponse.json(
          {
            success: false,
            error: `Team "${targetTeam.name}" has reached the maximum of ${maxPlayersPerTeam} players.`,
          },
          { status: 400 }
        );
      }

      await prisma.$transaction(async (tx) => {
        await tx.teamMember.deleteMany({
          where: { playerId: id },
        });
        await tx.teamMember.create({
          data: {
            playerId: id,
            teamId: validated.teamId!,
            order: targetTeam.members.length,
          },
        });
      });
    }

    const player = await prisma.player.update({
      where: { id },
      data: {
        name: validated.name !== undefined ? validated.name.trim() : undefined,
      },
      include: {
        teamMembers: {
          include: { team: true },
        },
      },
    });

    const tournamentId = player.teamMembers[0]?.team.tournamentId;
    if (tournamentId) {
      realtimeHub.broadcast(tournamentId, "player_updated", player);
    }

    return NextResponse.json({ success: true, data: player });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Error updating player";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const pAccess = await assertPlayerAccess(req, id);
    if (!pAccess.ok) return pAccess.response;

    const player = await prisma.player.findUnique({
      where: { id },
      include: {
        teamMembers: {
          include: { team: true },
        },
      },
    });

    if (!player) {
      return NextResponse.json({ success: false, error: "Player not found" }, { status: 404 });
    }

    const tournamentId = player.teamMembers[0]?.team.tournamentId;

    await prisma.player.delete({
      where: { id },
    });

    if (tournamentId) {
      realtimeHub.broadcast(tournamentId, "player_deleted", { id });
    }

    return NextResponse.json({ success: true, message: "Player deleted" });
  } catch (error) {
    console.error("Error deleting player:", error);
    return NextResponse.json({ success: false, error: "Failed to delete player" }, { status: 500 });
  }
}
