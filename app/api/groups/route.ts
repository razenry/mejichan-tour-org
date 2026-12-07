import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { GroupSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertTournamentAccess } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = GroupSchema.parse(body);

    const access = await assertTournamentAccess(req, validated.tournamentId);
    if (!access.ok) return access.response;

    const group = await prisma.group.create({
      data: {
        tournamentId: validated.tournamentId,
        name: validated.name,
        order: validated.order,
      },
      include: {
        matches: true,
      },
    });

    realtimeHub.broadcast(validated.tournamentId, "group_created", group);

    return NextResponse.json({ success: true, data: group }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Error creating group";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

