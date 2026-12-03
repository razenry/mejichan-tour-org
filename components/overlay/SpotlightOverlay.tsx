"use client";

import { useEffect, useMemo, useState } from "react";
import type { OverlayData, SpotlightEntryDTO } from "@/lib/useOverlayRealtime";
import { hexToRgba, resolveThemeTokens, type ThemeTokens } from "@/lib/themes";
import { normalizeRunningStyle } from "@/lib/overlayLayout";
import { Sparkles, User, Star, ShieldCheck } from "lucide-react";

interface SpotlightOverlayProps {
  data: OverlayData;
}

function SpotlightArtwork({
  entry,
  theme,
  compact = false,
}: {
  entry: SpotlightEntryDTO;
  theme: ThemeTokens;
  compact?: boolean;
}) {
  const candidates = useMemo(
    () =>
      [
        entry.outfit?.renderImg,
        entry.character?.detailImg,
        entry.outfit?.thumbImg,
        entry.character?.thumbImg,
      ].filter((u): u is string => Boolean(u)),
    [entry]
  );
  const [idx, setIdx] = useState(0);
  const activeSrc = candidates[idx] || null;

  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden rounded-2xl"
      style={{
        backgroundColor: theme.surfaceMuted,
        border: `1.5px solid ${theme.border}`,
      }}
    >
      <div
        className="absolute inset-0 opacity-20 blur-3xl pointer-events-none"
        style={{ backgroundColor: entry.character.colorMain || theme.primary }}
      />

      {activeSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={activeSrc}
          alt={entry.character.nameEn}
          onError={() => {
            if (idx < candidates.length - 1) setIdx((i) => i + 1);
          }}
          className={`relative z-10 w-full h-full object-contain ${
            compact ? "p-2" : "p-4"
          } drop-shadow-xl`}
        />
      ) : (
        <Sparkles className="w-12 h-12" style={{ color: theme.textMuted }} />
      )}

      <div
        className="absolute bottom-0 inset-x-0 h-1.5 z-10"
        style={{
          background: `linear-gradient(to right, ${entry.character.colorMain || theme.primary}, ${
            entry.character.colorSub || theme.primaryDeep
          })`,
        }}
      />
    </div>
  );
}

export function SpotlightOverlay({ data }: SpotlightOverlayProps) {
  const config = data.activeSpotlightConfig;
  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);
  const animationsOn = (data.animationsEnabled ?? true) && !(data.reducedMotion ?? false);

  const viewportClass =
    data.canvasPreset === "720p"
      ? "overlay-viewport-720p"
      : data.canvasPreset === "vertical"
      ? "overlay-viewport-vertical"
      : "overlay-viewport";

  const is720p = data.canvasPreset === "720p";

  // Show published entries when config is published; otherwise show all entries for admin draft preview
  const entries = useMemo(() => {
    if (!config?.entries?.length) return [];
    const pub = config.entries.filter((e) => e.status === "published");
    return pub.length > 0 ? pub : config.entries;
  }, [config]);

  const [seqIndex, setSeqIndex] = useState(config?.activeEntryIndex ?? 0);

  // Sync manual index changes from admin dashboard immediately
  useEffect(() => {
    if (typeof config?.activeEntryIndex === "number") {
      queueMicrotask(() => setSeqIndex(config.activeEntryIndex));
    }
  }, [config?.activeEntryIndex]);

  // Sequential auto-advance timer (only when in sequential mode, autoAdvance is ON, not paused, and > 1 entry)
  useEffect(() => {
    if (
      !config ||
      config.presentationMode !== "sequential" ||
      !config.autoAdvance ||
      config.isPaused ||
      entries.length <= 1
    ) {
      return;
    }

    const durationMs = Math.max(3, config.displayDurationSec || 8) * 1000;
    const timer = setInterval(() => {
      setSeqIndex((prev) => {
        const next = prev + 1;
        if (next >= entries.length) {
          return config.loop ? 0 : prev;
        }
        return next;
      });
    }, durationMs);

    return () => clearInterval(timer);
  }, [config, entries.length]);

  if (!config || entries.length === 0) {
    return (
      <div
        className={`${viewportClass} flex items-center justify-center select-none`}
        style={{ backgroundColor: data.opaqueBackground ? theme.background : "transparent" }}
      >
        <div
          className="px-6 py-5 rounded-2xl text-center max-w-md backdrop-blur-md"
          style={{
            backgroundColor: hexToRgba(theme.surface, 0.96),
            border: `1.5px solid ${theme.border}`,
          }}
        >
          <Sparkles className="w-9 h-9 mx-auto mb-2" style={{ color: theme.primaryDeep }} />
          <h2 className="text-base font-black font-display" style={{ color: theme.text }}>
            Uma Spotlight Not Configured
          </h2>
          <p className="text-xs mt-1" style={{ color: theme.textMuted }}>
            Select Uma variants and publish them in Admin → Uma Spotlight.
          </p>
        </div>
      </div>
    );
  }

  const safeIndex = Math.max(0, Math.min(seqIndex, entries.length - 1));
  const activeEntry = entries[safeIndex];

  // =========================================================================
  // MULTI-CARD SHOWCASE MODE (shows up to 3 compact cards cleanly side-by-side)
  // =========================================================================
  if (config.presentationMode === "multi") {
    const visibleCards = entries.slice(0, 3);
    return (
      <div
        data-animations={animationsOn ? "on" : "off"}
        className={`${viewportClass} flex items-center justify-center select-none`}
        style={{
          padding: is720p ? "20px" : "36px",
          backgroundColor: data.opaqueBackground ? theme.background : "transparent",
        }}
      >
        <div
          className="flex flex-col gap-4"
          style={{ width: "fit-content", maxWidth: "100%" }}
        >
          {/* Header Pill */}
          <div
            className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl backdrop-blur-md self-start"
            style={{
              backgroundColor: hexToRgba(theme.surface, 0.96),
              borderTop: `1.5px solid ${theme.border}`,
              borderRight: `1.5px solid ${theme.border}`,
              borderBottom: `1.5px solid ${theme.border}`,
              borderLeft: `4px solid ${theme.primaryDeep}`,
            }}
          >
            <Sparkles className="w-4 h-4" style={{ color: theme.primaryDeep }} />
            <span className="text-xs font-black uppercase tracking-wider font-display" style={{ color: theme.text }}>
              {config.name}
            </span>
            <span className="text-[11px] font-semibold" style={{ color: theme.textMuted }}>
              · {data.tournament.name}
            </span>
          </div>

          {/* 1–3 Showcase Cards */}
          <div className="flex items-stretch gap-4">
            {visibleCards.map((entry, idx) => {
              const trainerName = entry.customTrainerName || entry.player?.name || null;
              const team = entry.player?.teamMembers?.[0]?.team || null;
              const style = normalizeRunningStyle(
                entry.runningStyle || entry.outfit?.runningStyle
              );
              const outfitLabel = entry.outfit?.outfitName || entry.outfit?.titleEn || "Original";

              return (
                <div
                  key={entry.id}
                  className="uma-stagger-in flex flex-col rounded-2xl overflow-hidden backdrop-blur-md"
                  style={
                    {
                      width: is720p ? "360px" : "440px",
                      backgroundColor: hexToRgba(theme.surface, theme.isDark ? 0.95 : 0.97),
                      border: `1.5px solid ${theme.border}`,
                      boxShadow: "0 12px 32px rgba(36, 107, 75, 0.14)",
                      "--uma-delay": `${idx * 90}ms`,
                    } as React.CSSProperties
                  }
                >
                  <div style={{ height: is720p ? "220px" : "290px" }} className="p-3">
                    <SpotlightArtwork key={entry.id} entry={entry} theme={theme} compact />
                  </div>

                  <div className="px-4 pb-4 space-y-2.5 flex-1 flex flex-col">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-black font-display truncate" style={{ color: theme.text }}>
                          {entry.character.nameEn}
                        </h3>
                        {config.showRunningStyle && style && (
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase shrink-0"
                            style={{
                              backgroundColor: style.bg,
                              color: style.text,
                              border: `1px solid ${style.border}`,
                            }}
                          >
                            {style.label}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold truncate" style={{ color: theme.primaryDeep }}>
                        {outfitLabel}
                      </p>
                    </div>

                    {trainerName && (
                      <div
                        className="px-3 py-2 rounded-xl flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: theme.surfaceMuted,
                          border: `1px solid ${theme.border}`,
                        }}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <User className="w-3.5 h-3.5 shrink-0" style={{ color: theme.primaryDeep }} />
                          <span className="text-xs font-extrabold truncate" style={{ color: theme.text }}>
                            {trainerName}
                          </span>
                        </div>
                        {config.showTeam && team && (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                            style={{
                              backgroundColor: hexToRgba(team.color, 0.15),
                              color: theme.text,
                              border: `1px solid ${hexToRgba(team.color, 0.45)}`,
                            }}
                          >
                            {team.name}
                          </span>
                        )}
                      </div>
                    )}

                    {config.showSkills && entry.skills.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {entry.skills.slice(0, 4).map((s) => (
                          <div
                            key={s.id}
                            className="px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-xs"
                            style={{
                              backgroundColor: s.isHighlighted ? theme.secondary : theme.surfaceMuted,
                              border: s.isHighlighted
                                ? `1px solid ${theme.primaryDeep}`
                                : `1px solid ${theme.border}`,
                            }}
                          >
                            <span className="font-bold truncate" style={{ color: theme.text }}>
                              {s.skill.nameEn}
                            </span>
                            {s.isHighlighted && (
                              <Star className="w-3 h-3 shrink-0" fill="#F59E0B" color="#D97706" />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SINGLE & SEQUENTIAL HERO SPOTLIGHT PRESENTATION
  // =========================================================================
  const trainerName = activeEntry.customTrainerName || activeEntry.player?.name || null;
  const trainerSubtitle = config.showTrainerSubtitle ? activeEntry.customTrainerSubtitle : null;
  const team = config.showTeam ? activeEntry.player?.teamMembers?.[0]?.team || null : null;
  const style = config.showRunningStyle
    ? normalizeRunningStyle(activeEntry.runningStyle || activeEntry.outfit?.runningStyle)
    : null;
  const outfitLabel =
    activeEntry.outfit?.outfitName || activeEntry.outfit?.titleEn || "Original";
  const introText = config.showDescription
    ? activeEntry.customDescription || activeEntry.character.slogan || null
    : null;

  return (
    <div
      data-animations={animationsOn ? "on" : "off"}
      className={`${viewportClass} flex items-center justify-center select-none`}
      style={{
        padding: is720p ? "20px" : "36px",
        backgroundColor: data.opaqueBackground ? theme.background : "transparent",
      }}
    >
      <div
        key={activeEntry.id}
        className="rounded-2xl overflow-hidden backdrop-blur-md flex flex-col"
        style={{
          width: is720p ? "min(100%, 1120px)" : "min(100%, 1340px)",
          height: "fit-content",
          backgroundColor: hexToRgba(theme.surface, theme.isDark ? 0.95 : 0.97),
          border: `1.5px solid ${theme.border}`,
          boxShadow: theme.isDark
            ? "0 16px 44px rgba(0,0,0,0.52)"
            : "0 16px 44px rgba(36, 107, 75, 0.16)",
        }}
      >
        {/* Top Broadcast Bar */}
        <div
          className="flex items-center justify-between gap-4 px-6 py-3"
          style={{
            backgroundColor: theme.secondary,
            borderBottom: `1.5px solid ${theme.border}`,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="px-2.5 py-1 rounded-md font-extrabold text-[11px] uppercase tracking-wider font-display shrink-0 inline-flex items-center gap-1.5"
              style={{
                backgroundColor: theme.primaryDeep,
                color: theme.primaryForeground,
              }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              UMA SPOTLIGHT
            </span>
            <span className="text-sm font-black font-display truncate" style={{ color: theme.text }}>
              {config.name}
            </span>
            <span className="text-xs font-semibold truncate" style={{ color: theme.textMuted }}>
              · {data.tournament.name}
            </span>
          </div>

          {/* Sequential Progress Dots */}
          {entries.length > 1 && (
            <div className="flex items-center gap-1.5 shrink-0">
              {entries.map((e, i) => (
                <span
                  key={e.id}
                  className="h-2 rounded-full transition-all"
                  style={{
                    width: i === safeIndex ? "22px" : "8px",
                    backgroundColor: i === safeIndex ? theme.primaryDeep : theme.border,
                  }}
                />
              ))}
              <span
                className="ml-1.5 text-[11px] font-mono font-bold"
                style={{ color: theme.textMuted }}
              >
                {safeIndex + 1}/{entries.length}
              </span>
            </div>
          )}
        </div>

        {/* Main 2-Column Showcase Composition */}
        <div className={`grid grid-cols-12 ${is720p ? "gap-5 p-5" : "gap-7 p-7"} items-stretch`}>
          {/* LEFT: Large Uma Artwork + Character/Outfit Identity */}
          <div className="col-span-5 flex flex-col gap-3">
            <div
              className="uma-portrait-reveal flex-1"
              style={{ height: is720p ? "340px" : "450px" }}
            >
              <SpotlightArtwork key={activeEntry.id} entry={activeEntry} theme={theme} />
            </div>

            <div
              className="uma-stagger-in px-4 py-3 rounded-xl"
              style={
                {
                  backgroundColor: theme.surfaceMuted,
                  border: `1px solid ${theme.border}`,
                  "--uma-delay": "90ms",
                } as React.CSSProperties
              }
            >
              {activeEntry.character.nameJp && (
                <p
                  className="text-xs font-bold tracking-wider truncate"
                  style={{ color: theme.primaryDeep }}
                >
                  {activeEntry.character.nameJp}
                </p>
              )}
              <h1
                className={`${is720p ? "text-2xl" : "text-3xl"} font-black font-display tracking-tight truncate`}
                style={{ color: theme.text }}
              >
                {activeEntry.character.nameEn}
              </h1>
              <span
                className="inline-block mt-1 px-2.5 py-0.5 rounded-md text-xs font-extrabold"
                style={{
                  backgroundColor: theme.secondary,
                  color: theme.primaryDeep,
                  border: `1px solid ${theme.primary}`,
                }}
              >
                {outfitLabel}
              </span>
            </div>
          </div>

          {/* RIGHT: Trainer Detail + Running Style + Staggered Skills + Intro */}
          <div className="col-span-7 flex flex-col justify-between gap-4">
            {/* Trainer & Running Style Header */}
            <div
              className="uma-stagger-in p-4 rounded-xl flex items-center justify-between gap-4"
              style={
                {
                  backgroundColor: theme.surfaceMuted,
                  border: `1px solid ${theme.border}`,
                  "--uma-delay": "120ms",
                } as React.CSSProperties
              }
            >
              {trainerName ? (
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: theme.secondary,
                      border: `1px solid ${theme.primary}`,
                      color: theme.primaryDeep,
                    }}
                  >
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span
                      className="text-[10px] font-extrabold uppercase tracking-wider block"
                      style={{ color: theme.textMuted }}
                    >
                      Trainer
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`${is720p ? "text-base" : "text-lg"} font-black font-display truncate`}
                        style={{ color: theme.text }}
                      >
                        {trainerName}
                      </span>
                      {team && (
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold"
                          style={{
                            backgroundColor: hexToRgba(team.color, 0.14),
                            border: `1px solid ${hexToRgba(team.color, 0.45)}`,
                            color: theme.text,
                          }}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: team.color }}
                          />
                          {team.name}
                        </span>
                      )}
                    </div>
                    {trainerSubtitle && (
                      <p className="text-xs font-semibold truncate mt-0.5" style={{ color: theme.primaryDeep }}>
                        {trainerSubtitle}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-xs font-bold" style={{ color: theme.textMuted }}>
                  Featured Character Showcase
                </div>
              )}

              {style && (
                <div className="text-right shrink-0">
                  <span
                    className="text-[9px] font-bold uppercase tracking-wider block mb-0.5"
                    style={{ color: theme.textMuted }}
                  >
                    Running Style
                  </span>
                  <span
                    className="inline-block px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wide"
                    style={{
                      backgroundColor: style.bg,
                      color: style.text,
                      border: `1.5px solid ${style.border}`,
                    }}
                  >
                    {style.label}
                  </span>
                </div>
              )}
            </div>

            {/* Introduction Note (only when present) */}
            {introText && (
              <div
                className="uma-stagger-in px-4 py-3 rounded-xl text-xs font-medium italic"
                style={
                  {
                    backgroundColor: theme.secondary,
                    borderLeft: `3px solid ${theme.primaryDeep}`,
                    color: theme.text,
                    "--uma-delay": "160ms",
                  } as React.CSSProperties
                }
              >
                &quot;{introText}&quot;
              </div>
            )}

            {/* Staggered Skills List */}
            {config.showSkills && activeEntry.skills.length > 0 && (
              <div className="flex-1 space-y-2">
                <div className="flex items-center justify-between">
                  <span
                    className="text-[11px] font-black uppercase tracking-wider font-display"
                    style={{ color: theme.primaryDeep }}
                  >
                    Featured Skills ({activeEntry.skills.length})
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeEntry.skills.slice(0, 6).map((item, idx) => {
                    const desc =
                      item.customDescription ||
                      item.skill.description ||
                      item.skill.effectDescription ||
                      null;
                    return (
                      <div
                        key={item.id}
                        className="uma-stagger-in p-3 rounded-xl space-y-1"
                        style={
                          {
                            backgroundColor: item.isHighlighted
                              ? theme.secondary
                              : theme.surfaceMuted,
                            border: item.isHighlighted
                              ? `1.5px solid ${theme.primaryDeep}`
                              : `1px solid ${theme.border}`,
                            "--uma-delay": `${180 + idx * 65}ms`,
                          } as React.CSSProperties
                        }
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-xs font-black font-display truncate"
                            style={{ color: theme.text }}
                          >
                            {item.skill.nameEn}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {item.skill.verificationStatus === "verified" && (
                              <ShieldCheck
                                className="w-3.5 h-3.5"
                                style={{ color: theme.primaryDeep }}
                              />
                            )}
                            {item.isHighlighted && (
                              <Star className="w-3.5 h-3.5" fill="#F59E0B" color="#D97706" />
                            )}
                          </div>
                        </div>

                        {desc && (
                          <p
                            className="text-[11px] leading-snug line-clamp-2"
                            style={{ color: theme.textMuted }}
                          >
                            {desc}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
