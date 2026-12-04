"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import { hexToRgba, resolveThemeTokens } from "@/lib/themes";
import {
  decodeRoomGroundCondition,
  decodeRoomSeason,
  decodeRoomWeather,
} from "@/lib/umaImages";
import { Sun, Cloud, CloudRain, Snowflake, Flame } from "lucide-react";

export function TrackDetailPart({ data }: { data: OverlayData }) {
  const match = data.currentMatch;
  const confirmedRoom = data.confirmedRoom ?? null;
  if (!match && !confirmedRoom) return null;

  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);
  const displayWeather = decodeRoomWeather(confirmedRoom?.weather) || match?.weather || "—";
  const displayCondition =
    decodeRoomGroundCondition(confirmedRoom?.groundCondition) || match?.trackCondition || "—";
  const displaySeason = decodeRoomSeason(confirmedRoom?.season);
  const displayDistance = data.liveRace?.courseDistance || match?.distance || null;

  const getWeatherIcon = (w: string) => {
    switch (w.toLowerCase()) {
      case "rainy":
        return <CloudRain className="w-3.5 h-3.5" style={{ color: theme.accentBlue }} />;
      case "cloudy":
        return <Cloud className="w-3.5 h-3.5" style={{ color: theme.textMuted }} />;
      case "snowy":
        return <Snowflake className="w-3.5 h-3.5" style={{ color: theme.accentBlue }} />;
      default:
        return <Sun className="w-3.5 h-3.5" style={{ color: theme.accentYellow }} />;
    }
  };

  return (
    <div
      className="p-3 bg-transparent select-none"
      style={{ width: "fit-content", height: "fit-content" }}
    >
      <div
        className="inline-flex items-center gap-3 px-4 py-2 rounded-xl backdrop-blur-md"
        style={{
          backgroundColor: hexToRgba(theme.surface, theme.isDark ? 0.94 : 0.96),
          border: `1.5px solid ${theme.border}`,
          boxShadow: theme.isDark
            ? "0 6px 20px rgba(0,0,0,0.45)"
            : "0 6px 20px rgba(36, 107, 75, 0.12)",
        }}
      >
        {/* Race Category Badge */}
        <div
          className="flex items-center gap-2 pr-3"
          style={{ borderRight: `1px solid ${theme.border}` }}
        >
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: theme.secondary }}
          >
            <Flame className="w-3.5 h-3.5" style={{ color: theme.primaryDeep }} />
          </div>
          <div>
            <span
              className="text-[9px] uppercase font-bold block leading-none"
              style={{ color: theme.textMuted }}
            >
              {displaySeason ? `Category · ${displaySeason}` : "Category"}
            </span>
            <span
              className="text-xs font-extrabold uppercase font-display"
              style={{ color: theme.primaryDeep }}
            >
              {match?.raceType || confirmedRoom?.roomName || "ROOM MATCH"}
            </span>
          </div>
        </div>

        {/* Track & Distance */}
        <div className="pr-3" style={{ borderRight: `1px solid ${theme.border}` }}>
          <span
            className="text-[9px] uppercase font-bold block leading-none"
            style={{ color: theme.textMuted }}
          >
            Course
          </span>
          <span className="text-xs font-bold" style={{ color: theme.text }}>
            {match?.trackName || (confirmedRoom?.raceInstanceId ? `Course #${confirmedRoom.raceInstanceId}` : "Room Match")}{" "}
            {displayDistance ? (
              <span className="font-mono font-extrabold" style={{ color: theme.primaryDeep }}>
                {displayDistance}m
              </span>
            ) : null}
          </span>
        </div>

        {/* Weather */}
        <div className="pr-3" style={{ borderRight: `1px solid ${theme.border}` }}>
          <span
            className="text-[9px] uppercase font-bold block leading-none"
            style={{ color: theme.textMuted }}
          >
            Weather
          </span>
          <div className="flex items-center gap-1 text-xs font-bold" style={{ color: theme.text }}>
            {getWeatherIcon(displayWeather)}
            <span>{displayWeather}</span>
          </div>
        </div>

        {/* Track Condition */}
        <div>
          <span
            className="text-[9px] uppercase font-bold block leading-none"
            style={{ color: theme.textMuted }}
          >
            Condition
          </span>
          <span className="text-xs font-extrabold" style={{ color: theme.primaryDeep }}>
            {displayCondition}
          </span>
        </div>
      </div>
    </div>
  );
}
