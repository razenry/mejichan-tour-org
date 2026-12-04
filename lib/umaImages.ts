/**
 * Deterministic Uma Musume artwork & game-enum resolvers driven by verified
 * Mejichan telemetry fields (`cardId`, `charaId`, `season`, `weather`, `groundCondition`).
 *
 * No fabricated stats or fake game data — URLs are derived strictly from
 * verified Uma Musume card/character IDs with safe cascading fallbacks.
 */

export interface UmaArtworkInput {
  cardId?: number | null;
  charaId?: number | null;
  dbRenderImg?: string | null;
  dbThumbImg?: string | null;
}

export interface UmaArtworkUrls {
  /** Primary full-body standee cutout (transparent PNG) — best for Lobby, Big Three, Profile */
  standeeUrl: string | null;
  /** Primary 256×256 face portrait — best for Roster, Live, Race Control cards */
  portraitUrl: string | null;
  /** Ordered cascading candidates for full-body standee slots */
  standeeCandidates: string[];
  /** Ordered cascading candidates for square/circle portrait slots */
  portraitCandidates: string[];
}

export const MEJICHAN_TRAINER_COLORS = [
  "#E11D48", // Crimson Red
  "#38BDF8", // Broadcast Sky Blue
  "#A855F7", // Royal Violet
  "#10B981", // Emerald Turf
  "#F59E0B", // Championship Gold
  "#EC4899", // Sakura Pink
  "#6366F1", // Indigo
  "#14B8A6", // Teal
] as const;

export function getTrainerFallbackColor(index: number): string {
  return MEJICHAN_TRAINER_COLORS[Math.abs(index) % MEJICHAN_TRAINER_COLORS.length];
}

function dedupeUrls(list: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    if (!item) continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

/**
 * Resolve GameTora full-body standee and 256px trainee portrait URLs from
 * Mejichan `cardId` (e.g. 100602 = Christmas Oguri Cap, charaGameId = 1006)
 * or `charaId` (e.g. 1006 -> default costume 100601), combined with optional DB URLs.
 */
export function resolveUmaImageUrls(input: UmaArtworkInput): UmaArtworkUrls {
  const rawCardId =
    typeof input.cardId === "number" && Number.isFinite(input.cardId) && input.cardId > 0
      ? Math.trunc(input.cardId)
      : null;

  const rawCharaId =
    typeof input.charaId === "number" && Number.isFinite(input.charaId) && input.charaId > 0
      ? Math.trunc(input.charaId)
      : null;

  // Determine canonical charaGameId (4 digits, e.g. 1006) & outfit cardId (6 digits, e.g. 100602)
  let charaGameId: number | null = null;
  let outfitCardId: number | null = null;

  if (rawCardId !== null) {
    if (rawCardId >= 100000) {
      outfitCardId = rawCardId;
      charaGameId = Math.floor(rawCardId / 100);
    } else if (rawCardId >= 1000) {
      charaGameId = rawCardId;
      outfitCardId = rawCardId * 100 + 1;
    }
  } else if (rawCharaId !== null) {
    if (rawCharaId >= 100000) {
      outfitCardId = rawCharaId;
      charaGameId = Math.floor(rawCharaId / 100);
    } else if (rawCharaId >= 1000) {
      charaGameId = rawCharaId;
      outfitCardId = rawCharaId * 100 + 1;
    }
  }

  const defaultCardId = charaGameId !== null ? charaGameId * 100 + 1 : null;

  const exactStandee =
    charaGameId !== null && outfitCardId !== null
      ? `https://gametora.com/images/umamusume/characters/chara_stand_${charaGameId}_${outfitCardId}.png`
      : null;

  const exactPortrait =
    outfitCardId !== null
      ? `https://media.gametora.com/umamusume/characters/portrait/trainee/256/${outfitCardId}.png`
      : null;

  const defaultStandee =
    charaGameId !== null && defaultCardId !== null && defaultCardId !== outfitCardId
      ? `https://gametora.com/images/umamusume/characters/chara_stand_${charaGameId}_${defaultCardId}.png`
      : null;

  const defaultPortrait =
    defaultCardId !== null && defaultCardId !== outfitCardId
      ? `https://media.gametora.com/umamusume/characters/portrait/trainee/256/${defaultCardId}.png`
      : null;

  const standeeCandidates = dedupeUrls([
    exactStandee,
    input.dbRenderImg,
    defaultStandee,
    exactPortrait,
    defaultPortrait,
    input.dbThumbImg,
  ]);

  const portraitCandidates = dedupeUrls([
    exactPortrait,
    input.dbThumbImg,
    defaultPortrait,
    exactStandee,
    defaultStandee,
    input.dbRenderImg,
  ]);

  return {
    standeeUrl: standeeCandidates[0] ?? null,
    portraitUrl: portraitCandidates[0] ?? null,
    standeeCandidates,
    portraitCandidates,
  };
}

/**
 * Decode Uma Musume RoomMatch `season` integer enum.
 */
export function decodeRoomSeason(season?: number | null): string | null {
  switch (season) {
    case 1:
      return "Spring";
    case 2:
      return "Summer";
    case 3:
      return "Autumn";
    case 4:
      return "Winter";
    case 5:
      return "Spring (Sakura)";
    default:
      return null;
  }
}

/**
 * Decode Uma Musume RoomMatch `weather` integer enum.
 */
export function decodeRoomWeather(weather?: number | null): string | null {
  switch (weather) {
    case 1:
      return "Sunny";
    case 2:
      return "Cloudy";
    case 3:
      return "Rainy";
    case 4:
      return "Snowy";
    default:
      return null;
  }
}

/**
 * Decode Uma Musume RoomMatch `groundCondition` integer enum.
 */
export function decodeRoomGroundCondition(ground?: number | null): string | null {
  switch (ground) {
    case 1:
      return "Firm";
    case 2:
      return "Good";
    case 3:
      return "Soft";
    case 4:
      return "Heavy";
    default:
      return null;
  }
}
