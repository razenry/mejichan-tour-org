import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PlayerSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertTeamAccess, requireUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query")?.trim();

    const ownerFilter =
      auth.user.role === "SUPER_ADMIN" ? {} : { ownerId: auth.user.id };

    const players = await prisma.player.findMany({
      where: query
        ? {
            ...ownerFilter,
            name: { contains: query, mode: "insensitive" },
          }
        : ownerFilter,
      orderBy: { name: "asc" },
      include: {
        teamMembers: {
          include: { team: true },
        },
        participants: {
          include: {
            match: true,
            team: true,
            uma: {
              include: { character: true, outfit: true },
            },
          },
        },
      },
    });

    return NextResponse.json({ success: true, data: players });
  } catch (error) {
    console.error("Error fetching players:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch players" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = PlayerSchema.parse(body);

    const access = await assertTeamAccess(req, validated.teamId);
    if (!access.ok) return access.response;

    const team = await prisma.team.findUnique({
      where: { id: validated.teamId },
      include: {
        members: true,
        tournament: true,
      },
    });

    if (!team) {
      return NextResponse.json({ success: false, error: "Team not found" }, { status: 404 });
    }

    const maxPlayersPerTeam = Math.min(team.tournament.maxPlayersPerTeam ?? 18, 18);
    if (team.members.length >= maxPlayersPerTeam) {
      return NextResponse.json(
        {
          success: false,
          error: `Team "${team.name}" has reached the maximum of ${maxPlayersPerTeam} players.`,
        },
        { status: 400 }
      );
    }

    // Create player and attach to team (scoped to tournament owner)
    const player = await prisma.player.create({
      data: {
        ownerId: team.tournament.ownerId ?? access.user.id,
        name: validated.name.trim(),
        teamMembers: {
          create: {
            teamId: validated.teamId,
            order: team.members.length,
          },
        },
      },
      include: {
        teamMembers: {
          include: { team: true },
        },
      },
    });

    realtimeHub.broadcast(team.tournamentId, "player_created", player);

    return NextResponse.json({ success: true, data: player }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Error creating player";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
