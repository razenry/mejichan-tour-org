import { z } from "zod";

export const TournamentSchema = z.object({
  name: z.string().min(1, "Tournament name is required").max(100),
  day: z.string().optional().default("Day 1"),
  stage: z.string().optional().default("Group Stage"),
  status: z.enum(["Upcoming", "Live", "Completed"]).default("Upcoming"),
  maxPlayersPerMatch: z.number().int().min(1).max(18).optional(),
  maxPlayersPerTeam: z.number().int().min(1).max(18).optional(),
});

export const GroupSchema = z.object({
  tournamentId: z.string().min(1),
  name: z.string().min(1, "Group name is required").max(50),
  order: z.number().int().min(1).default(1),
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

export const UpdateGateSchema = z.object({
  participantId: z.string().min(1).optional(),
  memberUmaId: z.string().min(1).optional(),
  gateNumber: z.number().int().min(1).max(18).optional().nullable(),
  runningStyle: z.string().max(24).optional().nullable(),
}).refine((d) => Boolean(d.participantId || d.memberUmaId), {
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

export const OverlaySettingsSchema = z.object({
  tournamentId: z.string().min(1),
  currentMatchId: z.string().optional().nullable(),
  overlayMode: z.enum(["lobby", "live", "result", "profile"]).default("lobby"),
  focusedCharacterId: z.string().optional().nullable(),
  focusedPlayerId: z.string().optional().nullable(),
  showRosterPanel: z.boolean().default(true),
  showEventHeader: z.boolean().default(true),
  showTournamentHeader: z.boolean().default(true),
  showTrackInfo: z.boolean().default(true),
  showGateNumbers: z.boolean().default(true),
  canvasPreset: z.enum(["1080p", "720p", "vertical"]).optional().default("1080p"),
  umaVisibility: z
    .enum(["portrait_only", "name_only", "portrait_name", "portrait_name_outfit", "full"])
    .optional()
    .default("full"),
  umaImageStyle: z.enum(["portrait", "square", "circle", "render"]).optional().default("portrait"),
  displayDensity: z.enum(["compact", "balanced", "spacious"]).optional().default("balanced"),
  showUmaName: z.boolean().optional().default(true),
  showOutfitName: z.boolean().optional().default(true),
  showPlayerName: z.boolean().optional().default(true),
  showTeamName: z.boolean().optional().default(true),
  showSkills: z.boolean().optional().default(false),
  // Dynamic Individual / Team Display & Content-Driven Layout
  participantDisplayMode: z.enum(["individual", "team"]).optional().default("team"),
  enableIndividualMode: z.boolean().optional().default(true),
  enableTeamMode: z.boolean().optional().default(true),
  showRunningStyle: z.boolean().optional().default(true),
  showTeamLogo: z.boolean().optional().default(true),
  showTeamColor: z.boolean().optional().default(true),
  showPortrait: z.boolean().optional().default(true),
  layoutPreset: z.enum(["compact", "balanced", "comfortable"]).optional().default("balanced"),
  autoFit: z.boolean().optional().default(true),
  gridColumns: z.number().int().min(1).max(9).optional().nullable(),
  portraitSize: z.enum(["sm", "md", "lg"]).optional().default("md"),
  cardSpacing: z.enum(["tight", "normal", "relaxed"]).optional().default("normal"),
  textSize: z.enum(["sm", "md", "lg"]).optional().default("md"),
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
    .optional()
    .default("bottom-left"),
  maxOverlayWidth: z.number().int().min(240).max(1920).optional().nullable(),
  maxOverlayHeight: z.number().int().min(120).max(1920).optional().nullable(),
  opaqueBackground: z.boolean().optional().default(false),
  overlayThemePreset: z
    .enum(["fresh-green", "forest", "mint", "ocean", "sunset", "dark", "custom"])
    .optional()
    .default("fresh-green"),
  overlayCustomTheme: CustomThemeSchema.optional().nullable(),
});
