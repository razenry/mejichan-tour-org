import { z } from "zod";

export const TournamentSchema = z.object({
  name: z.string().min(1, "Tournament name is required").max(100),
  day: z.string().optional().default("Day 1"),
  stage: z.string().optional().default("Group Stage"),
  status: z.enum(["Upcoming", "Live", "Completed"]).default("Upcoming"),
  maxPlayersPerMatch: z.number().int().min(1).max(18).optional(),
  maxPlayersPerTeam: z.number().int().min(1).max(18).optional(),
});

// Partial update schemas MUST NOT carry .default(...), otherwise Zod fills omitted fields
// with defaults and silently overwrites saved database values!
export const TournamentUpdateSchema = z.object({
  name: z.string().min(1, "Tournament name is required").max(100).optional(),
  day: z.string().optional().nullable(),
  stage: z.string().optional().nullable(),
  status: z.enum(["Upcoming", "Live", "Completed"]).optional(),
  maxPlayersPerMatch: z.number().int().min(1).max(18).optional(),
  maxPlayersPerTeam: z.number().int().min(1).max(18).optional(),
});

export const GroupSchema = z.object({
  tournamentId: z.string().min(1),
  name: z.string().min(1, "Group name is required").max(50),
  order: z.number().int().min(1).default(1),
});

export const GroupUpdateSchema = z.object({
  name: z.string().min(1, "Group name is required").max(50).optional(),
  order: z.number().int().min(1).optional(),
});

export const MatchSchema = z.object({
  groupId: z.string().min(1),
  matchNumber: z.number().int().min(1).default(1),
  title: z.string().optional().nullable(),
  status: z.enum(["Draft", "Preparing", "Ready", "Upcoming", "Live", "Completed"]).default("Upcoming"),
  raceType: z.enum(["Sprint", "Mile", "Medium", "Long", "Dirt"]).default("Medium"),
  trackName: z.string().min(1, "Track name is required"),
  distance: z.number().int().min(800).max(4000).default(2400),
  surface: z.enum(["Turf", "Dirt"]).default("Turf"),
  weather: z.enum(["Sunny", "Cloudy", "Rainy", "Snowy"]).default("Sunny"),
  trackCondition: z.enum(["Firm", "Good", "Yielding", "Soft", "Heavy", "Bad"]).default("Good"),
  teamIds: z.array(z.string()).max(18).optional(),
});

export const MatchUpdateSchema = z.object({
  groupId: z.string().min(1).optional(),
  matchNumber: z.number().int().min(1).optional(),
  title: z.string().optional().nullable(),
  status: z.enum(["Draft", "Preparing", "Ready", "Upcoming", "Live", "Completed"]).optional(),
  raceType: z.enum(["Sprint", "Mile", "Medium", "Long", "Dirt"]).optional(),
  trackName: z.string().min(1, "Track name is required").optional(),
  distance: z.number().int().min(800).max(4000).optional(),
  surface: z.enum(["Turf", "Dirt"]).optional(),
  weather: z.enum(["Sunny", "Cloudy", "Rainy", "Snowy"]).optional(),
  trackCondition: z.enum(["Firm", "Good", "Yielding", "Soft", "Heavy", "Bad"]).optional(),
  teamIds: z.array(z.string()).max(18).optional(),
});

export const TeamSchema = z.object({
  tournamentId: z.string().min(1),
  name: z.string().min(1, "Team name is required").max(50),
  shortName: z.string().max(12).optional().nullable(),
  color: z
    .string()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Must be valid hex color")
    .default("#E11D48"),
  logoUrl: z.string().optional().nullable(),
  order: z.number().int().default(0),
});

export const TeamUpdateSchema = z.object({
  name: z.string().min(1, "Team name is required").max(50).optional(),
  shortName: z.string().max(12).optional().nullable(),
  color: z
    .string()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Must be valid hex color")
    .optional(),
  logoUrl: z.string().optional().nullable(),
  order: z.number().int().optional(),
});

export const PlayerSchema = z.object({
  name: z.string().min(1, "Player name is required").max(50),
  teamId: z.string().min(1),
});

// One Uma per player per match. The participant is created if it does not exist yet.
export const AssignUmaSchema = z.object({
  matchId: z.string().min(1),
  teamId: z.string().min(1),
  playerId: z.string().min(1),
  charaId: z.number().int().positive(),
  outfitId: z.number().int().positive().optional().nullable(),
  gateNumber: z.number().int().min(1).max(18).optional().nullable(),
  runningStyle: z.string().max(24).optional().nullable(),
});

// Reorder participants (players) within a match/team.
export const ReorderParticipantsSchema = z.object({
  matchId: z.string().min(1),
  teamId: z.string().min(1),
  orders: z
    .array(
      z.object({
        participantId: z.string().min(1),
        order: z.number().int().min(0).max(17),
      })
    )
    .min(1),
});

export const UpdateGateSchema = z
  .object({
    participantId: z.string().min(1).optional(),
    memberUmaId: z.string().min(1).optional(),
    gateNumber: z.number().int().min(1).max(18).optional().nullable(),
    runningStyle: z.string().max(24).optional().nullable(),
  })
  .refine((d) => Boolean(d.participantId || d.memberUmaId), {
    message: "participantId or memberUmaId is required",
  });

export const AddParticipantSchema = z.object({
  matchId: z.string().min(1),
  teamId: z.string().min(1),
  playerId: z.string().min(1),
  gateNumber: z.number().int().min(1).max(18).optional().nullable(),
});

export const MatchResultSchema = z.object({
  matchId: z.string().min(1),
  results: z.array(
    z.object({
      playerId: z.string().min(1),
      characterId: z.string().optional().nullable(),
      rank: z.number().int().min(1).max(18),
      points: z.number().int().min(0).default(0),
      time: z.string().optional().nullable(),
      categoryStats: z.string().optional().nullable(),
    })
  ),
});

const HexColorSchema = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Must be a valid hex color");

export const CustomThemeSchema = z.object({
  primary: HexColorSchema.optional(),
  secondary: HexColorSchema.optional(),
  accent: HexColorSchema.optional(),
  background: HexColorSchema.optional(),
  surface: HexColorSchema.optional(),
  text: HexColorSchema.optional(),
  border: HexColorSchema.optional(),
});

export const BigThreeSlotSchema = z.object({
  slot: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  id: z.string().min(1).max(120),
  charaName: z.string().min(1).max(120),
  trainerName: z.string().min(1).max(120),
  teamName: z.string().max(80).optional().nullable(),
  teamColor: z.string().max(24).optional().nullable(),
  outfitName: z.string().max(120).optional().nullable(),
  portraitUrl: z.string().max(512).optional().nullable(),
  runningStyle: z.string().max(32).optional().nullable(),
  source: z.enum(["room_roster", "match_roster"]),
  viewerId: z.number().int().optional().nullable(),
  charaId: z.number().int().optional().nullable(),
  cardId: z.number().int().optional().nullable(),
  participantId: z.string().optional().nullable(),
  rankScore: z.number().int().optional().nullable(),
  rank: z.number().int().optional().nullable(),
  totalStats: z.number().int().optional().nullable(),
  stats: z
    .object({
      speed: z.number().int().optional().nullable(),
      stamina: z.number().int().optional().nullable(),
      power: z.number().int().optional().nullable(),
      guts: z.number().int().optional().nullable(),
      wiz: z.number().int().optional().nullable(),
    })
    .optional()
    .nullable(),
  aptitudes: z
    .object({
      turf: z.number().int().optional().nullable(),
      dirt: z.number().int().optional().nullable(),
      sprint: z.number().int().optional().nullable(),
      mile: z.number().int().optional().nullable(),
      medium: z.number().int().optional().nullable(),
      long: z.number().int().optional().nullable(),
      front: z.number().int().optional().nullable(),
      pace: z.number().int().optional().nullable(),
      late: z.number().int().optional().nullable(),
      end: z.number().int().optional().nullable(),
    })
    .optional()
    .nullable(),
  skills: z
    .array(
      z.object({
        skillId: z.number().int().positive(),
        level: z.number().int().optional().nullable(),
        name: z.string().max(120).optional().nullable(),
        rarity: z.number().int().optional().nullable(),
        kind: z.string().max(32).optional().nullable(),
        iconId: z.number().int().optional().nullable(),
      })
    )
    .max(64)
    .optional(),
  analysisReason: z.string().max(160).optional().nullable(),
});

export const PreRaceBigThreeSchema = z.object({
  matchId: z.string().optional().nullable(),
  roomId: z.string().optional().nullable(),
  selectionMethod: z
    .enum(["manual", "random", "seeded", "rating", "stats", "balanced"])
    .default("manual"),
  selectedAt: z.string(),
  confirmedBy: z.string().min(1).max(64),
  entries: z.array(BigThreeSlotSchema).min(1).max(3),
});

export const ScoringRulesSchema = z.object({
  version: z.number().int().min(1).optional(),
  pointsByRank: z.array(z.number().int().min(0).max(1000)).min(1).max(18),
  defaultPoints: z.number().int().min(0).max(1000).default(0),
  dnfPoints: z.number().int().min(0).max(1000).optional().default(0),
  dqPoints: z.number().int().min(0).max(1000).optional().default(0),
});

export const PresentationModeSchema = z.enum([
  "idle",
  "lobby",
  "pre_race_spotlight",
  "live",
  "result",
  "post_race_spotlight",
  "standings",
  "next_match",
  "profile",
  "spotlight",
]);

// Pure partial update schema (ZERO .default() calls so omitted fields stay undefined!)
export const OverlaySettingsUpdateSchema = z.object({
  tournamentId: z.string().min(1).optional(),
  currentMatchId: z.string().optional().nullable(),
  overlayMode: PresentationModeSchema.optional(),
  preRaceBigThree: PreRaceBigThreeSchema.optional().nullable(),
  idleAnnouncement: z.string().max(240).optional().nullable(),
  idleShowStandings: z.boolean().optional(),
  focusedCharacterId: z.string().optional().nullable(),
  focusedPlayerId: z.string().optional().nullable(),
  focusedUmaKey: z.string().max(160).optional().nullable(),
  focusedResultRank: z.number().int().min(1).max(18).optional().nullable(),
  bigThreeRevealStep: z.number().int().min(0).max(3).optional().nullable(),
  showRosterPanel: z.boolean().optional(),
  showEventHeader: z.boolean().optional(),
  showTournamentHeader: z.boolean().optional(),
  showTrackInfo: z.boolean().optional(),
  showGateNumbers: z.boolean().optional(),
  canvasPreset: z.enum(["1080p", "720p", "vertical"]).optional(),
  umaVisibility: z
    .enum(["portrait_only", "name_only", "portrait_name", "portrait_name_outfit", "full"])
    .optional(),
  umaImageStyle: z.enum(["portrait", "square", "circle", "render"]).optional(),
  displayDensity: z.enum(["compact", "balanced", "spacious"]).optional(),
  showUmaName: z.boolean().optional(),
  showOutfitName: z.boolean().optional(),
  showPlayerName: z.boolean().optional(),
  showTeamName: z.boolean().optional(),
  showSkills: z.boolean().optional(),
  participantDisplayMode: z.enum(["individual", "team"]).optional(),
  enableIndividualMode: z.boolean().optional(),
  enableTeamMode: z.boolean().optional(),
  showRunningStyle: z.boolean().optional(),
  showTeamLogo: z.boolean().optional(),
  showTeamColor: z.boolean().optional(),
  showPortrait: z.boolean().optional(),
  layoutPreset: z.enum(["compact", "balanced", "comfortable"]).optional(),
  autoFit: z.boolean().optional(),
  gridColumns: z.number().int().min(1).max(9).optional().nullable(),
  portraitSize: z.enum(["sm", "md", "lg"]).optional(),
  cardSpacing: z.enum(["tight", "normal", "relaxed"]).optional(),
  textSize: z.enum(["sm", "md", "lg"]).optional(),
  overlayAlign: z
    .enum([
      "top-left",
      "top-center",
      "top-right",
      "center",
      "bottom-left",
      "bottom-center",
      "bottom-right",
    ])
    .optional(),
  maxOverlayWidth: z.number().int().min(240).max(1920).optional().nullable(),
  maxOverlayHeight: z.number().int().min(120).max(1920).optional().nullable(),
  opaqueBackground: z.boolean().optional(),
  overlayThemePreset: z
    .enum(["broadcast-dark", "fresh-green", "forest", "mint", "ocean", "sunset", "dark", "custom"])
    .optional(),
  overlayCustomTheme: CustomThemeSchema.optional().nullable(),
  // Spotlight & Global Animation settings
  activeSpotlightConfigId: z.string().optional().nullable(),
  animationsEnabled: z.boolean().optional(),
  idleAnimationsEnabled: z.boolean().optional(),
  floatingAnimationsEnabled: z.boolean().optional(),
  animationPreset: z.enum(["minimal", "balanced", "dynamic"]).optional(),
  transitionStyle: z
    .enum(["fade", "slide", "scale", "reveal", "fade-slide", "crossfade"])
    .optional(),
  transitionDurationMs: z.number().int().min(180).max(1000).optional(),
  animationIntensity: z.enum(["subtle", "normal", "expressive"]).optional(),
  reducedMotion: z.boolean().optional(),
  perOverlayAnimations: z
    .record(
      z.string(),
      z.object({
        transitions: z.boolean().optional(),
        idle: z.boolean().optional(),
      })
    )
    .optional()
    .nullable(),
});

export const OverlaySettingsSchema = OverlaySettingsUpdateSchema.extend({
  tournamentId: z.string().min(1),
});

// =========================================================================
// UMA SKILL SCHEMAS (Manual-First + Optional Verified Open-Source Import)
// =========================================================================
export const UmaSkillCreateSchema = z.object({
  nameEn: z.string().min(1, "Skill name is required").max(120),
  nameJp: z.string().max(120).optional().nullable(),
  localizedName: z.string().max(120).optional().nullable(),
  description: z.string().max(500).optional().nullable(),
  activationCondition: z.string().max(300).optional().nullable(),
  effectDescription: z.string().max(300).optional().nullable(),
  duration: z.string().max(60).optional().nullable(),
  cooldown: z.string().max(60).optional().nullable(),
  category: z.string().max(60).optional().nullable(),
  skillType: z.string().max(60).optional().nullable(),
  verificationStatus: z.enum(["verified", "unverified"]).optional().default("unverified"),
});

export const UmaSkillUpdateSchema = z.object({
  nameEn: z.string().min(1, "Skill name is required").max(120).optional(),
  nameJp: z.string().max(120).optional().nullable(),
  localizedName: z.string().max(120).optional().nullable(),
  description: z.string().max(500).optional().nullable(),
  activationCondition: z.string().max(300).optional().nullable(),
  effectDescription: z.string().max(300).optional().nullable(),
  duration: z.string().max(60).optional().nullable(),
  cooldown: z.string().max(60).optional().nullable(),
  category: z.string().max(60).optional().nullable(),
  skillType: z.string().max(60).optional().nullable(),
  verificationStatus: z.enum(["verified", "unverified"]).optional(),
});

export const SkillImportSchema = z.object({
  sourceName: z.string().min(1).max(60).default("newmamusume"),
  sourceVersion: z.string().max(60).optional().nullable(),
  endpointUrl: z.string().url().optional().nullable(),
  rawItems: z.array(z.record(z.string(), z.unknown())).max(500).optional(),
});

// =========================================================================
// UMA SPOTLIGHT SCHEMAS
// =========================================================================
export const SpotlightConfigCreateSchema = z.object({
  tournamentId: z.string().min(1),
  name: z.string().min(1, "Spotlight name is required").max(100),
  description: z.string().max(300).optional().nullable(),
  presentationMode: z.enum(["single", "sequential", "multi"]).default("single"),
  displayDurationSec: z.number().int().min(3).max(60).default(8),
  autoAdvance: z.boolean().default(false),
  loop: z.boolean().default(true),
});

export const SpotlightConfigUpdateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(300).optional().nullable(),
  presentationMode: z.enum(["single", "sequential", "multi"]).optional(),
  status: z.enum(["draft", "published"]).optional(),
  isActive: z.boolean().optional(),
  autoAdvance: z.boolean().optional(),
  displayDurationSec: z.number().int().min(3).max(60).optional(),
  loop: z.boolean().optional(),
  activeEntryIndex: z.number().int().min(0).max(50).optional(),
  isPaused: z.boolean().optional(),
  showTeam: z.boolean().optional(),
  showRunningStyle: z.boolean().optional(),
  showSkills: z.boolean().optional(),
  showTrainerSubtitle: z.boolean().optional(),
  showDescription: z.boolean().optional(),
});

export const SpotlightEntryAddSchema = z.object({
  configurationId: z.string().min(1),
  items: z
    .array(
      z.object({
        outfitDbId: z.string().min(1).optional(),
        charaId: z.number().int().positive().optional(),
        outfitId: z.number().int().positive().optional().nullable(),
        playerId: z.string().optional().nullable(),
      })
    )
    .min(1)
    .max(30),
});

export const SpotlightSkillAssignmentInputSchema = z.object({
  skillId: z.string().min(1),
  customDescription: z.string().max(300).optional().nullable(),
  displayOrder: z.number().int().min(0).max(50),
  isHighlighted: z.boolean().default(false),
});

export const UmaAptitudesSchema = z
  .object({
    surface: z.enum(["S", "A", "B", "C", "D", "E", "F", "G"]).optional().nullable(),
    distance: z.enum(["S", "A", "B", "C", "D", "E", "F", "G"]).optional().nullable(),
    style: z.enum(["S", "A", "B", "C", "D", "E", "F", "G"]).optional().nullable(),
  })
  .optional()
  .nullable();

export const UmaStatsSchema = z
  .object({
    rank: z.string().max(12).optional().nullable(),
    score: z.number().int().min(0).max(999999).optional().nullable(),
    popularity: z.number().int().min(1).max(18).optional().nullable(),
    speed: z.number().int().min(0).max(3000).optional().nullable(),
    stamina: z.number().int().min(0).max(3000).optional().nullable(),
    power: z.number().int().min(0).max(3000).optional().nullable(),
    guts: z.number().int().min(0).max(3000).optional().nullable(),
    wisdom: z.number().int().min(0).max(3000).optional().nullable(),
  })
  .optional()
  .nullable();

export const SpotlightEntryUpdateSchema = z.object({
  entryId: z.string().min(1),
  playerId: z.string().optional().nullable(),
  customTrainerName: z.string().max(80).optional().nullable(),
  customTrainerSubtitle: z.string().max(120).optional().nullable(),
  customTrainerAvatar: z.string().optional().nullable(),
  customDescription: z.string().max(400).optional().nullable(),
  runningStyle: z.string().max(30).optional().nullable(),
  umaAptitudes: UmaAptitudesSchema,
  umaStats: UmaStatsSchema,
  status: z.enum(["draft", "published"]).optional(),
  displayOrder: z.number().int().min(0).max(100).optional(),
  skills: z.array(SpotlightSkillAssignmentInputSchema).max(20).optional(),
});

export const UmaProfileUpdateSchema = z.object({
  runningStyle: z.string().max(30).optional().nullable(),
  description: z.string().max(600).optional().nullable(),
  trainerPlayerId: z.string().optional().nullable(),
  trainerSubtitle: z.string().max(120).optional().nullable(),
  umaAptitudes: UmaAptitudesSchema,
  umaStats: UmaStatsSchema,
  skills: z.array(SpotlightSkillAssignmentInputSchema).max(20).optional(),
});

export const SpotlightEntryReorderSchema = z.object({
  configurationId: z.string().min(1),
  orders: z
    .array(
      z.object({
        entryId: z.string().min(1),
        displayOrder: z.number().int().min(0).max(100),
      })
    )
    .min(1),
});

// =========================================================================
// MANUAL RACE RESULT ARCHIVE (Committee Documentation — Never Auto-Standings)
// =========================================================================
export const RaceArchiveEntrySchema = z.object({
  participantNumber: z.number().int().min(1).max(18),
  gate: z.number().int().min(1).max(18).optional().nullable(),
  playerName: z.string().trim().min(1).max(120),
  umaName: z.string().trim().min(1).max(120),
  teamName: z.string().trim().max(120).optional().nullable(),
  finalPosition: z.number().int().min(1).max(18),
  telemetryRank: z.number().int().min(1).max(18).optional().nullable(),
  note: z.string().trim().max(200).optional().nullable(),
});

export const RaceResultArchiveCreateSchema = z.object({
  matchId: z.string().min(1).optional().nullable(),
  raceNumber: z.number().int().min(1).max(999).default(1),
  raceTitle: z.string().trim().max(140).optional().nullable(),
  trackName: z.string().trim().max(100).optional().nullable(),
  raceType: z.string().trim().max(40).optional().nullable(),
  distance: z.number().int().min(400).max(6000).optional().nullable(),
  weather: z.string().trim().max(40).optional().nullable(),
  trackCondition: z.string().trim().max(40).optional().nullable(),
  raceDate: z.string().datetime().optional().nullable(),
  committeeNotes: z.string().trim().max(1500).optional().nullable(),
  telemetryRef: z.record(z.string(), z.unknown()).optional().nullable(),
  entries: z.array(RaceArchiveEntrySchema).min(1).max(18),
});

export const RaceResultArchiveUpdateSchema = RaceResultArchiveCreateSchema.partial().extend({
  archiveId: z.string().min(1),
});
