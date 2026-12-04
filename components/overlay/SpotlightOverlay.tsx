"use client";

import { useEffect, useMemo, useState } from "react";
import type { OverlayData, SpotlightEntryDTO } from "@/lib/useOverlayRealtime";
import { hexToRgba, resolveThemeTokens, type ThemeTokens } from "@/lib/themes";
import { normalizeRunningStyle } from "@/lib/overlayLayout";
import { resolveUmaImageUrls } from "@/lib/umaImages";
import { resolveOverlayAnimation } from "@/lib/animations";
import { OverlayTransitionWrapper } from "@/components/overlay/OverlayTransitionWrapper";
import { Sparkles, Star } from "lucide-react";

interface SpotlightOverlayProps {
  data: OverlayData;
}

function resolveCanonicalEntryData(entry: SpotlightEntryDTO) {
  // Single source of truth: canonical Uma Profile (UmaOutfit) + optional presentation-only overrides
  const canonicalTrainer = entry.player || entry.outfit?.trainerPlayer || null;
  const trainerName = entry.customTrainerName || canonicalTrainer?.name || null;
  const trainerSubtitle = entry.customTrainerSubtitle || entry.outfit?.trainerSubtitle || null;
  const team = canonicalTrainer?.teamMembers?.[0]?.team || null;
  const runningStyle = entry.runningStyle || entry.outfit?.runningStyle || null;
  const description =
    entry.customDescription || entry.outfit?.description || entry.character?.slogan || null;

  const canonicalSkills =
    entry.outfit?.outfitSkills && entry.outfit.outfitSkills.length > 0
      ? entry.outfit.outfitSkills
      : entry.skills || [];

  const umaAptitudes = entry.umaAptitudes || entry.outfit?.umaAptitudes || null;
  const umaStats = entry.umaStats || entry.outfit?.umaStats || null;

  return {
    trainerName,
    trainerSubtitle,
    team,
    runningStyle,
    description,
    skills: canonicalSkills,
    umaAptitudes,
    umaStats,
  };
}

function FramelessArtwork({
  entry,
  theme,
  compact = false,
  idleEnabled = true,
  floatingEnabled = true,
  showParticles = false,
}: {
  entry: SpotlightEntryDTO;
  theme: ThemeTokens;
  compact?: boolean;
  idleEnabled?: boolean;
  floatingEnabled?: boolean;
  showParticles?: boolean;
}) {
  const candidates = useMemo(
    () =>
      resolveUmaImageUrls({
        cardId: entry.outfit?.outfitId ?? null,
        charaId: entry.character?.charaId ?? null,
        dbRenderImg: entry.outfit?.renderImg || entry.character?.detailImg || null,
        dbThumbImg: entry.outfit?.thumbImg || entry.character?.thumbImg || null,
      }).standeeCandidates,
    [entry]
  );
  const [idx, setIdx] = useState(0);
  const activeSrc = candidates[idx] || null;
  const accentColor = entry.character.colorMain || theme.primaryDeep;

  return (
    <div className="relative w-full h-full flex items-end justify-center overflow-visible">
      {/* Subtle Ambient Particles (Dynamic preset only) */}
      {showParticles && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {[16, 35, 56, 74, 88].map((leftPct, i) => (
            <span
              key={leftPct}
              className="uma-idle-particle absolute bottom-8 w-2 h-2 rounded-full"
              style={
                {
                  left: `${leftPct}%`,
                  backgroundColor: i % 2 === 0 ? accentColor : "#FDE68A",
                  "--uma-pdur": `${4.8 + i * 0.7}s`,
                  "--uma-pdelay": `${i * 0.85}s`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {activeSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={activeSrc}
          alt={entry.character.nameEn}
          onError={() => {
            if (idx < candidates.length - 1) setIdx((i) => i + 1);
          }}
          className={`relative z-10 w-full h-full object-contain object-bottom ${
            compact ? "max-h-[260px]" : "max-h-full"
          } drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] ${
            floatingEnabled && !compact ? "uma-idle-float" : ""
          }`}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <Sparkles
            className={`w-16 h-16 text-white/30 ${idleEnabled ? "uma-idle-breathe" : ""}`}
          />
        </div>
      )}
    </div>
  );
}

export function SpotlightOverlay({ data }: SpotlightOverlayProps) {
  const config = data.activeSpotlightConfig;
  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);
  const anim = resolveOverlayAnimation(data, "spotlight");

  const viewportClass =
    data.canvasPreset === "720p"
      ? "overlay-viewport-720p"
      : data.canvasPreset === "vertical"
      ? "overlay-viewport-vertical"
      : "overlay-viewport";

  const is720p = data.canvasPreset === "720p";

  const entries = useMemo(() => {
    if (!config?.entries?.length) return [];
    const pub = config.entries.filter((e) => e.status === "published");
    return pub.length > 0 ? pub : config.entries;
  }, [config]);

  const [seqIndex, setSeqIndex] = useState(config?.activeEntryIndex ?? 0);
  const [pageHidden, setPageHidden] = useState(false);

  // Pause idle & floating animations when OBS scene/browser tab is hidden
  useEffect(() => {
    const onVis = () => setPageHidden(document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Manual operator commands always take priority over autoplay
  useEffect(() => {
    if (typeof config?.activeEntryIndex === "number") {
      queueMicrotask(() => setSeqIndex(config.activeEntryIndex));
    }
  }, [config?.activeEntryIndex, config?.id]);

  // Reset slideshow interval cleanly on manual navigation
  const resetKey = `${config?.id || ""}:${config?.activeEntryIndex ?? 0}:${config?.updatedAt || ""}`;
  useEffect(() => {
    if (
      pageHidden ||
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
  }, [config, entries.length, pageHidden, resetKey]);

  const effectiveIdle = anim.idleEnabled && !pageHidden;
  const effectiveFloat = anim.floatingEnabled && !pageHidden;

  if (!config || entries.length === 0) {
    return (
      <div
        className={`${viewportClass} flex items-center justify-center select-none`}
        style={{ backgroundColor: "#0B0A0F" }}
      >
        <div
          className="px-7 py-6 rounded-2xl text-center max-w-md"
          style={{
            backgroundColor: "rgba(18, 16, 24, 0.92)",
            border: "1px solid rgba(255, 255, 255, 0.1)",
          }}
        >
          <Sparkles className="w-9 h-9 mx-auto mb-2 text-emerald-400" />
          <h2 className="text-base font-black font-display text-white">
            Uma Spotlight Not Configured
          </h2>
          <p className="text-xs mt-1 text-white/60">
            Select existing Uma Profiles in Admin → Profiles &amp; Spotlight.
          </p>
        </div>
      </div>
    );
  }

  const safeIndex = Math.max(0, Math.min(seqIndex, entries.length - 1));
  const activeEntry = entries[safeIndex];

  // =========================================================================
  // MULTI-PROFILE SHOWCASE MODE (Dark Broadcast Cards matching Reference 2)
  // =========================================================================
  if (config.presentationMode === "multi") {
    const visibleCards = entries.slice(0, 4);
    const cardWidth =
      visibleCards.length === 1
        ? is720p
          ? "540px"
          : "660px"
        : visibleCards.length === 2
        ? is720p
          ? "460px"
          : "560px"
        : visibleCards.length === 3
        ? is720p
          ? "365px"
          : "450px"
        : is720p
        ? "285px"
        : "350px";

    return (
      <div
        data-animations={anim.transitionsEnabled ? "on" : "off"}
        data-idle={effectiveIdle ? "on" : "off"}
        data-float={effectiveFloat ? "on" : "off"}
        className={`${viewportClass} flex flex-col items-center justify-center select-none overflow-hidden`}
        style={{
          padding: is720p ? "20px" : "36px",
          background:
            "radial-gradient(circle at 20% 50%, rgba(28, 78, 56, 0.35) 0%, #09080D 58%)",
        }}
      >
        <div className="flex flex-col gap-5 max-w-full">
          {/* Minimal Broadcast Header */}
          <div className="flex items-center justify-between gap-4 px-1">
            <div className="flex items-center gap-3">
              <span
                className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider font-display"
                style={{ backgroundColor: "#FDE68A", color: "#1C1917" }}
              >
                SPOTLIGHT
              </span>
              <span className="text-base font-black font-display text-white">
                {config.name}
              </span>
            </div>
            <span className="text-xs font-bold uppercase tracking-widest text-white/50">
              {data.tournament.name}
            </span>
          </div>

          <div className="flex items-stretch gap-5">
            {visibleCards.map((entry, idx) => {
              const resolved = resolveCanonicalEntryData(entry);
              const style = normalizeRunningStyle(resolved.runningStyle);
              const outfitLabel = entry.outfit?.outfitName || entry.outfit?.titleEn || "Original";
              const accent = entry.character.colorMain || theme.primaryDeep;

              return (
                <div
                  key={entry.id}
                  className={`uma-stagger-in flex flex-col rounded-2xl overflow-hidden ${
                    effectiveFloat ? "uma-float-card" : ""
                  }`}
                  style={
                    {
                      width: cardWidth,
                      background: `linear-gradient(160deg, ${hexToRgba(
                        accent,
                        0.32
                      )} 0%, rgba(14, 12, 20, 0.96) 45%)`,
                      border: "1px solid rgba(255,255,255,0.1)",
                      boxShadow: "0 18px 42px rgba(0,0,0,0.48)",
                      "--uma-delay": `${idx * 85}ms`,
                      "--uma-float-delay": `${idx * 0.95}s`,
                    } as React.CSSProperties
                  }
                >
                  <div className="pt-4 px-4" style={{ height: is720p ? "210px" : "260px" }}>
                    <FramelessArtwork
                      key={entry.id}
                      entry={entry}
                      theme={theme}
                      compact
                      idleEnabled={effectiveIdle}
                      floatingEnabled={effectiveFloat}
                    />
                  </div>

                  <div
                    className="p-5 space-y-3 flex-1 flex flex-col"
                    style={{
                      backgroundColor: "rgba(10, 9, 15, 0.85)",
                      borderTop: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <div>
                      {config.showTeam && resolved.team && (
                        <span className="text-[10px] font-black uppercase tracking-[0.18em] text-white/55 block">
                          {resolved.team.shortName || resolved.team.name}
                        </span>
                      )}
                      <h3 className="text-xl font-black font-display text-white truncate">
                        {resolved.trainerName || entry.character.nameEn}
                      </h3>
                      <p className="text-xs font-semibold text-white/60 truncate mt-0.5">
                        {entry.character.nameEn} · {outfitLabel}
                        {config.showRunningStyle && style ? ` · ${style.label}` : ""}
                      </p>
                    </div>

                    {config.showSkills && resolved.skills.length > 0 && (
                      <p className="text-[11px] leading-relaxed text-white/80">
                        {resolved.skills.map((s, sIdx) => (
                          <span key={s.id}>
                            <span
                              className={
                                s.isHighlighted ? "text-amber-300 font-bold" : "text-white/80"
                              }
                            >
                              {s.skill.nameEn}
                            </span>
                            {sIdx < resolved.skills.length - 1 && (
                              <span className="text-white/35 mx-1.5">·</span>
                            )}
                          </span>
                        ))}
                      </p>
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
  // SINGLE & SLIDESHOW HERO SPOTLIGHT (Matches Reference 2 Exactly!)
  // =========================================================================
  const resolved = resolveCanonicalEntryData(activeEntry);
  const trainerSubtitle = config.showTrainerSubtitle ? resolved.trainerSubtitle : null;
  const team = config.showTeam ? resolved.team : null;
  const style = config.showRunningStyle ? normalizeRunningStyle(resolved.runningStyle) : null;
  const outfitLabel =
    activeEntry.outfit?.outfitName || activeEntry.outfit?.titleEn || "Original";
  const introText = config.showDescription ? resolved.description : null;
  const accentColor = activeEntry.character.colorMain || theme.primaryDeep;

  // Headline mirrors Reference 2: Trainer Name as hero (or Character Name if no trainer)
  const heroHeading = resolved.trainerName || activeEntry.character.nameEn;
  const apt = resolved.umaAptitudes;
  const stats = resolved.umaStats;

  const hasAptitudes = Boolean(apt?.surface || apt?.distance || apt?.style);
  const hasStats = Boolean(
    stats &&
      (stats.speed != null ||
        stats.stamina != null ||
        stats.power != null ||
        stats.guts != null ||
        stats.wisdom != null)
  );

  const subMetaParts = [
    stats?.rank || null,
    stats?.score != null ? String(stats.score) : null,
    style ? style.label : null,
    stats?.popularity != null ? `Popular #${stats.popularity}` : null,
    !stats?.rank && resolved.trainerName ? activeEntry.character.nameEn : null,
    !stats?.rank ? outfitLabel : null,
    trainerSubtitle,
  ].filter(Boolean);

  return (
    <div
      data-animations={anim.transitionsEnabled ? "on" : "off"}
      data-idle={effectiveIdle ? "on" : "off"}
      data-float={effectiveFloat ? "on" : "off"}
      className={`${viewportClass} relative flex items-center justify-center select-none overflow-hidden`}
      style={{
        background: `linear-gradient(90deg, ${hexToRgba(
          accentColor,
          0.52
        )} 0%, ${hexToRgba(accentColor, 0.22)} 34%, #0B0A10 56%, #09080D 100%)`,
      }}
    >
      {/* Subtle Ambient Glow on Left Behind Character */}
      <div
        className={`absolute -left-24 top-1/2 -translate-y-1/2 w-[620px] h-[620px] rounded-full blur-[120px] pointer-events-none ${
          effectiveIdle ? "uma-idle-glow" : "opacity-25"
        }`}
        style={{ backgroundColor: accentColor }}
      />

      {/* Subtle Slide Progress Indicator (top-right, unobtrusive) */}
      {entries.length > 1 && (
        <div className="absolute top-6 right-8 z-30 flex items-center gap-2">
          {entries.map((e, i) => (
            <span
              key={e.id}
              className="h-1.5 rounded-full transition-all"
              style={{
                width: i === safeIndex ? "24px" : "8px",
                backgroundColor: i === safeIndex ? "#FDE68A" : "rgba(255,255,255,0.22)",
              }}
            />
          ))}
          <span className="ml-1 text-xs font-mono font-bold text-white/55">
            {safeIndex + 1}/{entries.length}
          </span>
        </div>
      )}

      {/* Slideshow Slide-to-Slide Transition Wrapper */}
      <OverlayTransitionWrapper
        transitionKey={activeEntry.id}
        enabled={anim.transitionsEnabled}
        idleEnabled={effectiveIdle}
        floatingEnabled={effectiveFloat}
        reducedMotion={anim.reducedMotion}
        styleType={anim.transitionStyle}
        durationMs={anim.durationMs}
        intensity={anim.intensity}
      >
        <div
          className={`relative z-10 w-full h-full grid grid-cols-12 items-center ${
            is720p ? "px-8 gap-6" : "px-14 gap-10"
          }`}
          style={{
            width: is720p ? "1280px" : "1920px",
            height: is720p ? "720px" : "1080px",
          }}
        >
          {/* LEFT: Large Frameless Character Artwork anchored cleanly */}
          <div
            className="col-span-5 h-full flex items-end justify-center pt-10 uma-portrait-reveal"
          >
            <FramelessArtwork
              key={activeEntry.id}
              entry={activeEntry}
              theme={theme}
              idleEnabled={effectiveIdle}
              floatingEnabled={effectiveFloat}
              showParticles={anim.allowParticles}
            />
          </div>

          {/* RIGHT: Sleek Obsidian Floating Broadcast Card (Reference 2) */}
          <div className="col-span-7 flex items-center justify-start pr-4">
            <div
              className={`w-full max-w-[920px] rounded-2xl ${
                is720p ? "p-7 space-y-5" : "p-10 space-y-7"
              } backdrop-blur-md ${effectiveFloat ? "uma-float-container" : ""}`}
              style={{
                backgroundColor: "rgba(11, 10, 16, 0.84)",
                border: "1px solid rgba(255, 255, 255, 0.09)",
                boxShadow: "0 24px 60px rgba(0, 0, 0, 0.55)",
              }}
            >
              {/* Header Block: Team Eyebrow -> Big White Name -> Clean Dot Subtitle */}
              <div className="uma-stagger-in space-y-1.5" style={{ "--uma-delay": "70ms" } as React.CSSProperties}>
                {(team || data.tournament.name) && (
                  <div className="flex items-center gap-2">
                    {team && (
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: team.color }}
                      />
                    )}
                    <span className="text-xs font-black uppercase tracking-[0.2em] text-white/60">
                      {team ? team.shortName || team.name : data.tournament.name}
                    </span>
                  </div>
                )}

                <h1
                  className={`${
                    is720p ? "text-4xl" : "text-5xl"
                  } font-black font-display tracking-tight text-white leading-none`}
                >
                  {heroHeading}
                </h1>

                {subMetaParts.length > 0 && (
                  <p
                    className={`${
                      is720p ? "text-sm" : "text-base"
                    } font-semibold text-white/60 pt-0.5`}
                  >
                    {subMetaParts.join(" · ")}
                  </p>
                )}
              </div>

              {/* APTITUDE ROW (SURFACE / DISTANCE / STYLE) — Matches Reference Screenshot */}
              {hasAptitudes && (
                <div
                  className="uma-stagger-in grid grid-cols-3 gap-6 py-1"
                  style={{ "--uma-delay": "110ms" } as React.CSSProperties}
                >
                  {(
                    [
                      { label: "SURFACE", value: apt?.surface },
                      { label: "DISTANCE", value: apt?.distance },
                      { label: "STYLE", value: apt?.style },
                    ] as const
                  ).map((item) => (
                    <div key={item.label}>
                      <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45 block">
                        {item.label}
                      </span>
                      <span
                        className={`${
                          is720p ? "text-2xl" : "text-3xl"
                        } font-black font-display mt-1 block`}
                        style={{
                          color: item.value === "S" ? "#FDE68A" : "#FFFFFF",
                        }}
                      >
                        {item.value || "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* 5-STAT ROW (SPEED / STAMINA / POWER / GUTS / WISDOM) — Matches Reference Screenshot */}
              {hasStats && (
                <div
                  className="uma-stagger-in grid grid-cols-5 gap-4 py-1"
                  style={{ "--uma-delay": "145ms" } as React.CSSProperties}
                >
                  {(
                    [
                      { label: "SPEED", value: stats?.speed },
                      { label: "STAMINA", value: stats?.stamina },
                      { label: "POWER", value: stats?.power },
                      { label: "GUTS", value: stats?.guts },
                      { label: "WISDOM", value: stats?.wisdom },
                    ] as const
                  ).map((st) => (
                    <div key={st.label}>
                      <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45 block">
                        {st.label}
                      </span>
                      <span
                        className={`${
                          is720p ? "text-xl" : "text-3xl"
                        } font-black font-mono tabular-nums text-white mt-1 block`}
                      >
                        {st.value != null ? st.value : "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Fallback Character / Outfit / Style Row when no Aptitudes or Stats entered yet */}
              {!hasAptitudes && !hasStats && (
                <div
                  className="uma-stagger-in grid grid-cols-3 gap-6 py-1"
                  style={{ "--uma-delay": "120ms" } as React.CSSProperties}
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45 block">
                      CHARACTER
                    </span>
                    <span
                      className={`${
                        is720p ? "text-lg" : "text-2xl"
                      } font-black font-display text-white mt-1 block truncate`}
                    >
                      {activeEntry.character.nameEn}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45 block">
                      OUTFIT
                    </span>
                    <span
                      className={`${
                        is720p ? "text-lg" : "text-2xl"
                      } font-black font-display text-white mt-1 block truncate`}
                    >
                      {outfitLabel}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45 block">
                      STYLE
                    </span>
                    <span
                      className={`${
                        is720p ? "text-lg" : "text-2xl"
                      } font-black font-display mt-1 block truncate`}
                      style={{ color: style ? "#FDE68A" : "#FFFFFF" }}
                    >
                      {style ? style.label : "—"}
                    </span>
                  </div>
                </div>
              )}

              {/* Optional Character / Operator Bio Note */}
              {introText && (
                <p
                  className="uma-stagger-in text-sm italic text-white/70 pl-3.5"
                  style={
                    {
                      borderLeft: `2.5px solid ${accentColor}`,
                      "--uma-delay": "160ms",
                    } as React.CSSProperties
                  }
                >
                  &quot;{introText}&quot;
                </p>
              )}

              {/* ALL ASSIGNED SKILLS — Sleek Dot-Separated Inline Broadcast Flow (Reference 2) */}
              {config.showSkills && resolved.skills.length > 0 && (
                <div
                  className="uma-stagger-in pt-2 border-t border-white/10 space-y-2"
                  style={{ "--uma-delay": "200ms" } as React.CSSProperties}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/45">
                      SKILLS ({resolved.skills.length})
                    </span>
                  </div>

                  <p
                    className={`${
                      is720p ? "text-sm leading-relaxed" : "text-[17px] leading-relaxed"
                    } font-medium text-white/85`}
                  >
                    {resolved.skills.map((item, idx) => (
                      <span key={item.id}>
                        <span
                          className={
                            item.isHighlighted
                              ? "text-amber-300 font-bold inline-flex items-center gap-1"
                              : "text-white/85"
                          }
                        >
                          {item.isHighlighted && (
                            <Star
                              className="w-3.5 h-3.5 inline shrink-0"
                              fill="#FCD34D"
                              color="#F59E0B"
                            />
                          )}
                          {item.skill.nameEn}
                        </span>
                        {idx < resolved.skills.length - 1 && (
                          <span className="text-white/35 mx-2">·</span>
                        )}
                      </span>
                    ))}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </OverlayTransitionWrapper>
    </div>
  );
}
