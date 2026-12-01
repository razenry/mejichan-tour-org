import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Team-Based Uma Musume Tournament data (1 Uma per Player)...");

  const tachyon = await prisma.umaCharacter.upsert({
    where: { charaId: 5179 },
    update: {},
    create: {
      id: "5179",
      charaId: 5179,
      gameId: 1032,
      nameEn: "Agnes Tachyon",
      nameJp: "アグネスタキオン",
      thumbImg:
        "https://images.microcms-assets.io/assets/973fc097984b400db8729642ddff5938/0b6e09c2dbdb4cacb16c87571f3b257b/agnestachyon_list.png",
      detailImg:
        "https://umamusume.jp/app/wp-content/uploads/2021/01/3331c9ff7ec5ea233a383d4000506d22.png",
      iconImg:
        "https://images.microcms-assets.io/assets/973fc097984b400db8729642ddff5938/c7e60e4a663b491ea8e29432d2298d0a/agnestachyon_icon.png",
      colorMain: "#35B2B6",
      colorSub: "#E2E868",
      category: "Umamusume",
    },
  });

  const almondEye = await prisma.umaCharacter.upsert({
    where: { charaId: 10391 },
    update: {},
    create: {
      id: "10391",
      charaId: 10391,
      gameId: 1114,
      nameEn: "Almond Eye",
      nameJp: "アーモンドアイ",
      thumbImg:
        "https://images.microcms-assets.io/assets/973fc097984b400db8729642ddff5938/6009fc8852bf4db3930510850c2bc8e9/almondeye_list.png",
      detailImg:
        "https://images.microcms-assets.io/assets/973fc097984b400db8729642ddff5938/6009fc8852bf4db3930510850c2bc8e9/almondeye_list.png",
      colorMain: "#69A9E9",
      colorSub: "#CC3300",
      category: "Umamusume",
    },
  });

  const admireGroove = await prisma.umaCharacter.upsert({
    where: { charaId: 10395 },
    update: {},
    create: {
      id: "10395",
      charaId: 10395,
      gameId: 1118,
      nameEn: "Admire Groove",
      nameJp: "アドマイヤグルーヴ",
      thumbImg:
        "https://images.microcms-assets.io/assets/973fc097984b400db8729642ddff5938/1b6233c9460c45be81a034dd53ffe7b7/admiregroove_list.png",
      detailImg:
        "https://images.microcms-assets.io/assets/973fc097984b400db8729642ddff5938/1b6233c9460c45be81a034dd53ffe7b7/admiregroove_list.png",
      colorMain: "#344D99",
      colorSub: "#5CBAC8",
      category: "Umamusume",
    },
  });

  await prisma.umaOutfit.upsert({
    where: { outfitId: 103201 },
    update: {},
    create: {
      outfitId: 103201,
      characterId: tachyon.id,
      titleEn: "[Σ Experiment]",
      titleJp: "[Σ-実験]",
      outfitName: "Original",
      thumbImg: "https://media.gametora.com/umamusume/characters/portrait/trainee/256/103201.png",
      rarity: 3,
      source: "umapyoi",
    },
  });

  console.log("Seeded base characters:", tachyon.nameEn, almondEye.nameEn, admireGroove.nameEn);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
