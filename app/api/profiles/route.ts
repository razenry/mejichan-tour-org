import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const umaProfileInclude = {
  character: true,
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
};

export function computeProfileCompleteness(profile: {
  thumbImg?: string | null;
  renderImg?: string | null;
  runningStyle?: string | null;
  description?: string | null;
  trainerPlayerId?: string | null;
  character?: { thumbImg?: string | null; profile?: string | null } | null;
  outfitSkills?: Array<unknown>;
}) {
  const checks = {
    hasPortrait: Boolean(profile.renderImg || profile.thumbImg || profile.character?.thumbImg),
    hasRunningStyle: Boolean(profile.runningStyle),
    hasDescription: Boolean(profile.description || profile.character?.profile),
    hasTrainer: Boolean(profile.trainerPlayerId),
    hasSkills: (profile.outfitSkills?.length ?? 0) > 0,
  };
  const passed = Object.values(checks).filter(Boolean).length;
  const score = Math.round((passed / 5) * 100);
  return { score, ...checks };
}

/**
 * GET /api/profiles
 * Lists canonical Uma Profiles (UmaOutfit + UmaCharacter + Trainer + OutfitSkills)
 * with search & completeness indicator.
 */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  try {
    const q = req.nextUrl.searchParams.get("q")?.trim() || "";
    const limit = Math.min(200, Math.max(10, Number(req.nextUrl.searchParams.get("limit") || 120)));

    const profiles = await prisma.umaOutfit.findMany({
      where: q
        ? {
            OR: [
              { titleEn: { contains: q, mode: "insensitive" } },
              { outfitName: { contains: q, mode: "insensitive" } },
              { displayName: { contains: q, mode: "insensitive" } },
              { character: { nameEn: { contains: q, mode: "insensitive" } } },
              { character: { nameJp: { contains: q, mode: "insensitive" } } },
            ],
          }
        : undefined,
      orderBy: [
        { outfitSkills: { _count: "desc" } },
        { updatedAt: "desc" },
      ],
      take: limit,
      include: umaProfileInclude,
    });

    const data = profiles.map((p) => ({
      ...p,
      completeness: computeProfileCompleteness(p),
    }));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Error fetching Uma profiles:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load Uma profiles" },
      { status: 500 }
    );
  }
}
