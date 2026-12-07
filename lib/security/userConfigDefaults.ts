import { z } from "zod";

const OverlayThemeSchema = z.object({
  preset: z
    .enum(["broadcast-dark", "fresh-green", "forest", "mint", "ocean", "sunset", "dark", "custom"])
    .default("broadcast-dark"),
  accentColor: z.string().max(32).default("#FACC15"),
  opaqueBackground: z.boolean().default(false),
});

const OverlayLayoutSchema = z.object({
  canvasPreset: z.enum(["1080p", "720p", "vertical"]).default("1080p"),
  layoutPreset: z.enum(["compact", "balanced", "comfortable"]).default("balanced"),
  participantDisplayMode: z.enum(["individual", "team"]).default("team"),
  showPositionLegend: z.boolean().default(true),
  reducedMotion: z.boolean().default(false),
});

const ObsSettingsSchema = z.object({
  defaultWidth: z.number().int().min(640).max(3840).default(1920),
  defaultHeight: z.number().int().min(360).max(2160).default(1080),
  fpsTarget: z.number().int().min(24).max(120).default(60),
  shutdownSourceWhenHidden: z.boolean().default(false),
});

const TournamentSettingsSchema = z.object({
  defaultMaxPlayersPerMatch: z.number().int().min(1).max(18).default(18),
  defaultRaceType: z.enum(["Sprint", "Mile", "Medium", "Long", "Dirt"]).default("Medium"),
  defaultTrackName: z.string().max(80).default("Tokyo"),
  defaultDistance: z.number().int().min(800).max(4000).default(2400),
});

const HachimiConfigSchema = z.object({
  bridgeHost: z.string().max(80).default("127.0.0.1"),
  bridgePort: z.number().int().min(1024).max(65535).default(47821),
  staleThresholdMs: z.number().int().min(1000).max(30000).default(5000),
  autoSyncRoster: z.boolean().default(true),
});

const RacePreferencesSchema = z.object({
  showAccelerationFx: z.boolean().default(true),
  showStatusBadges: z.boolean().default(true),
  autoSeedManualResult: z.boolean().default(true),
});

const ResultPreferencesSchema = z.object({
  pdfIncludeCommitteeNotes: z.boolean().default(true),
  pdfIncludeTelemetryRef: z.boolean().default(true),
  defaultOrganizerSignature: z.string().max(120).default(""),
});

const UiPreferencesSchema = z.object({
  language: z.enum(["id", "en"]).default("id"),
  compactAdminTables: z.boolean().default(false),
  showDebugInspectorDefault: z.boolean().default(false),
});

export const UserConfigPayloadSchema = z.object({
  overlayTheme: OverlayThemeSchema.default(() => OverlayThemeSchema.parse({})),
  overlayLayout: OverlayLayoutSchema.default(() => OverlayLayoutSchema.parse({})),
  obsSettings: ObsSettingsSchema.default(() => ObsSettingsSchema.parse({})),
  tournamentSettings: TournamentSettingsSchema.default(() => TournamentSettingsSchema.parse({})),
  hachimiConfig: HachimiConfigSchema.default(() => HachimiConfigSchema.parse({})),
  racePreferences: RacePreferencesSchema.default(() => RacePreferencesSchema.parse({})),
  resultPreferences: ResultPreferencesSchema.default(() => ResultPreferencesSchema.parse({})),
  uiPreferences: UiPreferencesSchema.default(() => UiPreferencesSchema.parse({})),
});

export type UserConfigPayload = z.infer<typeof UserConfigPayloadSchema>;

export const UserConfigPatchSchema = z.object({
  overlayTheme: OverlayThemeSchema.partial().optional(),
  overlayLayout: OverlayLayoutSchema.partial().optional(),
  obsSettings: ObsSettingsSchema.partial().optional(),
  tournamentSettings: TournamentSettingsSchema.partial().optional(),
  hachimiConfig: HachimiConfigSchema.partial().optional(),
  racePreferences: RacePreferencesSchema.partial().optional(),
  resultPreferences: ResultPreferencesSchema.partial().optional(),
  uiPreferences: UiPreferencesSchema.partial().optional(),
});

export function getDefaultUserConfig(): UserConfigPayload {
  return UserConfigPayloadSchema.parse({});
}

export function mergeUserConfig(
  current: UserConfigPayload,
  patch: z.infer<typeof UserConfigPatchSchema>,
): UserConfigPayload {
  return UserConfigPayloadSchema.parse({
    overlayTheme: { ...current.overlayTheme, ...(patch.overlayTheme ?? {}) },
    overlayLayout: { ...current.overlayLayout, ...(patch.overlayLayout ?? {}) },
    obsSettings: { ...current.obsSettings, ...(patch.obsSettings ?? {}) },
    tournamentSettings: { ...current.tournamentSettings, ...(patch.tournamentSettings ?? {}) },
    hachimiConfig: { ...current.hachimiConfig, ...(patch.hachimiConfig ?? {}) },
    racePreferences: { ...current.racePreferences, ...(patch.racePreferences ?? {}) },
    resultPreferences: { ...current.resultPreferences, ...(patch.resultPreferences ?? {}) },
    uiPreferences: { ...current.uiPreferences, ...(patch.uiPreferences ?? {}) },
  });
}
