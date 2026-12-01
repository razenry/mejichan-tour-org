import type { OverlayData } from "@/lib/useOverlayRealtime";

export type ParticipantDisplayMode = "individual" | "team";
export type LayoutPreset = "compact" | "balanced" | "comfortable";
export type SizeToken = "sm" | "md" | "lg";
export type SpacingToken = "tight" | "normal" | "relaxed";
export type OverlayAlignment =
  | "top-left"
  | "top-center"
  | "top-right"
  | "center"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export interface RunningStyleMeta {
  code: string;
  label: string;
  shortLabel: string;
  bg: string;
  text: string;
  border: string;
}

export const RUNNING_STYLE_OPTIONS = [
  { value: "", label: "Auto (from Outfit)" },
  { value: "Front", label: "Front Runner (Nige)" },
  { value: "Pace", label: "Pace Chaser (Senko)" },
  { value: "Late", label: "Late Surger (Sashi)" },
  { value: "End", label: "End Closer (Oikomi)" },
] as const;

export function normalizeRunningStyle(raw?: string | number | null): RunningStyleMeta | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().toLowerCase();
  if (!s) return null;

  if (s === "1" || s.includes("front") || s.includes("nige") || s.includes("runner")) {
    return {
      code: "Front",
      label: "Front",
      shortLabel: "FRT",
      bg: "#FEF3C7",
      text: "#92400E",
      border: "#F59E0B",
    };
  }
  if (s === "2" || s.includes("pace") || s.includes("senko") || s.includes("leader")) {
    return {
      code: "Pace",
      label: "Pace",
      shortLabel: "PAC",
      bg: "#DCFCE7",
      text: "#166534",
      border: "#22C55E",
    };
  }
  if (s === "3" || s.includes("late") || s.includes("sashi") || s.includes("betweener")) {
    return {
      code: "Late",
      label: "Late",
      shortLabel: "LAT",
      bg: "#DBEAFE",
      text: "#1E40AF",
      border: "#3B82F6",
    };
  }
  if (s === "4" || s.includes("end") || s.includes("oikomi") || s.includes("chaser")) {
    return {
      code: "End",
      label: "End",
      shortLabel: "END",
      bg: "#FCE7F3",
      text: "#9D174D",
      border: "#EC4899",
    };
  }

  const label = String(raw).trim();
  return {
    code: label,
    label,
    shortLabel: label.slice(0, 3).toUpperCase(),
    bg: "#E2E8F0",
    text: "#334155",
    border: "#94A3B8",
  };
}

export function getGateBadgeStyle(gate: number): { bg: string; text: string; border: string } {
  switch (gate) {
    case 1:
      return { bg: "#FFFFFF", text: "#111827", border: "#CBD5E1" };
    case 2:
      return { bg: "#1F2937", text: "#FFFFFF", border: "#4B5563" };
    case 3:
      return { bg: "#DC2626", text: "#FFFFFF", border: "#F87171" };
    case 4:
      return { bg: "#2563EB", text: "#FFFFFF", border: "#60A5FA" };
    case 5:
      return { bg: "#FACC15", text: "#111827", border: "#EAB308" };
    case 6:
      return { bg: "#16A34A", text: "#FFFFFF", border: "#4ADE80" };
    case 7:
      return { bg: "#F97316", text: "#FFFFFF", border: "#FB923C" };
    case 8:
      return { bg: "#EC4899", text: "#FFFFFF", border: "#F472B6" };
    default:
      return { bg: "#246B4B", text: "#FFFFFF", border: "#7BCB9A" };
  }
}

export interface NormalizedParticipant {
  id: string;
  playerId: string;
  playerName: string;
  teamId: string | null;
  teamName: string;
  teamShortName: string | null;
  teamColor: string;
  teamLogoUrl: string | null;
  teamOrder: number;
  order: number;
  gateNumber: number | null;
  runningStyle: RunningStyleMeta | null;
  uma: {
    characterName: string;
    characterNameJp: string;
    outfitName: string | null;
    avatarImg: string;
    accentColor: string | null;
  } | null;
}

export interface TeamGroupData {
  teamId: string;
  teamName: string;
  teamShortName: string | null;
  teamColor: string;
  teamLogoUrl: string | null;
  teamOrder: number;
  participants: NormalizedParticipant[];
}

export function resolveEffectiveDisplayMode(data: OverlayData): ParticipantDisplayMode | null {
  const allowIndividual = data.enableIndividualMode ?? true;
  const allowTeam = data.enableTeamMode ?? true;

  if (!allowIndividual && !allowTeam) {
    return null;
  }
  if (allowIndividual && !allowTeam) {
    return "individual";
  }
  if (!allowIndividual && allowTeam) {
    return "team";
  }
  return data.participantDisplayMode === "individual" ? "individual" : "team";
}

function sortByGateOrOrder(a: NormalizedParticipant, b: NormalizedParticipant): number {
  const ga = a.gateNumber ?? Number.MAX_SAFE_INTEGER;
  const gb = b.gateNumber ?? Number.MAX_SAFE_INTEGER;
  if (ga !== gb) return ga - gb;
  if (a.order !== b.order) return a.order - b.order;
  return a.playerName.localeCompare(b.playerName);
}

/**
 * Extracts a deduplicated list of participants (1 Uma per player, up to 18) from OverlayData
 * without mutating any DB records. Every valid participant is preserved and never silently hidden.
 */
export function extractMatchParticipants(data: OverlayData): {
  participants: NormalizedParticipant[];
  teams: TeamGroupData[];
} {
  const match = data.currentMatch;
  const tournament = data.tournament;
  if (!match) {
    return { participants: [], teams: [] };
  }

  const teamOrderMap = new Map<string, number>();
  (match.matchTeams ?? []).forEach((mt, idx) => {
    teamOrderMap.set(mt.team.id, mt.order ?? idx + 1);
  });
  (tournament?.teams ?? []).forEach((t, idx) => {
    if (!teamOrderMap.has(t.id)) {
      teamOrderMap.set(t.id, t.order ?? idx + 1);
    }
  });

  const list: NormalizedParticipant[] = [];
  const seenPlayerIds = new Set<string>();

  if (match.participants && match.participants.length > 0) {
    for (const p of match.participants) {
      if (p.status === "withdrawn") continue;
      if (seenPlayerIds.has(p.playerId)) continue;
      seenPlayerIds.add(p.playerId);

      const umaSel = p.uma || (match.memberUmas ?? []).find((u) => u.playerId === p.playerId);
      const char = umaSel?.character;
      const outfit = umaSel?.outfit;
      const avatarImg = outfit?.thumbImg || char?.thumbImg || "";
      const outfitName = outfit?.outfitName || outfit?.titleEn || null;
      const rawStyle = umaSel?.runningStyle ?? outfit?.runningStyle ?? null;

      list.push({
        id: p.id,
        playerId: p.playerId,
        playerName: p.player?.name || "Unknown Player",
        teamId: p.teamId || null,
        teamName: p.team?.name || "Individual",
        teamShortName: p.team?.shortName ?? null,
        teamColor: p.team?.color || "#246B4B",
        teamLogoUrl: p.team?.logoUrl ?? null,
        teamOrder: p.teamId ? (teamOrderMap.get(p.teamId) ?? 999) : 9999,
        order: p.order ?? list.length,
        gateNumber: p.gateNumber ?? umaSel?.gateNumber ?? null,
        runningStyle: normalizeRunningStyle(rawStyle),
        uma: char
          ? {
              characterName: char.nameEn,
              characterNameJp: char.nameJp,
              outfitName,
              avatarImg,
              accentColor: char.colorMain || null,
            }
          : null,
      });
    }
  }

  // Fallback for teams/members with MemberUma or matchTeams when MatchParticipant rows are sparse
  const displayTeams =
    match.matchTeams && match.matchTeams.length > 0
      ? match.matchTeams.map((mt) => mt.team)
      : (tournament?.teams ?? []);

  for (const team of displayTeams) {
    for (const member of team.members ?? []) {
      const p = member.player;
      if (!p || seenPlayerIds.has(p.id)) continue;
      const umaSel = (match.memberUmas ?? []).find((u) => u.playerId === p.id);
      if (!umaSel && list.length > 0) continue;
      seenPlayerIds.add(p.id);

      const char = umaSel?.character;
      const outfit = umaSel?.outfit;
      const avatarImg = outfit?.thumbImg || char?.thumbImg || "";
      const outfitName = outfit?.outfitName || outfit?.titleEn || null;
      const rawStyle = umaSel?.runningStyle ?? outfit?.runningStyle ?? null;

      list.push({
        id: p.id,
        playerId: p.id,
        playerName: p.name,
        teamId: team.id,
        teamName: team.name,
        teamShortName: team.shortName ?? null,
        teamColor: team.color || "#246B4B",
        teamLogoUrl: team.logoUrl ?? null,
        teamOrder: teamOrderMap.get(team.id) ?? 999,
        order: member.order ?? list.length,
        gateNumber: umaSel?.gateNumber ?? null,
        runningStyle: normalizeRunningStyle(rawStyle),
        uma: char
          ? {
              characterName: char.nameEn,
              characterNameJp: char.nameJp,
              outfitName,
              avatarImg,
              accentColor: char.colorMain || null,
            }
          : null,
      });
    }
  }

  const clamped = list.slice(0, 18);
  const sortedIndividual = [...clamped].sort(sortByGateOrOrder);

  // Group by team (never reserve empty team containers for teams with 0 participants)
  const groupMap = new Map<string, TeamGroupData>();
  for (const p of clamped) {
    const key = p.teamId || "__unassigned__";
    let group = groupMap.get(key);
    if (!group) {
      group = {
        teamId: key,
        teamName: p.teamId ? p.teamName : "Solo Participants",
        teamShortName: p.teamId ? p.teamShortName : "SOLO",
        teamColor: p.teamColor,
        teamLogoUrl: p.teamLogoUrl,
        teamOrder: p.teamOrder,
        participants: [],
      };
      groupMap.set(key, group);
    }
    group.participants.push(p);
  }

  const teams = Array.from(groupMap.values())
    .sort((a, b) => a.teamOrder - b.teamOrder || a.teamName.localeCompare(b.teamName))
    .map((g) => ({
      ...g,
      participants: [...g.participants].sort(sortByGateOrOrder),
    }));

  return {
    participants: sortedIndividual,
    teams,
  };
}

export interface ComputedLayoutMetrics {
  canvasWidth: number;
  canvasHeight: number;
  maxWidth: number;
  maxHeight: number;
  individualColumns: number;
  teamGridColumns: number;
  portraitPx: number;
  gatePx: number;
  gapPx: number;
  teamGapPx: number;
  cardPadX: number;
  cardPadY: number;
  playerFontPx: number;
  umaFontPx: number;
  metaFontPx: number;
  cardWidthPx: number;
  cardMinWidthPx: number;
  cardMaxWidthPx: number;
}

export interface LayoutComputeInput {
  participantCount: number;
  teamCount: number;
  maxTeamSize: number;
  mode: ParticipantDisplayMode;
  canvasPreset?: "1080p" | "720p" | "vertical";
  layoutPreset?: LayoutPreset;
  displayDensity?: "compact" | "balanced" | "spacious";
  autoFit?: boolean;
  gridColumns?: number | null;
  portraitSize?: SizeToken;
  cardSpacing?: SpacingToken;
  textSize?: SizeToken;
  maxOverlayWidth?: number | null;
  maxOverlayHeight?: number | null;
}

export function getCanvasDimensions(preset?: "1080p" | "720p" | "vertical"): {
  width: number;
  height: number;
} {
  if (preset === "720p") return { width: 1280, height: 720 };
  if (preset === "vertical") return { width: 1080, height: 1920 };
  return { width: 1920, height: 1080 };
}

export function computeOverlayLayout(input: LayoutComputeInput): ComputedLayoutMetrics {
  const { width: canvasWidth, height: canvasHeight } = getCanvasDimensions(input.canvasPreset);
  const is720p = input.canvasPreset === "720p";
  const isVertical = input.canvasPreset === "vertical";
  const count = Math.max(1, input.participantCount);
  const autoFit = input.autoFit ?? true;

  // Map legacy displayDensity if layoutPreset not explicitly changed
  const preset: LayoutPreset =
    input.layoutPreset ||
    (input.displayDensity === "compact"
      ? "compact"
      : input.displayDensity === "spacious"
      ? "comfortable"
      : "balanced");

  // Base scale factors by preset
  const presetScale = preset === "compact" ? 0.9 : preset === "comfortable" ? 1.12 : 1;
  const canvasScale = is720p ? 0.82 : 1;
  const denseScale = autoFit && count > 12 ? 0.88 : autoFit && count > 9 ? 0.94 : 1;

  // Portrait size — clearly distinguishable across sm / md / lg
  const basePortrait =
    input.portraitSize === "sm" ? 30 : input.portraitSize === "lg" ? 58 : 44;
  const portraitPx = Math.max(
    26,
    Math.min(72, Math.round(basePortrait * canvasScale * (autoFit ? denseScale : 1)))
  );

  const gatePx = Math.max(20, Math.min(32, Math.round(portraitPx * 0.56)));

  // Spacing — clearly distinguishable across tight / normal / relaxed
  const baseGap =
    input.cardSpacing === "tight" ? 4 : input.cardSpacing === "relaxed" ? 16 : 9;
  const gapPx = Math.max(3, Math.round(baseGap * canvasScale));
  const teamGapPx = Math.max(5, Math.round((baseGap + 4) * canvasScale));

  const cardPadX = Math.max(
    6,
    Math.round(
      (input.cardSpacing === "tight"
        ? 7
        : input.cardSpacing === "relaxed"
        ? 14
        : 10) * canvasScale
    )
  );
  const cardPadY = Math.max(
    4,
    Math.round(
      (input.cardSpacing === "tight"
        ? 4
        : input.cardSpacing === "relaxed"
        ? 10
        : 7) * canvasScale
    )
  );

  // Typography — clearly distinguishable across sm / md / lg while staying readable
  const playerBase = input.textSize === "sm" ? 11.5 : input.textSize === "lg" ? 16.5 : 13.5;
  const umaBase = input.textSize === "sm" ? 10 : input.textSize === "lg" ? 14 : 12;
  const metaBase = input.textSize === "sm" ? 9 : input.textSize === "lg" ? 12 : 10.5;

  const playerFontPx = Math.max(10, Math.min(19, Math.round(playerBase * canvasScale)));
  const umaFontPx = Math.max(9, Math.min(16, Math.round(umaBase * canvasScale)));
  const metaFontPx = Math.max(8, Math.min(14, Math.round(metaBase * canvasScale)));

  // Individual column count (content-driven, or exact manual override)
  let individualColumns: number;
  if (input.gridColumns && input.gridColumns >= 1 && input.gridColumns <= 9) {
    individualColumns = Math.min(count, input.gridColumns);
  } else if (isVertical) {
    if (count <= 2) individualColumns = count;
    else if (count <= 6) individualColumns = 2;
    else individualColumns = 3;
  } else {
    if (count === 1) individualColumns = 1;
    else if (count <= 3) individualColumns = count;
    else if (count <= 6) individualColumns = 3;
    else if (count <= 9) individualColumns = 3;
    else if (count <= 12) individualColumns = 4;
    else individualColumns = is720p ? 5 : 6;
  }

  // Team outer grid column count (honors manual gridColumns directly in Team Mode!)
  const teamCount = Math.max(1, input.teamCount);
  let teamGridColumns: number;
  if (input.gridColumns && input.gridColumns >= 1 && input.gridColumns <= 9) {
    teamGridColumns = Math.min(teamCount, input.gridColumns);
  } else if (isVertical) {
    teamGridColumns = Math.min(teamCount, 2);
  } else if (is720p) {
    teamGridColumns = Math.min(teamCount, 4);
  } else {
    teamGridColumns = Math.min(teamCount, 5);
  }

  // Uniform card width so every participant container has the exact same size
  const safeMarginX = is720p ? 32 : 56;
  const safeMarginY = is720p ? 32 : 56;
  const defaultMaxW = canvasWidth - safeMarginX;
  const defaultMaxH = Math.round(canvasHeight * 0.82);

  const maxWidth =
    input.maxOverlayWidth && input.maxOverlayWidth >= 240
      ? Math.min(canvasWidth - 16, input.maxOverlayWidth)
      : defaultMaxW;
  const maxHeight =
    input.maxOverlayHeight && input.maxOverlayHeight >= 120
      ? Math.min(canvasHeight - safeMarginY, input.maxOverlayHeight)
      : defaultMaxH;

  const baseCardWidth = is720p ? 248 : 308;
  const textWidthBonus = input.textSize === "lg" ? 28 : input.textSize === "sm" ? -18 : 0;
  let cardWidthPx = Math.round((baseCardWidth + textWidthBonus) * presetScale);

  // When Auto Fit is enabled, smoothly scale cardWidthPx to fit all active columns inside maxWidth
  if (autoFit) {
    const containerOverhead = Math.max(6, gapPx) * 2 + 8;
    if (input.mode === "individual" && individualColumns > 0) {
      const maxAllowed = Math.floor(
        (maxWidth - containerOverhead - gapPx * (individualColumns - 1)) / individualColumns
      );
      if (maxAllowed >= 150) {
        cardWidthPx = Math.min(cardWidthPx, maxAllowed);
      }
    } else if (input.mode === "team" && teamGridColumns > 0) {
      const teamInnerOverhead = Math.max(6, gapPx) * 2 + 4;
      const maxAllowed = Math.floor(
        (maxWidth - teamGapPx * (teamGridColumns - 1)) / teamGridColumns - teamInnerOverhead
      );
      if (maxAllowed >= 155) {
        cardWidthPx = Math.min(cardWidthPx, maxAllowed);
      }
    }
  }

  const cardMinWidthPx = cardWidthPx;
  const cardMaxWidthPx = cardWidthPx;

  return {
    canvasWidth,
    canvasHeight,
    maxWidth,
    maxHeight,
    individualColumns,
    teamGridColumns,
    portraitPx,
    gatePx,
    gapPx,
    teamGapPx,
    cardPadX,
    cardPadY,
    playerFontPx,
    umaFontPx,
    metaFontPx,
    cardWidthPx,
    cardMinWidthPx,
    cardMaxWidthPx,
  };
}

/**
 * Determines internal columns inside a single TeamCompactGroup based on THAT team's
 * actual participant count (so a 1-player or 3-player team stays compact and an
 * 18-player team cleanly fits without vertical clipping).
 */
export function computeTeamInternalColumns(
  teamMemberCount: number,
  totalTeams: number,
  canvasPreset?: "1080p" | "720p" | "vertical",
  manualColumns?: number | null
): number {
  if (manualColumns && manualColumns >= 1 && manualColumns <= 6 && totalTeams === 1) {
    return Math.min(teamMemberCount, manualColumns);
  }
  if (teamMemberCount <= 1) return 1;
  if (canvasPreset === "vertical") {
    return teamMemberCount <= 4 ? 1 : 2;
  }
  if (totalTeams === 1) {
    if (teamMemberCount <= 3) return teamMemberCount;
    if (teamMemberCount <= 6) return 3;
    if (teamMemberCount <= 12) return 4;
    return canvasPreset === "720p" ? 5 : 6;
  }
  if (teamMemberCount <= 4) return 1;
  if (teamMemberCount <= 10) return 2;
  return 3;
}

export function getAlignmentClasses(align?: OverlayAlignment | string | null): {
  justify: string;
  items: string;
} {
  switch (align) {
    case "top-left":
      return { justify: "justify-start", items: "items-start" };
    case "top-center":
      return { justify: "justify-center", items: "items-start" };
    case "top-right":
      return { justify: "justify-end", items: "items-start" };
    case "center":
      return { justify: "justify-center", items: "items-center" };
    case "bottom-center":
      return { justify: "justify-center", items: "items-end" };
    case "bottom-right":
      return { justify: "justify-end", items: "items-end" };
    case "bottom-left":
    default:
      return { justify: "justify-start", items: "items-end" };
  }
}

export const DEFAULT_OVERLAY_LAYOUT_RESET = {
  participantDisplayMode: "team" as const,
  enableIndividualMode: true,
  enableTeamMode: true,
  showRunningStyle: true,
  showTeamLogo: true,
  showTeamColor: true,
  showPortrait: true,
  showGateNumbers: true,
  showPlayerName: true,
  showUmaName: true,
  showOutfitName: true,
  showTeamName: true,
  layoutPreset: "balanced" as const,
  displayDensity: "balanced" as const,
  autoFit: true,
  gridColumns: null,
  portraitSize: "md" as const,
  cardSpacing: "normal" as const,
  textSize: "md" as const,
  overlayAlign: "bottom-left" as const,
  maxOverlayWidth: null,
  maxOverlayHeight: null,
  opaqueBackground: false,
  umaImageStyle: "portrait" as const,
  canvasPreset: "1080p" as const,
};
