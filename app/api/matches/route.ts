import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MatchSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertGroupAccess, assertTournamentAccess, requireUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const tournamentId = searchParams.get("tournamentId");
    const groupId = searchParams.get("groupId");

    const where: Record<string, unknown> = {};
    if (groupId) {
      const access = await assertGroupAccess(req, groupId);
      if (!access.ok) return access.response;
      where.groupId = groupId;
    } else if (tournamentId) {
      const access = await assertTournamentAccess(req, tournamentId);
      if (!access.ok) return access.response;
      where.group = { tournamentId };
    } else {
      const auth = await requireUser(req);
      if (!auth.ok) return auth.response;
      if (auth.user.role !== "SUPER_ADMIN") {
        where.group = { tournament: { ownerId: auth.user.id } };
      }
    }

    const matches = await prisma.match.findMany({
      where,
      orderBy: { matchNumber: "asc" },
      include: {
        group: true,
        participants: {
          orderBy: { order: "asc" },
          include: {
            player: true,
            team: true,
            uma: {
              include: {
                character: true,
                outfit: true,
              },
            },
          },
        },
        matchTeams: {
          orderBy: { order: "asc" },
          include: {
            team: {
              include: {
                members: {
                  orderBy: { order: "asc" },
                  include: { player: true },
                },
              },
            },
          },
        },
        memberUmas: {
          orderBy: { selectionOrder: "asc" },
          include: {
            character: true,
            outfit: true,
            player: true,
          },
        },
        matchResults: {
          orderBy: { rank: "asc" },
          include: {
            player: true,
            character: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, data: matches });
  } catch (error) {
    console.error("Error fetching matches:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch matches" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = MatchSchema.parse(body);

    const access = await assertGroupAccess(req, validated.groupId);
    if (!access.ok) return access.response;

    const group = await prisma.group.findUnique({
      where: { id: validated.groupId },
    });
    if (!group) {
      return NextResponse.json({ success: false, error: "Group not found" }, { status: 404 });
    }

    // Resolve team IDs: use validated.teamIds or automatically link existing tournament teams
    let targetTeamIds = validated.teamIds;
    if (!targetTeamIds || targetTeamIds.length === 0) {
      const tourneyTeams = await prisma.team.findMany({
        where: { tournamentId: group.tournamentId },
        orderBy: { order: "asc" },
        take: 18,
      });
      targetTeamIds = tourneyTeams.map((t) => t.id);
    }

    const match = await prisma.match.create({
      data: {
        groupId: validated.groupId,
        matchNumber: validated.matchNumber,
        title: validated.title || `Match ${validated.matchNumber}`,
        status: validated.status,
        raceType: validated.raceType,
        trackName: validated.trackName,
        distance: validated.distance,
        surface: validated.surface,
        weather: validated.weather,
        trackCondition: validated.trackCondition,
        matchTeams: targetTeamIds.length
          ? {
              create: targetTeamIds.slice(0, 18).map((teamId, index) => ({
                teamId,
                order: index + 1,
              })),
            }
          : undefined,
      },
      include: {
        group: true,
        matchTeams: {
          include: {
            team: {
              include: {
                members: { include: { player: true } },
              },
            },
          },
        },
        participants: {
          include: {
            player: true,
            team: true,
            uma: true,
          },
        },
      },
    });

    realtimeHub.broadcast(group.tournamentId, "match_created", match);

    return NextResponse.json({ success: true, data: match }, { status: 201 });
  } catch (error: unknown) {
    console.error("Error creating match:", error);
    const message = error instanceof Error ? error.message : "Error creating match";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
