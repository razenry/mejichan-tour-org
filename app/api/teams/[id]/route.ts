import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { TeamUpdateSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertTeamAccess } from "@/lib/auth";
import { validateSafeImageUrl } from "@/lib/security/uploadValidation";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const access = await assertTeamAccess(req, id);
    if (!access.ok) return access.response;

    const body = await req.json();
    const validated = TeamUpdateSchema.parse(body);

    let safeLogoUrl: string | null | undefined = undefined;
    if (validated.logoUrl !== undefined) {
      const check = validateSafeImageUrl(validated.logoUrl);
      if (!check.ok) {
        return NextResponse.json({ success: false, error: check.error }, { status: 400 });
      }
      safeLogoUrl = check.value;
    }

    const team = await prisma.team.update({
      where: { id },
      data: {
        name: validated.name,
        shortName: validated.shortName,
        color: validated.color,
        logoUrl: safeLogoUrl,
        order: validated.order,
      },
      include: {
        members: {
          include: { player: true },
        },
      },
    });

    realtimeHub.broadcast(team.tournamentId, "team_updated", team);

    return NextResponse.json({ success: true, data: team });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Error updating team";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const access = await assertTeamAccess(req, id);
    if (!access.ok) return access.response;

    const team = await prisma.team.findUnique({
      where: { id },
    });
    if (!team) {
      return NextResponse.json({ success: false, error: "Team not found" }, { status: 404 });
    }

    await prisma.team.delete({
      where: { id },
    });

    realtimeHub.broadcast(team.tournamentId, "team_deleted", { id });

    return NextResponse.json({ success: true, message: "Team deleted" });
  } catch (error) {
    console.error("Error deleting team:", error);
    return NextResponse.json({ success: false, error: "Failed to delete team" }, { status: 500 });
  }
}
