import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PlayerSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query")?.trim();

    const players = await prisma.player.findMany({
      where: query
        ? {
            name: { contains: query, mode: "insensitive" },
          }
        : undefined,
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

    // Create player and attach to team
    const player = await prisma.player.create({
      data: {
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
