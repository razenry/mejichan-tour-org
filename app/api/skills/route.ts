import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { UmaSkillCreateSchema } from "@/lib/validations";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  try {
    const q = (req.nextUrl.searchParams.get("q") || "").trim();
    const provenance = req.nextUrl.searchParams.get("provenance") || "";
    const verified = req.nextUrl.searchParams.get("verified") || "";

    const where: Record<string, unknown> = {};
    if (q) {
      where.OR = [
        { nameEn: { contains: q, mode: "insensitive" } },
        { nameJp: { contains: q, mode: "insensitive" } },
        { localizedName: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { category: { contains: q, mode: "insensitive" } },
      ];
    }
    if (provenance && ["manual", "imported", "corrected"].includes(provenance)) {
      where.provenance = provenance;
    }
    if (verified && ["verified", "unverified"].includes(verified)) {
      where.verificationStatus = verified;
    }

    const skills = await prisma.umaSkill.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { nameEn: "asc" }],
      take: 200,
    });

    return NextResponse.json({ success: true, data: skills });
  } catch (error) {
    console.error("Error fetching skills:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load skills" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const validated = UmaSkillCreateSchema.parse(body);

    const skill = await prisma.umaSkill.create({
      data: {
        nameEn: validated.nameEn.trim(),
        nameJp: validated.nameJp?.trim() || null,
        localizedName: validated.localizedName?.trim() || null,
        description: validated.description?.trim() || null,
        activationCondition: validated.activationCondition?.trim() || null,
        effectDescription: validated.effectDescription?.trim() || null,
        duration: validated.duration?.trim() || null,
        cooldown: validated.cooldown?.trim() || null,
        category: validated.category?.trim() || null,
        skillType: validated.skillType?.trim() || null,
        source: "manual",
        provenance: "manual",
        verificationStatus: validated.verificationStatus ?? "unverified",
      },
    });

    return NextResponse.json({ success: true, data: skill }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to create skill";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
