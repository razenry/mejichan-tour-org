const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function ensureOutfitsForChara(chara) {
  let gameId = chara.gameId;
  if (!gameId) {
    try {
      const res = await fetch(`https://stats.umapyoi.net/api/v1/character/${chara.charaId}`, {
        headers: { Accept: "application/json", "User-Agent": "UmaTournamentControl/2.0" },
      });
      if (res.ok) {
        const detail = await res.json();
        if (detail.game_id) {
          gameId = detail.game_id;
          await prisma.umaCharacter.update({
            where: { id: chara.id },
            data: { gameId },
          });
        }
      }
    } catch (e) {
      console.warn(`Could not fetch gameId for chara ${chara.charaId}:`, e.message);
    }
  }

  const existingOutfits = await prisma.umaOutfit.findMany({
    where: { characterId: chara.id },
    orderBy: { outfitId: "asc" },
  });
  if (existingOutfits.length > 0) return existingOutfits;

  if (gameId) {
    try {
      const res = await fetch(`https://stats.umapyoi.net/api/v1/outfit/character/${gameId}`, {
        headers: { Accept: "application/json", "User-Agent": "UmaTournamentControl/2.0" },
      });
      if (res.ok) {
        const apiOutfits = await res.json();
        if (Array.isArray(apiOutfits) && apiOutfits.length > 0) {
          const saved = [];
          for (const o of apiOutfits) {
            const titleEn = o.title_en || o.title || `Outfit ${o.id}`;
            const titleJp = o.title || o.title_en || "";
            const thumb = `https://media.gametora.com/umamusume/characters/portrait/trainee/256/${o.id}.png`;
            const render = `https://gametora.com/images/umamusume/characters/chara_stand_${gameId}_${o.id}.png`;
            const variantName = String(o.id).endsWith("01")
              ? "Original"
              : titleEn.replace(/^\[|\]$/g, "");
            const rec = await prisma.umaOutfit.upsert({
              where: { outfitId: o.id },
              update: {
                titleEn,
                titleJp,
                outfitName: variantName,
                thumbImg: thumb,
                renderImg: render,
                rarity: o.default_rarity || 3,
                runningStyle: o.running_style ? String(o.running_style) : null,
                gametoraId: o.gametora || null,
                syncedAt: new Date(),
              },
              create: {
                outfitId: o.id,
                characterId: chara.id,
                titleEn,
                titleJp,
                outfitName: variantName,
                thumbImg: thumb,
                renderImg: render,
                rarity: o.default_rarity || 3,
                runningStyle: o.running_style ? String(o.running_style) : null,
                gametoraId: o.gametora || null,
                source: "umapyoi",
              },
            });
            saved.push(rec);
          }
          if (saved.length > 0) return saved;
        }
      }
    } catch (e) {
      console.warn(`Could not fetch outfits for gameId ${gameId}:`, e.message);
    }
  }

  const fallbackId = (gameId || chara.charaId) * 100 + 1;
  const fallback = await prisma.umaOutfit.upsert({
    where: { outfitId: fallbackId },
    update: {},
    create: {
      outfitId: fallbackId,
      characterId: chara.id,
      titleEn: "[Original]",
      titleJp: "[通常衣装]",
      outfitName: "Original",
      thumbImg: chara.thumbImg,
      renderImg: chara.detailImg,
      rarity: 3,
      source: "local",
    },
  });
  return [fallback];
}

async function run() {
  console.log("Restoring TeamMember, MatchTeam, MemberUma, and default Umapyoi outfits...");

  const teams = [
    { id: "cmwbrd49z0006p768a88l545b", name: "Team Spica", color: "#F59E0B", order: 1 },
    { id: "cmwbrd4bm0008p768ukvmnjiz", name: "Team Rigil", color: "#E11D48", order: 2 },
    { id: "cmwbrd4cu000ap7684fvbke83", name: "Team Canopus", color: "#06B6D4", order: 3 },
  ];

  for (const t of teams) {
    await prisma.team.upsert({
      where: { id: t.id },
      update: { name: t.name, color: t.color, order: t.order },
      create: {
        id: t.id,
        tournamentId: "cmwbrd45k0000p768rl1w50rj",
        name: t.name,
        color: t.color,
        order: t.order,
      },
    });
  }

  const teamMembers = [
    { id: "cmwbrd4dq000dp7686kefvokx", teamId: "cmwbrd49z0006p768a88l545b", playerId: "cmwbrd4dq000bp768nhd33hwo", order: 1 },
    { id: "cmwbrd4kg000gp768xms30vkq", teamId: "cmwbrd4bm0008p768ukvmnjiz", playerId: "cmwbrd4kf000ep768tmdfikzn", order: 1 },
    { id: "cmwbrd4od000jp7689f62gqau", teamId: "cmwbrd4cu000ap7684fvbke83", playerId: "cmwbrd4od000hp768qkcne209", order: 1 },
  ];

  for (const tm of teamMembers) {
    await prisma.teamMember.upsert({
      where: { id: tm.id },
      update: { teamId: tm.teamId, playerId: tm.playerId, order: tm.order },
      create: tm,
    });
  }

  const matchIds = [
    "cmwbrd4sx000lp768amacdtkr",
    "cmwbrd4z8000rp768ywhr2amo",
    "cmwbrd53j000xp7681axe9qwp",
  ];
  for (const matchId of matchIds) {
    for (const t of teams) {
      await prisma.matchTeam.upsert({
        where: { matchId_teamId: { matchId, teamId: t.id } },
        update: { order: t.order },
        create: { matchId, teamId: t.id, order: t.order },
      });
    }
  }

  const selections = [
    {
      id: "cmwbrd5940015p768ufy2qhg3",
      matchId: "cmwbrd4z8000rp768ywhr2amo",
      participantId: "cmwbrd57g0013p768g505xxjo",
      playerId: "cmwbrd4dq000bp768nhd33hwo",
      characterId: "5179",
      gateNumber: 1,
    },
    {
      id: "cmwbrd5bl0019p7687niqjt4v",
      matchId: "cmwbrd4z8000rp768ywhr2amo",
      participantId: "cmwbrd5aq0017p7687qm7katt",
      playerId: "cmwbrd4kf000ep768tmdfikzn",
      characterId: "10391",
      gateNumber: 2,
    },
    {
      id: "cmwbrd5df001dp768snt3oedv",
      matchId: "cmwbrd4z8000rp768ywhr2amo",
      participantId: "cmwbrd5ch001bp7681o7im194",
      playerId: "cmwbrd4od000hp768qkcne209",
      characterId: "10395",
      gateNumber: 3,
    },
  ];

  for (const sel of selections) {
    const chara = await prisma.umaCharacter.findUnique({ where: { id: sel.characterId } });
    if (!chara) continue;
    const outfits = await ensureOutfitsForChara(chara);
    const defaultOutfitId = outfits[0]?.id ?? null;

    await prisma.memberUma.upsert({
      where: { participantId: sel.participantId },
      update: {
        characterId: sel.characterId,
        outfitId: defaultOutfitId,
        gateNumber: sel.gateNumber,
        selectionOrder: 1,
      },
      create: {
        id: sel.id,
        matchId: sel.matchId,
        participantId: sel.participantId,
        playerId: sel.playerId,
        characterId: sel.characterId,
        outfitId: defaultOutfitId,
        selectionOrder: 1,
        gateNumber: sel.gateNumber,
      },
    });
  }

  // Also restore MatchResult characterIds for match 1 if missing
  const resultChars = [
    { id: "cmwbrd5ec001ep768cjj9m6zm", characterId: "5179" },
    { id: "cmwbrd5ec001fp7682uq6auw1", characterId: "10391" },
    { id: "cmwbrd5ec001gp768jvl0u8cl", characterId: "10395" },
  ];
  for (const rc of resultChars) {
    await prisma.matchResult.updateMany({
      where: { id: rc.id, characterId: null },
      data: { characterId: rc.characterId },
    });
  }

  console.log("Team data restoration complete!");
  await prisma.$disconnect();
}

run().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
