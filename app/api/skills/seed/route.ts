import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import skillDataset from "@/data/uma-skills-dataset.json";
import { requireSuperAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * POST /api/skills/seed
 * Idempotently loads the built-in curated Uma Musume skill dataset into UmaSkill.
 * Never overwrites manually "corrected" skills.
 */
export async function POST(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const item of skillDataset) {
      const existing = await prisma.umaSkill.findUnique({
        where: { externalId: item.externalId },
      });

      if (existing) {
        if (existing.provenance === "corrected") {
          skipped += 1;
          continue;
        }
        await prisma.umaSkill.update({
          where: { id: existing.id },
          data: {
            nameEn: item.nameEn,
            nameJp: item.nameJp || null,
            category: item.category || null,
            skillType: item.skillType || null,
            activationCondition: item.activationCondition || null,
            effectDescription: item.effectDescription || null,
            description: item.description || null,
            source: "curated-dataset",
            sourceVersion: "2026.1",
            verificationStatus: item.verificationStatus || "verified",
          },
        });
        updated += 1;
      } else {
        await prisma.umaSkill.create({
          data: {
            externalId: item.externalId,
            nameEn: item.nameEn,
            nameJp: item.nameJp || null,
            category: item.category || null,
            skillType: item.skillType || null,
            activationCondition: item.activationCondition || null,
            effectDescription: item.effectDescription || null,
            description: item.description || null,
            source: "curated-dataset",
            sourceVersion: "2026.1",
            provenance: "imported",
            verificationStatus: item.verificationStatus || "verified",
          },
        });
        created += 1;
      }
    }

    const total = await prisma.umaSkill.count();
    return NextResponse.json({
      success: true,
      data: { created, updated, skipped, total },
    });
  } catch (error) {
    console.error("Error seeding Uma skill dataset:", error);
    return NextResponse.json(
      { success: false, error: "Failed to seed Uma Musume skill dataset" },
      { status: 500 }
    );
  }
}
