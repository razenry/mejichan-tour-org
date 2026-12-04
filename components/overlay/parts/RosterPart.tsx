"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import { CompactRosterContent } from "@/components/overlay/CompactRosterContent";
import { resolveThemeTokens, hexToRgba } from "@/lib/themes";
import { extractMatchParticipants, resolveEffectiveDisplayMode } from "@/lib/overlayLayout";

interface RosterPartProps {
  data: OverlayData;
}

export function RosterPart({ data }: RosterPartProps) {
  const effectiveMode = resolveEffectiveDisplayMode(data);
  if (!effectiveMode) return null;

  const { participants } = extractMatchParticipants(data);
  if (participants.length === 0) {
    if (!data.currentMatch && !data.confirmedRoom) return null;
    const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);
    return (
      <div
        className="p-3 bg-transparent select-none"
        style={{ width: "fit-content", height: "fit-content" }}
      >
        <div
          className="px-4 py-2.5 rounded-xl text-xs font-semibold"
          style={{
            backgroundColor: hexToRgba(theme.surface, 0.94),
            border: `1.5px solid ${theme.border}`,
            color: theme.textMuted,
          }}
        >
          Waiting for Mejichan room or match participants...
        </div>
      </div>
    );
  }

  return (
    <div
      className="p-3 bg-transparent select-none"
      style={{ width: "fit-content", height: "fit-content" }}
    >
      <CompactRosterContent data={data} />
    </div>
  );
}
