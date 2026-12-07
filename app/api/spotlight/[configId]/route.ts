import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SpotlightConfigUpdateSchema } from "@/lib/validations";
import { spotlightConfigInclude } from "@/app/api/spotlight/route";
import { realtimeHub } from "@/lib/events";
import { assertSpotlightAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ configId: string }> }
) {
  try {
    const { configId } = await params;
    const access = await assertSpotlightAccess(req, configId);
    if (!access.ok) return access.response;
    const cfg = await prisma.spotlightConfiguration.findUnique({
      where: { id: configId },
      include: spotlightConfigInclude,
    });
    if (!cfg) {
      return NextResponse.json(
        { success: false, error: "Spotlight configuration not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: cfg });
  } catch (error) {
    console.error("Error fetching spotlight config:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch spotlight configuration" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ configId: string }> }
) {
  try {
    const { configId } = await params;
    const access = await assertSpotlightAccess(req, configId);
    if (!access.ok) return access.response;

    const body = await req.json();
    const validated = SpotlightConfigUpdateSchema.parse(body);

    const existing = await prisma.spotlightConfiguration.findUnique({
      where: { id: configId },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Spotlight configuration not found" },
        { status: 404 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (validated.isActive === true) {
        await tx.spotlightConfiguration.updateMany({
          where: { tournamentId: existing.tournamentId, NOT: { id: configId } },
          data: { isActive: false },
        });
        await tx.overlaySettings.updateMany({
          where: { tournamentId: existing.tournamentId },
          data: { activeSpotlightConfigId: configId },
        });
      }

      // If publishing configuration, also publish all draft entries in it so OBS displays them cleanly
      if (validated.status === "published") {
        await tx.spotlightEntry.updateMany({
          where: { configurationId: configId },
          data: { status: "published" },
        });
      }

      return tx.spotlightConfiguration.update({
        where: { id: configId },
        data: {
          name: validated.name !== undefined ? validated.name.trim() : undefined,
          description:
            validated.description !== undefined ? validated.description?.trim() || null : undefined,
          presentationMode: validated.presentationMode,
          status: validated.status,
          isActive: validated.isActive,
          autoAdvance: validated.autoAdvance,
          displayDurationSec: validated.displayDurationSec,
          loop: validated.loop,
          activeEntryIndex: validated.activeEntryIndex,
          isPaused: validated.isPaused,
          showTeam: validated.showTeam,
          showRunningStyle: validated.showRunningStyle,
          showSkills: validated.showSkills,
          showTrainerSubtitle: validated.showTrainerSubtitle,
          showDescription: validated.showDescription,
        },
        include: spotlightConfigInclude,
      });
    });

    realtimeHub.broadcast(existing.tournamentId, "spotlight_updated", {
      configId: updated.id,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to update spotlight configuration";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ configId: string }> }
) {
  try {
    const { configId } = await params;
    const access = await assertSpotlightAccess(req, configId);
    if (!access.ok) return access.response;
    const existing = await prisma.spotlightConfiguration.findUnique({
      where: { id: configId },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Spotlight configuration not found" },
        { status: 404 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.spotlightConfiguration.delete({ where: { id: configId } });
      await tx.overlaySettings.updateMany({
        where: { activeSpotlightConfigId: configId },
        data: { activeSpotlightConfigId: null },
      });
    });

    realtimeHub.broadcast(existing.tournamentId, "spotlight_deleted", { configId });
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to delete spotlight configuration";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
