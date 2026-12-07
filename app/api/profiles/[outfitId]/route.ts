import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { UmaProfileUpdateSchema } from "@/lib/validations";
import { computeProfileCompleteness, umaProfileInclude } from "@/app/api/profiles/route";
import { realtimeHub } from "@/lib/events";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ outfitId: string }> }
) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  try {
    const { outfitId } = await params;
    const profile = await prisma.umaOutfit.findUnique({
      where: { id: outfitId },
      include: umaProfileInclude,
    });
    if (!profile) {
      return NextResponse.json({ success: false, error: "Uma profile not found" }, { status: 404 });
    }
    return NextResponse.json({
      success: true,
      data: { ...profile, completeness: computeProfileCompleteness(profile) },
    });
  } catch (error) {
    console.error("Error fetching Uma profile:", error);
    return NextResponse.json({ success: false, error: "Failed to load Uma profile" }, { status: 500 });
  }
}

/**
 * PUT /api/profiles/[outfitId]
 * Single source of truth editor for an Uma Profile (UmaOutfit):
 * updates canonical runningStyle, description, trainerPlayerId, trainerSubtitle,
 * and OutfitSkill assignments atomically, then broadcasts to any active Spotlight/Overlay.
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ outfitId: string }> }
) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  try {
    const { outfitId } = await params;
    const body = await req.json();
    const validated = UmaProfileUpdateSchema.parse(body);

    const existing = await prisma.umaOutfit.findUnique({ where: { id: outfitId } });
    if (!existing) {
      return NextResponse.json({ success: false, error: "Uma profile not found" }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.umaOutfit.update({
        where: { id: outfitId },
        data: {
          runningStyle:
            validated.runningStyle !== undefined
              ? validated.runningStyle?.trim() || null
              : undefined,
          description:
            validated.description !== undefined
              ? validated.description?.trim() || null
              : undefined,
          trainerPlayerId:
            validated.trainerPlayerId !== undefined
              ? validated.trainerPlayerId || null
              : undefined,
          trainerSubtitle:
            validated.trainerSubtitle !== undefined
              ? validated.trainerSubtitle?.trim() || null
              : undefined,
          umaAptitudes:
            validated.umaAptitudes === undefined
              ? undefined
              : validated.umaAptitudes === null
              ? Prisma.JsonNull
              : (validated.umaAptitudes as Prisma.InputJsonValue),
          umaStats:
            validated.umaStats === undefined
              ? undefined
              : validated.umaStats === null
              ? Prisma.JsonNull
              : (validated.umaStats as Prisma.InputJsonValue),
        },
      });

      if (validated.skills !== undefined) {
        await tx.outfitSkill.deleteMany({ where: { outfitId } });
        if (validated.skills.length > 0) {
          const seen = new Set<string>();
          const uniqueSkills = validated.skills.filter((s) => {
            if (seen.has(s.skillId)) return false;
            seen.add(s.skillId);
            return true;
          });
          await tx.outfitSkill.createMany({
            data: uniqueSkills.map((s, idx) => ({
              outfitId,
              skillId: s.skillId,
              customDescription: s.customDescription?.trim() || null,
              displayOrder: idx,
              isHighlighted: Boolean(s.isHighlighted),
            })),
          });
        }
      }

      return tx.umaOutfit.findUnique({
        where: { id: outfitId },
        include: umaProfileInclude,
      });
    });

    // Notify any tournament whose Spotlight references this Uma Profile
    const referencingConfigs = await prisma.spotlightEntry.findMany({
      where: { outfitId },
      select: { configuration: { select: { tournamentId: true } } },
    });
    const tournamentIds = new Set(referencingConfigs.map((r) => r.configuration.tournamentId));
    for (const tid of tournamentIds) {
      realtimeHub.broadcast(tid, "spotlight_updated", { outfitId });
    }

    return NextResponse.json({
      success: true,
      data: updated
        ? { ...updated, completeness: computeProfileCompleteness(updated) }
        : null,
    });
  } catch (error: unknown) {
    console.error("Error updating Uma profile:", error);
    const message = error instanceof Error ? error.message : "Failed to update Uma profile";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
