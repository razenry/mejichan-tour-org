import { prisma } from "./prisma";

export interface UmapyoiCharacterSummary {
  id: number;
  game_id?: number;
  name_en: string;
  name_jp: string;
  thumb_img: string;
  color_main?: string;
  color_sub?: string;
  height?: number | null;
  category_label_en?: string;
}

export interface UmapyoiCharacterDetail {
  id: number;
  game_id?: number;
  name_en: string;
  name_jp: string;
  thumb_img?: string;
  detail_img_pc?: string;
  detail_img_sp?: string;
  sns_icon?: string;
  sns_header?: string;
  color_main?: string;
  color_sub?: string;
  profile?: string;
  slogan?: string;
  strengths?: string;
  weaknesses?: string;
  height?: number | null;
  weight?: string | null;
  category_label_en?: string;
}

export interface UmapyoiOutfitItem {
  id: number;
  chara_id?: number;
  chara_game_id?: number;
  title: string;
  title_en?: string;
  gametora?: string;
  default_rarity?: number;
  running_style?: number;
}

let cachedCharacterList: UmapyoiCharacterSummary[] | null = null;
let lastCacheTime = 0;
const CACHE_TTL = 1000 * 60 * 60; // 1 hour

/**
 * Discovers and returns the full catalog of Uma characters from Umapyoi API.
 * Caches in memory for 1 hour and falls back to local database.
 */
export async function getUmapyoiCharacters(): Promise<UmapyoiCharacterSummary[]> {
  const now = Date.now();
  if (cachedCharacterList && now - lastCacheTime < CACHE_TTL) {
    return cachedCharacterList;
  }

  try {
    const res = await fetch("https://stats.umapyoi.net/api/v1/character/list", {
      next: { revalidate: 3600 },
      headers: {
        Accept: "application/json",
        "User-Agent": "UmaTournamentControl/2.0",
      },
    });

    if (!res.ok) {
      throw new Error(`Umapyoi API responded with status ${res.status}`);
    }

    const data = (await res.json()) as UmapyoiCharacterSummary[];
    cachedCharacterList = data;
    lastCacheTime = now;
    return data;
  } catch (error) {
    console.error("Failed to fetch characters from Umapyoi.net API:", error);
    const dbCharacters = await prisma.umaCharacter.findMany();
    if (dbCharacters.length > 0) {
      return dbCharacters.map((c) => ({
        id: c.charaId,
        game_id: c.gameId ?? undefined,
        name_en: c.nameEn,
        name_jp: c.nameJp,
        thumb_img: c.thumbImg,
        color_main: c.colorMain ?? undefined,
        color_sub: c.colorSub ?? undefined,
        height: c.height,
        category_label_en: c.category ?? "Umamusume",
      }));
    }
    return [];
  }
}

/**
 * Search Uma characters by English or Japanese name.
 */
export async function searchCharacters(query: string): Promise<UmapyoiCharacterSummary[]> {
  const allCharacters = await getUmapyoiCharacters();
  const q = query.trim().toLowerCase();
  if (!q) {
    return allCharacters.slice(0, 30);
  }

  return allCharacters
    .filter((char) => {
      const matchEn = char.name_en?.toLowerCase().includes(q);
      const matchJp = char.name_jp?.toLowerCase().includes(q);
      return matchEn || matchJp;
    })
    .slice(0, 30);
}

/**
 * Resolves a canonical Uma character by charaId (web id or game id),
 * fetching details from Umapyoi API if not in database, and persisting gameId.
 */
export async function getOrFetchCharacterDetail(charaId: number) {
  const existing = await prisma.umaCharacter.findUnique({
    where: { charaId },
    include: { outfits: { orderBy: { outfitId: "asc" } } },
  });

  if (existing) {
    return existing;
  }

  try {
    const res = await fetch(`https://stats.umapyoi.net/api/v1/character/${charaId}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "UmaTournamentControl/2.0",
      },
    });

    if (!res.ok) {
      throw new Error(`Failed to fetch character detail: ${res.status}`);
    }

    const detail = (await res.json()) as UmapyoiCharacterDetail;
    const resolvedGameId = detail.game_id || null;

    const saved = await prisma.umaCharacter.create({
      data: {
        id: String(detail.id),
        charaId: detail.id,
        gameId: resolvedGameId,
        nameEn: detail.name_en || "Unknown Uma",
        nameJp: detail.name_jp || "",
        thumbImg: detail.thumb_img || detail.detail_img_pc || "",
        detailImg: detail.detail_img_pc || detail.detail_img_sp || detail.thumb_img,
        iconImg: detail.sns_icon || detail.thumb_img,
        colorMain: detail.color_main || "#3b82f6",
        colorSub: detail.color_sub || "#06b6d4",
        profile: detail.profile || null,
        slogan: detail.slogan || null,
        height: typeof detail.height === "number" ? detail.height : null,
        weight: detail.weight ? String(detail.weight) : null,
        strengths: detail.strengths || null,
        weaknesses: detail.weaknesses || null,
        category: detail.category_label_en || "Umamusume",
        source: "umapyoi",
      },
      include: { outfits: true },
    });

    return saved;
  } catch (err) {
    console.error(`Error fetching character ${charaId}:`, err);
    const all = await getUmapyoiCharacters();
    const summary = all.find((c) => c.id === charaId);
    if (summary) {
      return prisma.umaCharacter.create({
        data: {
          id: String(summary.id),
          charaId: summary.id,
          gameId: summary.game_id || null,
          nameEn: summary.name_en,
          nameJp: summary.name_jp,
          thumbImg: summary.thumb_img,
          colorMain: summary.color_main || "#3b82f6",
          colorSub: summary.color_sub || "#06b6d4",
          height: summary.height,
          category: summary.category_label_en || "Umamusume",
          source: "umapyoi",
        },
        include: { outfits: true },
      });
    }
    throw err;
  }
}

/**
 * Retrieves all available outfits for a character from Umapyoi using chara_game_id:
 * GET https://stats.umapyoi.net/api/v1/outfit/character/{game_id}
 * Also discovers from /api/v1/outfit root index as fallback.
 */
export async function getCharacterOutfits(charaId: number) {
  const character = await getOrFetchCharacterDetail(charaId);

  // Check if outfits already saved in database
  const existingOutfits = await prisma.umaOutfit.findMany({
    where: { characterId: character.id },
    orderBy: { outfitId: "asc" },
  });

  if (existingOutfits.length > 0) {
    return existingOutfits;
  }

  // Determine game_id for character query
  let targetGameId = character.gameId;
  if (!targetGameId) {
    const all = await getUmapyoiCharacters();
    const match = all.find((c) => c.id === charaId);
    if (match?.game_id) {
      targetGameId = match.game_id;
      await prisma.umaCharacter.update({
        where: { id: character.id },
        data: { gameId: targetGameId },
      }).catch(() => {});
    }
  }

  // Primary API call: GET /api/v1/outfit/character/{game_id}
  if (targetGameId) {
    try {
      const res = await fetch(`https://stats.umapyoi.net/api/v1/outfit/character/${targetGameId}`, {
        headers: {
          Accept: "application/json",
          "User-Agent": "UmaTournamentControl/2.0",
        },
      });

      if (res.ok) {
        const apiOutfits = (await res.json()) as UmapyoiOutfitItem[];
        if (Array.isArray(apiOutfits) && apiOutfits.length > 0) {
          const createdList = [];
          for (const o of apiOutfits) {
            const titleEn = o.title_en || o.title || `Outfit ${o.id}`;
            const titleJp = o.title || o.title_en || "";
            const thumb = `https://media.gametora.com/umamusume/characters/portrait/trainee/256/${o.id}.png`;
            const render = `https://gametora.com/images/umamusume/characters/chara_stand_${targetGameId}_${o.id}.png`;

            let variantName = "Variant";
            if (String(o.id).endsWith("01")) {
              variantName = "Original";
            } else if (
              titleEn.toLowerCase().includes("summer") ||
              titleEn.toLowerCase().includes("vitamin") ||
              titleEn.toLowerCase().includes("swimsuit")
            ) {
              variantName = "Summer";
            } else if (
              titleEn.toLowerCase().includes("new year") ||
              titleEn.toLowerCase().includes("crane") ||
              titleEn.toLowerCase().includes("auspicious")
            ) {
              variantName = "New Year";
            } else if (
              titleEn.toLowerCase().includes("general") ||
              titleEn.toLowerCase().includes("commander")
            ) {
              variantName = "Commander / Anime";
            } else if (
              titleEn.toLowerCase().includes("bloom") ||
              titleEn.toLowerCase().includes("final")
            ) {
              variantName = "Climax / Finale";
            } else {
              variantName = titleEn.replace(/^\[|\]$/g, "");
            }

            const saved = await prisma.umaOutfit.upsert({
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
                characterId: character.id,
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
            createdList.push(saved);
          }
          if (createdList.length > 0) {
            return createdList;
          }
        }
      }
    } catch (err) {
      console.error(`Error querying outfits for game_id ${targetGameId}:`, err);
    }
  }

  // Fallback: If no outfit returned from API, save base Original outfit
  const fallbackId = (targetGameId || charaId) * 100 + 1;
  const fallback = await prisma.umaOutfit.upsert({
    where: { outfitId: fallbackId },
    update: {},
    create: {
      outfitId: fallbackId,
      characterId: character.id,
      titleEn: "[Original]",
      titleJp: "[通常衣装]",
      outfitName: "Original",
      thumbImg: character.thumbImg,
      renderImg: character.detailImg,
      rarity: 3,
      source: "local",
    },
  });

  return [fallback];
}
