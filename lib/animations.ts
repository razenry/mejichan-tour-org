export type TransitionStyle =
  | "fade"
  | "slide"
  | "scale"
  | "reveal"
  | "fade-slide"
  | "crossfade";

export type AnimationIntensity = "subtle" | "normal" | "expressive";
export type AnimationPreset = "minimal" | "balanced" | "dynamic";

export type OverlayAnimationKey =
  | "lobby"
  | "team"
  | "individual"
  | "spotlight"
  | "live"
  | "result"
  | "nextMatch";

export interface PerOverlayAnimationItem {
  transitions?: boolean;
  idle?: boolean;
}

export type PerOverlayAnimationsMap = Partial<
  Record<OverlayAnimationKey, PerOverlayAnimationItem>
>;

export interface AnimationPresetConfig {
  id: AnimationPreset;
  label: string;
  tagline: string;
  animationsEnabled: boolean;
  idleAnimationsEnabled: boolean;
  floatingAnimationsEnabled: boolean;
  transitionStyle: TransitionStyle;
  transitionDurationMs: number;
  animationIntensity: AnimationIntensity;
  reducedMotion: boolean;
}

export const ANIMATION_PRESETS: Record<AnimationPreset, AnimationPresetConfig> = {
  minimal: {
    id: "minimal",
    label: "Minimal",
    tagline: "Almost static with ultra-light fade transitions, no floating, and minimal motion.",
    animationsEnabled: true,
    idleAnimationsEnabled: false,
    floatingAnimationsEnabled: false,
    transitionStyle: "fade",
    transitionDurationMs: 280,
    animationIntensity: "subtle",
    reducedMotion: false,
  },
  balanced: {
    id: "balanced",
    label: "Balanced",
    tagline: "Recommended default. Smooth Fade + Slide transitions, subtle floating cards, and gentle glow.",
    animationsEnabled: true,
    idleAnimationsEnabled: true,
    floatingAnimationsEnabled: true,
    transitionStyle: "fade-slide",
    transitionDurationMs: 420,
    animationIntensity: "normal",
    reducedMotion: false,
  },
  dynamic: {
    id: "dynamic",
    label: "Dynamic",
    tagline: "Expressive Spotlight transitions, character floating, subtle particles, and winner highlights.",
    animationsEnabled: true,
    idleAnimationsEnabled: true,
    floatingAnimationsEnabled: true,
    transitionStyle: "fade-slide",
    transitionDurationMs: 480,
    animationIntensity: "expressive",
    reducedMotion: false,
  },
};

export interface GlobalAnimationInput {
  animationsEnabled?: boolean;
  idleAnimationsEnabled?: boolean;
  floatingAnimationsEnabled?: boolean;
  animationPreset?: string | null;
  transitionStyle?: string | null;
  transitionDurationMs?: number | null;
  animationIntensity?: string | null;
  reducedMotion?: boolean;
  perOverlayAnimations?: unknown;
}

export interface ResolvedOverlayAnimation {
  transitionsEnabled: boolean;
  idleEnabled: boolean;
  /** Independent floating container/card animation toggle (ALWAYS false on Live Race) */
  floatingEnabled: boolean;
  /** Always false on Live Race to enforce Race Roster Stability Exception */
  allowRosterIdle: boolean;
  allowParticles: boolean;
  preset: AnimationPreset;
  transitionStyle: TransitionStyle;
  durationMs: number;
  intensity: AnimationIntensity;
  reducedMotion: boolean;
}

export function normalizePerOverlayAnimations(raw: unknown): PerOverlayAnimationsMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: PerOverlayAnimationsMap = {};
  const keys: OverlayAnimationKey[] = [
    "lobby",
    "team",
    "individual",
    "spotlight",
    "live",
    "result",
    "nextMatch",
  ];
  const record = raw as Record<string, unknown>;
  for (const key of keys) {
    const item = record[key];
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const obj = item as Record<string, unknown>;
      result[key] = {
        transitions: typeof obj.transitions === "boolean" ? obj.transitions : undefined,
        idle: typeof obj.idle === "boolean" ? obj.idle : undefined,
      };
    }
  }
  return result;
}

export function resolveOverlayAnimation(
  settings: GlobalAnimationInput | null | undefined,
  overlayKey: OverlayAnimationKey
): ResolvedOverlayAnimation {
  const reducedMotion = Boolean(settings?.reducedMotion);
  const rawPreset = settings?.animationPreset;
  const preset: AnimationPreset =
    rawPreset === "minimal" || rawPreset === "dynamic" ? rawPreset : "balanced";

  const perOverlay = normalizePerOverlayAnimations(settings?.perOverlayAnimations);
  const override = perOverlay[overlayKey];

  const globalTransitions = settings?.animationsEnabled ?? true;
  const globalIdle = settings?.idleAnimationsEnabled ?? true;
  const globalFloating = settings?.floatingAnimationsEnabled ?? true;

  const transitionsEnabled =
    !reducedMotion &&
    globalTransitions &&
    (override?.transitions !== undefined ? override.transitions : true);

  // Race Roster Stability Exception: Live Race roster NEVER runs idle or floating animations
  const isLiveRace = overlayKey === "live";
  const idleEnabled =
    !reducedMotion &&
    !isLiveRace &&
    globalIdle &&
    (override?.idle !== undefined ? override.idle : true);

  const floatingEnabled =
    !reducedMotion &&
    !isLiveRace &&
    globalFloating &&
    (override?.idle !== undefined ? override.idle : true);

  const rawStyle = settings?.transitionStyle;
  const transitionStyle: TransitionStyle =
    rawStyle === "fade" ||
    rawStyle === "slide" ||
    rawStyle === "scale" ||
    rawStyle === "reveal" ||
    rawStyle === "fade-slide" ||
    rawStyle === "crossfade"
      ? rawStyle
      : "fade-slide";

  const rawIntensity = settings?.animationIntensity;
  const intensity: AnimationIntensity =
    rawIntensity === "subtle" || rawIntensity === "expressive" ? rawIntensity : "normal";

  const durationMs = Math.max(
    180,
    Math.min(1000, Number(settings?.transitionDurationMs ?? 420))
  );

  return {
    transitionsEnabled,
    idleEnabled,
    floatingEnabled,
    allowRosterIdle: false,
    allowParticles: idleEnabled && overlayKey === "spotlight" && (preset === "dynamic" || intensity === "expressive"),
    preset,
    transitionStyle,
    durationMs,
    intensity,
    reducedMotion,
  };
}
