export type ThemePresetId =
  | "broadcast-dark"
  | "fresh-green"
  | "forest"
  | "mint"
  | "ocean"
  | "sunset"
  | "dark"
  | "custom";

export interface CustomThemeColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  border: string;
}

export interface ThemeTokens {
  id: ThemePresetId;
  label: string;
  description: string;
  isDark: boolean;
  primary: string;
  primaryDeep: string;
  primaryForeground: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  textMuted: string;
  border: string;
  accentYellow: string;
  accentBlue: string;
  accentCoral: string;
}

export const THEME_PRESETS: Record<Exclude<ThemePresetId, "custom">, ThemeTokens> = {
  "broadcast-dark": {
    id: "broadcast-dark",
    label: "Broadcast Dark",
    description: "Unified obsidian esports broadcast theme matching the Lobby overlay",
    isDark: true,
    primary: "#FACC15",
    primaryDeep: "#EAB308",
    primaryForeground: "#09080D",
    secondary: "#1E192E",
    accent: "#FDE68A",
    background: "#09080D",
    surface: "#12101A",
    surfaceMuted: "#191624",
    text: "#FFFFFF",
    textMuted: "#A1A1AA",
    border: "#2A253D",
    accentYellow: "#FACC15",
    accentBlue: "#38BDF8",
    accentCoral: "#FB7185",
  },
  "fresh-green": {
    id: "fresh-green",
    label: "Fresh Green",
    description: "Light green and white default theme for comfortable long sessions",
    isDark: false,
    primary: "#7BCB9A",
    primaryDeep: "#246B4B",
    primaryForeground: "#FFFFFF",
    secondary: "#EFF8F1",
    accent: "#246B4B",
    background: "#EFF8F1",
    surface: "#FFFFFF",
    surfaceMuted: "#F5F7F5",
    text: "#25332B",
    textMuted: "#607067",
    border: "#DFE8E1",
    accentYellow: "#E9BD54",
    accentBlue: "#76A9DB",
    accentCoral: "#E78C82",
  },
  forest: {
    id: "forest",
    label: "Forest",
    description: "Deeper evergreen accents with crisp neutral surfaces",
    isDark: false,
    primary: "#3D8B62",
    primaryDeep: "#1B5237",
    primaryForeground: "#FFFFFF",
    secondary: "#E7F2EC",
    accent: "#1B5237",
    background: "#EDF3EF",
    surface: "#FFFFFF",
    surfaceMuted: "#F3F6F4",
    text: "#1B2A22",
    textMuted: "#56685E",
    border: "#D3E0D8",
    accentYellow: "#DFAF42",
    accentBlue: "#5D96CE",
    accentCoral: "#DC7A70",
  },
  mint: {
    id: "mint",
    label: "Mint",
    description: "Airy soft mint paired with clean white cards",
    isDark: false,
    primary: "#5ECBA8",
    primaryDeep: "#1C745A",
    primaryForeground: "#FFFFFF",
    secondary: "#E6FAF3",
    accent: "#1C745A",
    background: "#EEFBF7",
    surface: "#FFFFFF",
    surfaceMuted: "#F4FAF8",
    text: "#1D322B",
    textMuted: "#5A736B",
    border: "#D2EEE4",
    accentYellow: "#E5B94E",
    accentBlue: "#64A5DA",
    accentCoral: "#E6837A",
  },
  ocean: {
    id: "ocean",
    label: "Ocean",
    description: "Clean coastal blue with bright readable surfaces",
    isDark: false,
    primary: "#63A6DF",
    primaryDeep: "#1F5D94",
    primaryForeground: "#FFFFFF",
    secondary: "#E8F3FC",
    accent: "#1F5D94",
    background: "#EFF6FC",
    surface: "#FFFFFF",
    surfaceMuted: "#F4F8FC",
    text: "#1D2C3A",
    textMuted: "#5A6D7E",
    border: "#D5E5F3",
    accentYellow: "#E5B94E",
    accentBlue: "#3C88CB",
    accentCoral: "#E28078",
  },
  sunset: {
    id: "sunset",
    label: "Sunset",
    description: "Warm coral accents over soft neutral white panels",
    isDark: false,
    primary: "#E58B78",
    primaryDeep: "#9F402E",
    primaryForeground: "#FFFFFF",
    secondary: "#FCEEEB",
    accent: "#9F402E",
    background: "#FDF5F2",
    surface: "#FFFFFF",
    surfaceMuted: "#FAF5F3",
    text: "#342320",
    textMuted: "#755F5B",
    border: "#EEDCD7",
    accentYellow: "#E3B245",
    accentBlue: "#6A9FD2",
    accentCoral: "#D96B5C",
  },
  dark: {
    id: "dark",
    label: "Dark",
    description: "Low-glare emerald dark mode for dim studio rooms",
    isDark: true,
    primary: "#5CC489",
    primaryDeep: "#389964",
    primaryForeground: "#0D1A13",
    secondary: "#1B2922",
    accent: "#7BCB9A",
    background: "#111714",
    surface: "#18211C",
    surfaceMuted: "#202B25",
    text: "#ECF4EF",
    textMuted: "#9AB0A4",
    border: "#2C3B33",
    accentYellow: "#E9BD54",
    accentBlue: "#76A9DB",
    accentCoral: "#E78C82",
  },
};

export const THEME_PRESET_LIST: ThemeTokens[] = [
  THEME_PRESETS["broadcast-dark"],
  THEME_PRESETS.dark,
  THEME_PRESETS["fresh-green"],
  THEME_PRESETS.forest,
  THEME_PRESETS.mint,
  THEME_PRESETS.ocean,
  THEME_PRESETS.sunset,
];

export const DEFAULT_CUSTOM_COLORS: CustomThemeColors = {
  primary: THEME_PRESETS["broadcast-dark"].primary,
  secondary: THEME_PRESETS["broadcast-dark"].secondary,
  accent: THEME_PRESETS["broadcast-dark"].accent,
  background: THEME_PRESETS["broadcast-dark"].background,
  surface: THEME_PRESETS["broadcast-dark"].surface,
  text: THEME_PRESETS["broadcast-dark"].text,
  border: THEME_PRESETS["broadcast-dark"].border,
};

function parseHexRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) ? null : { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) ? null : { r, g, b };
  }
  return null;
}

export function getRelativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0.5;
  const toLin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(rgb.r) + 0.7152 * toLin(rgb.g) + 0.0722 * toLin(rgb.b);
}

export function getContrastText(bgHex: string): string {
  return getRelativeLuminance(bgHex) > 0.42 ? "#1A2720" : "#FFFFFF";
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) return hexA;
  const r = Math.round(a.r * (1 - weightB) + b.r * weightB);
  const g = Math.round(a.g * (1 - weightB) + b.g * weightB);
  const bl = Math.round(a.b * (1 - weightB) + b.b * weightB);
  return `#${[r, g, bl].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("")}`;
}

export function isValidHexColor(val: unknown): val is string {
  return typeof val === "string" && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val.trim());
}

export function resolveThemeTokens(
  presetId?: string | null,
  custom?: Partial<CustomThemeColors> | null
): ThemeTokens {
  const safePreset: ThemePresetId =
    presetId && (presetId === "custom" || presetId in THEME_PRESETS)
      ? (presetId as ThemePresetId)
      : "broadcast-dark";

  if (safePreset !== "custom") {
    return THEME_PRESETS[safePreset];
  }

  const base = THEME_PRESETS["broadcast-dark"];
  const primary = isValidHexColor(custom?.primary) ? custom.primary : base.primary;
  const secondary = isValidHexColor(custom?.secondary) ? custom.secondary : base.secondary;
  const accent = isValidHexColor(custom?.accent) ? custom.accent : base.accent;
  const background = isValidHexColor(custom?.background) ? custom.background : base.background;
  const surface = isValidHexColor(custom?.surface) ? custom.surface : base.surface;
  const text = isValidHexColor(custom?.text) ? custom.text : base.text;
  const border = isValidHexColor(custom?.border) ? custom.border : base.border;

  const isDark = getRelativeLuminance(surface) < 0.25;
  const primaryDeep = isDark ? primary : mixHex(primary, "#0F291C", 0.48);
  const surfaceMuted = isDark
    ? mixHex(surface, "#FFFFFF", 0.06)
    : mixHex(surface, background, 0.55);
  const textMuted = isDark ? mixHex(text, background, 0.35) : mixHex(text, surface, 0.38);

  return {
    id: "custom",
    label: "Custom",
    description: "Organizer-customized color palette",
    isDark,
    primary,
    primaryDeep,
    primaryForeground: getContrastText(primaryDeep),
    secondary,
    accent,
    background,
    surface,
    surfaceMuted,
    text,
    textMuted,
    border,
    accentYellow: base.accentYellow,
    accentBlue: base.accentBlue,
    accentCoral: base.accentCoral,
  };
}

export function themeTokensToCssVars(tokens: ThemeTokens): Record<string, string> {
  return {
    "--theme-primary": tokens.primary,
    "--theme-primary-deep": tokens.primaryDeep,
    "--theme-primary-fg": tokens.primaryForeground,
    "--theme-secondary": tokens.secondary,
    "--theme-accent": tokens.accent,
    "--theme-bg": tokens.background,
    "--theme-surface": tokens.surface,
    "--theme-surface-muted": tokens.surfaceMuted,
    "--theme-text": tokens.text,
    "--theme-text-muted": tokens.textMuted,
    "--theme-border": tokens.border,
    "--theme-yellow": tokens.accentYellow,
    "--theme-blue": tokens.accentBlue,
    "--theme-coral": tokens.accentCoral,
  };
}

/**
 * Helper to convert hex + alpha (0..1) into rgba() string for OBS overlay translucency.
 */
export function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return `rgba(255, 255, 255, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}
