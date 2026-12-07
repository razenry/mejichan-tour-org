import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SkillImportSchema } from "@/lib/validations";
import { requireSuperAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

function str(val: unknown): string | null {
  if (typeof val === "string" && val.trim()) return val.trim();
  if (typeof val === "number" && Number.isFinite(val)) return String(val);
  return null;
}

/**
 * Normalizes a skill object from NewmaMusumeAPI (/api/TerumiSimpleSkillData)
 * or similar community JSON exports without fabricating missing fields.
 */
function normalizeExternalSkill(item: Record<string, unknown>, sourceName: string) {
  const rawId = item.id ?? item.skill_id ?? item.skillId ?? item.externalId;
  const externalId = rawId !== undefined && rawId !== null ? `${sourceName}:${String(rawId)}` : null;
  const numericSkillId =
    typeof rawId === "number" && Number.isInteger(rawId) && rawId > 0 ? rawId : null;

  const nameEn =
    str(item.name_en) ||
    str(item.nameEn) ||
    str(item.english_name) ||
    str(item.name) ||
    str(item.jpname);

  if (!nameEn) return null;

  const nameJp = str(item.name_jp) || str(item.nameJp) || str(item.jpname) || null;
  const description =
    str(item.description) ||
    str(item.desc_en) ||
    str(item.desc) ||
    str(item.summary) ||
    null;
  const activationCondition =
    str(item.condition) ||
    str(item.activationCondition) ||
    str(item.activation_condition) ||
    str(item.precondition) ||
    null;
  const effectDescription =
    str(item.effect) ||
    str(item.effectDescription) ||
    str(item.effect_description) ||
    str(item.effects) ||
    null;
  const duration = str(item.duration) || str(item.base_time) || null;
  const cooldown = str(item.cooldown) || null;
  const category = str(item.category) || str(item.rarity) || null;
  const skillType = str(item.skillType) || str(item.type) || null;

  return {
    externalId,
    skillId: numericSkillId,
    nameEn: nameEn.slice(0, 120),
    nameJp: nameJp ? nameJp.slice(0, 120) : null,
    description: description ? description.slice(0, 500) : null,
    activationCondition: activationCondition ? activationCondition.slice(0, 300) : null,
    effectDescription: effectDescription ? effectDescription.slice(0, 300) : null,
    duration: duration ? duration.slice(0, 60) : null,
    cooldown: cooldown ? cooldown.slice(0, 60) : null,
    category: category ? category.slice(0, 60) : null,
    skillType: skillType ? skillType.slice(0, 60) : null,
  };
}

/**
 * Optional on-demand skill importer.
 * Never erases existing skills and fails gracefully if an external self-hosted API is offline.
 */
export async function POST(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const validated = SkillImportSchema.parse(body);

    let items: Record<string, unknown>[] = [];

    if (validated.rawItems && validated.rawItems.length > 0) {
      items = validated.rawItems;
    } else if (validated.endpointUrl) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(validated.endpointUrl, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (!res.ok) {
          return NextResponse.json(
            {
              success: false,
              error: `External skill endpoint returned HTTP ${res.status}. Existing skills were preserved.`,
            },
            { status: 502 }
          );
        }
        const json = await res.json();
        const arr = Array.isArray(json)
          ? json
          : Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json?.skills)
          ? json.skills
          : null;
        if (!arr) {
          return NextResponse.json(
            {
              success: false,
              error: "External response did not contain a skill array. Existing skills were preserved.",
            },
            { status: 400 }
          );
        }
        items = arr.slice(0, 500);
      } catch {
        return NextResponse.json(
          {
            success: false,
            error:
              "External skill API is unreachable or timed out. Existing imported and manual skills remain untouched.",
          },
          { status: 502 }
        );
      } finally {
        clearTimeout(timeout);
      }
    } else {
      return NextResponse.json(
        { success: false, error: "Provide either an endpointUrl or rawItems JSON array." },
        { status: 400 }
      );
    }

    let importedCount = 0;
    let skippedCount = 0;

    for (const raw of items) {
      const norm = normalizeExternalSkill(raw, validated.sourceName);
      if (!norm) {
        skippedCount++;
        continue;
      }

      if (norm.externalId) {
        const existing = await prisma.umaSkill.findUnique({
          where: { externalId: norm.externalId },
        });
        // Do NOT overwrite manually corrected skills during re-import!
        if (existing && existing.provenance === "corrected") {
          skippedCount++;
          continue;
        }
        await prisma.umaSkill.upsert({
          where: { externalId: norm.externalId },
          update: {
            nameEn: norm.nameEn,
            nameJp: norm.nameJp,
            description: norm.description,
            activationCondition: norm.activationCondition,
            effectDescription: norm.effectDescription,
            duration: norm.duration,
            cooldown: norm.cooldown,
            category: norm.category,
            skillType: norm.skillType,
            source: validated.sourceName,
            sourceVersion: validated.sourceVersion || null,
          },
          create: {
            externalId: norm.externalId,
            nameEn: norm.nameEn,
            nameJp: norm.nameJp,
            description: norm.description,
            activationCondition: norm.activationCondition,
            effectDescription: norm.effectDescription,
            duration: norm.duration,
            cooldown: norm.cooldown,
            category: norm.category,
            skillType: norm.skillType,
            source: validated.sourceName,
            sourceVersion: validated.sourceVersion || null,
            provenance: "imported",
            verificationStatus: "unverified",
          },
        });
        importedCount++;
      } else {
        await prisma.umaSkill.create({
          data: {
            nameEn: norm.nameEn,
            nameJp: norm.nameJp,
            description: norm.description,
            activationCondition: norm.activationCondition,
            effectDescription: norm.effectDescription,
            duration: norm.duration,
            cooldown: norm.cooldown,
            category: norm.category,
            skillType: norm.skillType,
            source: validated.sourceName,
            sourceVersion: validated.sourceVersion || null,
            provenance: "imported",
            verificationStatus: "unverified",
          },
        });
        importedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      data: { importedCount, skippedCount },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to import skills";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
