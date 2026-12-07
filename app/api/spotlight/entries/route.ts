import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  SpotlightEntryAddSchema,
  SpotlightEntryReorderSchema,
  SpotlightEntryUpdateSchema,
} from "@/lib/validations";
import { getOrFetchCharacterDetail, getCharacterOutfits } from "@/lib/umapyoi";
import { spotlightConfigInclude } from "@/app/api/spotlight/route";
import { realtimeHub } from "@/lib/events";
import { assertSpotlightAccess, assertTournamentAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Add one or multiple Uma character/outfit entries to a Spotlight configuration.
 * Reuses existing UmaCharacter & UmaOutfit catalog records and prevents duplicate outfits.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = SpotlightEntryAddSchema.parse(body);

    const access = await assertSpotlightAccess(req, validated.configurationId);
    if (!access.ok) return access.response;

    const config = await prisma.spotlightConfiguration.findUnique({
      where: { id: validated.configurationId },
      include: { entries: true },
    });
    if (!config) {
      return NextResponse.json(
        { success: false, error: "Spotlight configuration not found" },
        { status: 404 }
      );
    }

    let nextOrder = config.entries.length;
    const addedIds: string[] = [];
    const skippedOutfits: number[] = [];

    for (const item of validated.items) {
      let targetOutfit = null;
      let characterId = "";

      if (item.outfitDbId) {
        const dbOutfit = await prisma.umaOutfit.findUnique({
          where: { id: item.outfitDbId },
        });
        if (!dbOutfit) continue;
        targetOutfit = dbOutfit;
        characterId = dbOutfit.characterId;
      } else if (item.charaId) {
        const character = await getOrFetchCharacterDetail(item.charaId);
        const outfits = await getCharacterOutfits(item.charaId);
        targetOutfit = item.outfitId
          ? outfits.find((o) => o.outfitId === item.outfitId) || outfits[0]
          : outfits[0];
        characterId = character.id;
      }

      if (!targetOutfit || !characterId) continue;

      const duplicate = await prisma.spotlightEntry.findUnique({
        where: {
          configurationId_outfitId: {
            configurationId: config.id,
            outfitId: targetOutfit.id,
          },
        },
      });
      if (duplicate) {
        if (targetOutfit.outfitId) skippedOutfits.push(targetOutfit.outfitId);
        continue;
      }

      const created = await prisma.spotlightEntry.create({
        data: {
          configurationId: config.id,
          characterId,
          outfitId: targetOutfit.id,
          playerId: item.playerId || targetOutfit.trainerPlayerId || null,
          runningStyle: targetOutfit.runningStyle || null,
          status: config.status === "published" ? "published" : "draft",
          displayOrder: nextOrder++,
        },
      });
      addedIds.push(created.id);
    }

    const refreshed = await prisma.spotlightConfiguration.findUnique({
      where: { id: config.id },
      include: spotlightConfigInclude,
    });

    realtimeHub.broadcast(config.tournamentId, "spotlight_updated", {
      configId: config.id,
    });

    return NextResponse.json({
      success: true,
      data: refreshed,
      meta: { addedCount: addedIds.length, skippedDuplicates: skippedOutfits.length },
    });
  } catch (error: unknown) {
    console.error("Error adding spotlight entries:", error);
    const message = error instanceof Error ? error.message : "Failed to add spotlight entries";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

/**
 * Update a Spotlight entry's trainer details, running style, status, and skill assignments
 * atomically in a database transaction. Never mutates the underlying Player/UmaCharacter/UmaOutfit!
 */
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = SpotlightEntryUpdateSchema.parse(body);

    const existing = await prisma.spotlightEntry.findUnique({
      where: { id: validated.entryId },
      include: { configuration: true },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Spotlight entry not found" },
        { status: 404 }
      );
    }

    const access = await assertTournamentAccess(req, existing.configuration.tournamentId);
    if (!access.ok) return access.response;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.spotlightEntry.update({
        where: { id: existing.id },
        data: {
          playerId: validated.playerId !== undefined ? validated.playerId || null : undefined,
          customTrainerName:
            validated.customTrainerName !== undefined
              ? validated.customTrainerName?.trim() || null
              : undefined,
          customTrainerSubtitle:
            validated.customTrainerSubtitle !== undefined
              ? validated.customTrainerSubtitle?.trim() || null
              : undefined,
          customTrainerAvatar:
            validated.customTrainerAvatar !== undefined
              ? validated.customTrainerAvatar || null
              : undefined,
          customDescription:
            validated.customDescription !== undefined
              ? validated.customDescription?.trim() || null
              : undefined,
          runningStyle:
            validated.runningStyle !== undefined
              ? validated.runningStyle?.trim() || null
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
          status: validated.status,
          displayOrder: validated.displayOrder,
        },
      });

      if (validated.skills !== undefined) {
        // Canonical single source of truth: write skill assignments to OutfitSkill on the Uma Profile
        await tx.outfitSkill.deleteMany({
          where: { outfitId: existing.outfitId },
        });
        if (validated.skills.length > 0) {
          const seen = new Set<string>();
          const uniqueSkills = validated.skills.filter((s) => {
            if (seen.has(s.skillId)) return false;
            seen.add(s.skillId);
            return true;
          });
          await tx.outfitSkill.createMany({
            data: uniqueSkills.map((s, idx) => ({
              outfitId: existing.outfitId,
              skillId: s.skillId,
              customDescription: s.customDescription?.trim() || null,
              displayOrder: idx,
              isHighlighted: Boolean(s.isHighlighted),
            })),
          });
        }
      }

      return tx.spotlightConfiguration.findUnique({
        where: { id: existing.configurationId },
        include: spotlightConfigInclude,
      });
    });

    realtimeHub.broadcast(existing.configuration.tournamentId, "spotlight_updated", {
      configId: existing.configurationId,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    console.error("Error updating spotlight entry:", error);
    const message = error instanceof Error ? error.message : "Failed to update spotlight entry";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

/**
 * Reorder Spotlight entries inside a configuration.
 */
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = SpotlightEntryReorderSchema.parse(body);

    const access = await assertSpotlightAccess(req, validated.configurationId);
    if (!access.ok) return access.response;

    const config = await prisma.spotlightConfiguration.findUnique({
      where: { id: validated.configurationId },
    });
    if (!config) {
      return NextResponse.json(
        { success: false, error: "Spotlight configuration not found" },
        { status: 404 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      for (const item of validated.orders) {
        await tx.spotlightEntry.updateMany({
          where: { id: item.entryId, configurationId: config.id },
          data: { displayOrder: item.displayOrder },
        });
      }
      return tx.spotlightConfiguration.findUnique({
        where: { id: config.id },
        include: spotlightConfigInclude,
      });
    });

    realtimeHub.broadcast(config.tournamentId, "spotlight_updated", {
      configId: config.id,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to reorder entries";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

/**
 * Remove a Spotlight entry without deleting the underlying UmaCharacter, UmaOutfit, or Player!
 */
export async function DELETE(req: NextRequest) {
  try {
    const entryId = req.nextUrl.searchParams.get("entryId");
    if (!entryId) {
      return NextResponse.json(
        { success: false, error: "entryId query parameter is required" },
        { status: 400 }
      );
    }

    const existing = await prisma.spotlightEntry.findUnique({
      where: { id: entryId },
      include: { configuration: true },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Spotlight entry not found" },
        { status: 404 }
      );
    }

    const access = await assertTournamentAccess(req, existing.configuration.tournamentId);
    if (!access.ok) return access.response;

    const refreshed = await prisma.$transaction(async (tx) => {
      await tx.spotlightEntry.delete({ where: { id: entryId } });

      // Re-index remaining entries cleanly and clamp activeEntryIndex so OBS never goes out of bounds
      const remaining = await tx.spotlightEntry.findMany({
        where: { configurationId: existing.configurationId },
        orderBy: { displayOrder: "asc" },
        select: { id: true },
      });

      for (let i = 0; i < remaining.length; i++) {
        await tx.spotlightEntry.update({
          where: { id: remaining[i].id },
          data: { displayOrder: i },
        });
      }

      const clampedIndex = Math.max(
        0,
        Math.min(existing.configuration.activeEntryIndex, Math.max(0, remaining.length - 1))
      );

      if (clampedIndex !== existing.configuration.activeEntryIndex) {
        await tx.spotlightConfiguration.update({
          where: { id: existing.configurationId },
          data: { activeEntryIndex: clampedIndex },
        });
      }

      return tx.spotlightConfiguration.findUnique({
        where: { id: existing.configurationId },
        include: spotlightConfigInclude,
      });
    });

    realtimeHub.broadcast(existing.configuration.tournamentId, "spotlight_updated", {
      configId: existing.configurationId,
    });

    return NextResponse.json({ success: true, data: refreshed });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to remove entry";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
