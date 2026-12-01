import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { TeamSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const tournamentId = searchParams.get("tournamentId");

    const teams = await prisma.team.findMany({
      where: tournamentId ? { tournamentId } : undefined,
      orderBy: { order: "asc" },
      include: {
        members: {
          orderBy: { order: "asc" },
          include: {
            player: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, data: teams });
  } catch (error) {
    console.error("Error fetching teams:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch teams" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = TeamSchema.parse(body);

    const team = await prisma.team.create({
      data: {
        tournamentId: validated.tournamentId,
        name: validated.name,
        shortName: validated.shortName ?? null,
        color: validated.color,
        logoUrl: validated.logoUrl ?? null,
        order: validated.order,
      },
      include: {
        members: {
          include: { player: true },
        },
      },
    });

    realtimeHub.broadcast(validated.tournamentId, "team_created", team);

    return NextResponse.json({ success: true, data: team }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Error creating team";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
