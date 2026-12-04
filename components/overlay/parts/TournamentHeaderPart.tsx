"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import { hexToRgba, resolveThemeTokens } from "@/lib/themes";
import { Radio, Trophy } from "lucide-react";

export function TournamentHeaderPart({ data }: { data: OverlayData }) {
  const match = data.currentMatch;
  const tournament = data.tournament;
  const confirmedRoom = data.confirmedRoom ?? null;

  if (!match && !confirmedRoom) return null;

  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);

  return (
    <div
      className="p-3 bg-transparent select-none"
      style={{ width: "fit-content", height: "fit-content" }}
    >
      <div
        className="inline-flex items-center gap-3 px-4 py-2 rounded-xl backdrop-blur-md"
        style={{
          backgroundColor: hexToRgba(theme.surface, theme.isDark ? 0.94 : 0.96),
          borderTop: `1.5px solid ${theme.border}`,
          borderRight: `1.5px solid ${theme.border}`,
          borderBottom: `1.5px solid ${theme.border}`,
          borderLeft: `4px solid ${theme.primaryDeep}`,
          boxShadow: theme.isDark
            ? "0 6px 20px rgba(0,0,0,0.45)"
            : "0 6px 20px rgba(36, 107, 75, 0.12)",
        }}
      >
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
          style={{
            backgroundColor: theme.secondary,
            border: `1px solid ${theme.border}`,
          }}
        >
          <Trophy className="w-4 h-4" style={{ color: theme.primaryDeep }} />
        </div>
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="text-[11px] font-extrabold font-display tracking-wider uppercase"
              style={{ color: theme.primaryDeep }}
            >
              {tournament.day || "LIVE TOURNAMENT"}
            </span>
            {match && (
              <>
                <span className="w-1 h-1 rounded-full" style={{ backgroundColor: theme.border }} />
                <span className="text-[11px] font-bold" style={{ color: theme.textMuted }}>
                  {match.group.name}
                </span>
                <span className="w-1 h-1 rounded-full" style={{ backgroundColor: theme.border }} />
                <span
                  className="px-2 py-0.5 rounded font-extrabold text-[10px] font-display leading-none"
                  style={{
                    backgroundColor: theme.primaryDeep,
                    color: theme.primaryForeground,
                  }}
                >
                  MATCH {match.matchNumber < 10 ? `0${match.matchNumber}` : match.matchNumber}
                </span>
              </>
            )}
            {confirmedRoom && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono font-bold text-[10px] leading-none"
                style={{
                  backgroundColor: "rgba(56, 189, 248, 0.14)",
                  color: "#7DD3FC",
                  border: "1px solid rgba(56, 189, 248, 0.35)",
                }}
              >
                <Radio className="w-2.5 h-2.5" />
                {confirmedRoom.roomName ? `${confirmedRoom.roomName} · ` : ""}#{confirmedRoom.roomId}
              </span>
            )}
          </div>
          <h2
            className="text-base font-black font-display tracking-tight leading-snug"
            style={{ color: theme.text }}
          >
            {tournament.name}
          </h2>
        </div>
      </div>
    </div>
  );
}
