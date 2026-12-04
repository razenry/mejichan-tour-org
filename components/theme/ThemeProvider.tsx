"use client";

import { useEffect } from "react";
import { THEME_PRESETS, themeTokensToCssVars } from "@/lib/themes";

/**
 * Locks the unified Broadcast Dark design system across the entire studio
 * so dashboard and overlays always share the exact same obsidian + gold palette.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const tokens = THEME_PRESETS["broadcast-dark"];
    const root = document.documentElement;
    const vars = themeTokensToCssVars(tokens);
    for (const [k, v] of Object.entries(vars)) {
      root.style.setProperty(k, v);
    }
    root.dataset.theme = tokens.id;
  }, []);

  return <>{children}</>;
}
