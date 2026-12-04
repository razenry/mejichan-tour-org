"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_CUSTOM_COLORS,
  resolveThemeTokens,
  themeTokensToCssVars,
  type CustomThemeColors,
  type ThemePresetId,
  type ThemeTokens,
} from "@/lib/themes";

const STORAGE_KEY = "uma-admin-theme-v2";

interface SavedThemeState {
  presetId: ThemePresetId;
  customColors: CustomThemeColors;
}

interface ThemeContextValue {
  presetId: ThemePresetId;
  customColors: CustomThemeColors;
  tokens: ThemeTokens;
  savedPresetId: ThemePresetId;
  savedCustomColors: CustomThemeColors;
  previewTheme: (presetId: ThemePresetId, customColors?: CustomThemeColors) => void;
  saveTheme: (presetId: ThemePresetId, customColors: CustomThemeColors) => void;
  cancelPreview: () => void;
  resetTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyCssVars(tokens: ThemeTokens) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const vars = themeTokensToCssVars(tokens);
  for (const [k, v] of Object.entries(vars)) {
    root.style.setProperty(k, v);
  }
  root.dataset.theme = tokens.id;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [savedPresetId, setSavedPresetId] = useState<ThemePresetId>("broadcast-dark");
  const [savedCustomColors, setSavedCustomColors] =
    useState<CustomThemeColors>(DEFAULT_CUSTOM_COLORS);

  const [presetId, setPresetId] = useState<ThemePresetId>("broadcast-dark");
  const [customColors, setCustomColors] = useState<CustomThemeColors>(DEFAULT_CUSTOM_COLORS);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedThemeState>;
        const loadedPreset = parsed.presetId || "broadcast-dark";
        const loadedCustom: CustomThemeColors = {
          ...DEFAULT_CUSTOM_COLORS,
          ...(parsed.customColors || {}),
        };
        queueMicrotask(() => {
          setSavedPresetId(loadedPreset);
          setSavedCustomColors(loadedCustom);
          setPresetId(loadedPreset);
          setCustomColors(loadedCustom);
        });
      }
    } catch {
      // Ignore malformed localStorage entries and fall back to Fresh Green
    }
  }, []);

  const tokens = useMemo(
    () => resolveThemeTokens(presetId, customColors),
    [presetId, customColors]
  );

  useEffect(() => {
    applyCssVars(tokens);
  }, [tokens]);

  const previewTheme = useCallback(
    (nextPreset: ThemePresetId, nextCustom?: CustomThemeColors) => {
      setPresetId(nextPreset);
      if (nextCustom) {
        setCustomColors(nextCustom);
      }
    },
    []
  );

  const saveTheme = useCallback(
    (nextPreset: ThemePresetId, nextCustom: CustomThemeColors) => {
      setPresetId(nextPreset);
      setCustomColors(nextCustom);
      setSavedPresetId(nextPreset);
      setSavedCustomColors(nextCustom);
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ presetId: nextPreset, customColors: nextCustom })
        );
      } catch {
        // Ignore storage quota errors
      }
    },
    []
  );

  const cancelPreview = useCallback(() => {
    setPresetId(savedPresetId);
    setCustomColors(savedCustomColors);
  }, [savedPresetId, savedCustomColors]);

  const resetTheme = useCallback(() => {
    saveTheme("broadcast-dark", DEFAULT_CUSTOM_COLORS);
  }, [saveTheme]);

  const value = useMemo(
    () => ({
      presetId,
      customColors,
      tokens,
      savedPresetId,
      savedCustomColors,
      previewTheme,
      saveTheme,
      cancelPreview,
      resetTheme,
    }),
    [
      presetId,
      customColors,
      tokens,
      savedPresetId,
      savedCustomColors,
      previewTheme,
      saveTheme,
      cancelPreview,
      resetTheme,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAdminTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useAdminTheme must be used inside ThemeProvider");
  }
  return ctx;
}
