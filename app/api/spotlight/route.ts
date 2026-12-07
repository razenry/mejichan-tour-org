import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SpotlightConfigCreateSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertTournamentAccess, requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const spotlightConfigInclude = {
  entries: {
    orderBy: { displayOrder: "asc" as const },
    include: {
      character: true,
      outfit: {
        include: {
          trainerPlayer: {
            include: {
              teamMembers: {
                include: { team: true },
              },
            },
          },
          outfitSkills: {
            orderBy: { displayOrder: "asc" as const },
            include: {
              skill: true,
            },
          },
        },
      },
      player: {
        include: {
          teamMembers: {
            include: { team: true },
          },
        },
      },
      skills: {
        orderBy: { displayOrder: "asc" as const },
        include: {
          skill: true,
        },
      },
    },
  },
};

export async function GET(req: NextRequest) {
  try {
    const tournamentId = req.nextUrl.searchParams.get("tournamentId");
    if (tournamentId) {
      const access = await assertTournamentAccess(req, tournamentId);
      if (!access.ok) return access.response;
    } else {
      const auth = await requireUser(req);
      if (!auth.ok) return auth.response;
      const configs = await prisma.spotlightConfiguration.findMany({
        where:
          auth.user.role === "SUPER_ADMIN"
            ? undefined
            : { tournament: { ownerId: auth.user.id } },
        orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
        include: spotlightConfigInclude,
      });
      return NextResponse.json({ success: true, data: configs });
    }
    const configs = await prisma.spotlightConfiguration.findMany({
      where: { tournamentId },
      orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
      include: spotlightConfigInclude,
    });

    return NextResponse.json({ success: true, data: configs });
  } catch (error) {
    console.error("Error fetching spotlight configs:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load spotlight configurations" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = SpotlightConfigCreateSchema.parse(body);

    const access = await assertTournamentAccess(req, validated.tournamentId);
    if (!access.ok) return access.response;

    const existingCount = await prisma.spotlightConfiguration.count({
      where: { tournamentId: validated.tournamentId },
    });

    const created = await prisma.$transaction(async (tx) => {
      const cfg = await tx.spotlightConfiguration.create({
        data: {
          tournamentId: validated.tournamentId,
          name: validated.name.trim(),
          description: validated.description?.trim() || null,
          presentationMode: validated.presentationMode,
          displayDurationSec: validated.displayDurationSec,
          autoAdvance: validated.autoAdvance,
          loop: validated.loop,
          isActive: existingCount === 0,
          status: "draft",
        },
        include: spotlightConfigInclude,
      });

      if (existingCount === 0) {
        await tx.overlaySettings.updateMany({
          where: { tournamentId: validated.tournamentId },
          data: { activeSpotlightConfigId: cfg.id },
        });
      }

      return cfg;
    });

    realtimeHub.broadcast(validated.tournamentId, "spotlight_updated", {
      configId: created.id,
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to create spotlight configuration";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
