import { prisma } from "../lib/prisma";
import skillDataset from "../data/uma-skills-dataset.json";

async function main() {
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
  console.log(
    `Uma Musume Skill Dataset seeded! Created: ${created}, Updated: ${updated}, Skipped (corrected): ${skipped}, Total in DB: ${total}`
  );
}

main()
  .catch((err) => {
    console.error("Failed to seed skills:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
