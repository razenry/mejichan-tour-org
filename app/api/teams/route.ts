import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { TeamSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertTournamentAccess, requireUser } from "@/lib/auth";
import { validateSafeImageUrl } from "@/lib/security/uploadValidation";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const tournamentId = searchParams.get("tournamentId");

    if (tournamentId) {
      const access = await assertTournamentAccess(req, tournamentId);
      if (!access.ok) return access.response;
    } else {
      const auth = await requireUser(req);
      if (!auth.ok) return auth.response;
      const teams = await prisma.team.findMany({
        where:
          auth.user.role === "SUPER_ADMIN"
            ? undefined
            : { tournament: { ownerId: auth.user.id } },
        orderBy: { order: "asc" },
        include: {
          members: {
            orderBy: { order: "asc" },
            include: { player: true },
          },
        },
      });
      return NextResponse.json({ success: true, data: teams });
    }

    const teams = await prisma.team.findMany({
      where: { tournamentId },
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

    const access = await assertTournamentAccess(req, validated.tournamentId);
    if (!access.ok) return access.response;

    const logoCheck = validateSafeImageUrl(validated.logoUrl);
    if (!logoCheck.ok) {
      return NextResponse.json({ success: false, error: logoCheck.error }, { status: 400 });
    }

    const team = await prisma.team.create({
      data: {
        tournamentId: validated.tournamentId,
        name: validated.name,
        shortName: validated.shortName ?? null,
        color: validated.color,
        logoUrl: logoCheck.value,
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
