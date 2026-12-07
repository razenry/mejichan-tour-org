import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { UmaSkillUpdateSchema } from "@/lib/validations";
import { requireSuperAdmin, requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const body = await req.json();
    const validated = UmaSkillUpdateSchema.parse(body);

    const existing = await prisma.umaSkill.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, error: "Skill not found" }, { status: 404 });
    }

    // Preserve provenance: editing an imported skill marks it as "corrected"
    const contentEdited =
      validated.nameEn !== undefined ||
      validated.nameJp !== undefined ||
      validated.localizedName !== undefined ||
      validated.description !== undefined ||
      validated.activationCondition !== undefined ||
      validated.effectDescription !== undefined ||
      validated.duration !== undefined ||
      validated.cooldown !== undefined ||
      validated.category !== undefined ||
      validated.skillType !== undefined;

    const nextProvenance =
      existing.provenance === "imported" && contentEdited
        ? "corrected"
        : existing.provenance;

    const updated = await prisma.umaSkill.update({
      where: { id },
      data: {
        nameEn: validated.nameEn !== undefined ? validated.nameEn.trim() : undefined,
        nameJp: validated.nameJp !== undefined ? validated.nameJp?.trim() || null : undefined,
        localizedName:
          validated.localizedName !== undefined
            ? validated.localizedName?.trim() || null
            : undefined,
        description:
          validated.description !== undefined ? validated.description?.trim() || null : undefined,
        activationCondition:
          validated.activationCondition !== undefined
            ? validated.activationCondition?.trim() || null
            : undefined,
        effectDescription:
          validated.effectDescription !== undefined
            ? validated.effectDescription?.trim() || null
            : undefined,
        duration: validated.duration !== undefined ? validated.duration?.trim() || null : undefined,
        cooldown: validated.cooldown !== undefined ? validated.cooldown?.trim() || null : undefined,
        category: validated.category !== undefined ? validated.category?.trim() || null : undefined,
        skillType:
          validated.skillType !== undefined ? validated.skillType?.trim() || null : undefined,
        verificationStatus: validated.verificationStatus,
        provenance: nextProvenance,
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update skill";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    await prisma.umaSkill.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete skill";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
