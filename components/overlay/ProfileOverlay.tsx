"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import { hexToRgba, resolveThemeTokens } from "@/lib/themes";
import { resolveOverlayAnimation } from "@/lib/animations";
import { extractMatchParticipants } from "@/lib/overlayLayout";
import { resolveUmaImageUrls } from "@/lib/umaImages";
import { UmaArtwork } from "@/components/overlay/UmaArtwork";
import { Sparkles, User, Ruler, Weight, Star, AlertTriangle, Shield, Radio } from "lucide-react";

interface ProfileOverlayProps {
  data: OverlayData;
}

export function ProfileOverlay({ data }: ProfileOverlayProps) {
  const char = data.focusedCharacter;
  const player = data.focusedPlayer;
  const tournament = data.tournament;
  const team = player?.teamMembers[0]?.team;
  const theme = resolveThemeTokens(data.overlayThemePreset, data.overlayCustomTheme);

  const viewportClass =
    data.canvasPreset === "720p"
      ? "overlay-viewport-720p"
      : data.canvasPreset === "vertical"
      ? "overlay-viewport-vertical"
      : "overlay-viewport";

  const is720p = data.canvasPreset === "720p";
  const anim = resolveOverlayAnimation(data, "spotlight");
  const { participants } = extractMatchParticipants(data);

  // If no manual focusedCharacter is selected, showcase the top-ranked Mejichan Uma from the confirmed room!
  const mejichanFeatured = !char
    ? [...participants]
        .filter((p) => p.source === "mejichan" && p.uma)
        .sort((a, b) => (b.uma?.rankScore ?? 0) - (a.uma?.rankScore ?? 0))[0] ?? null
    : null;

  if (!char && mejichanFeatured && mejichanFeatured.uma) {
    const fUma = mejichanFeatured.uma;
    const accent = mejichanFeatured.teamColor || theme.primaryDeep;
    const statsList = [
      { label: "Speed", value: fUma.stats?.speed, color: "#38BDF8" },
      { label: "Stamina", value: fUma.stats?.stamina, color: "#FB7185" },
      { label: "Power", value: fUma.stats?.power, color: "#F59E0B" },
      { label: "Guts", value: fUma.stats?.guts, color: "#EC4899" },
      { label: "Wisdom", value: fUma.stats?.wiz, color: "#10B981" },
    ].filter((s): s is { label: string; value: number; color: string } => typeof s.value === "number");

    return (
      <div
        data-animations={anim.transitionsEnabled ? "on" : "off"}
        data-idle={anim.idleEnabled ? "on" : "off"}
        data-float={anim.floatingEnabled ? "on" : "off"}
        className={`${viewportClass} flex items-center justify-center select-none`}
        style={{
          padding: is720p ? "20px" : "36px",
          backgroundColor: data.opaqueBackground ? theme.background : "transparent",
        }}
      >
        <div
          className={`rounded-2xl overflow-hidden backdrop-blur-md flex flex-col ${
            anim.floatingEnabled ? "uma-float-container" : ""
          }`}
          style={{
            width: "min(100%, 1280px)",
            height: "fit-content",
            backgroundColor: hexToRgba(theme.surface, 0.96),
            border: `1.5px solid ${theme.border}`,
            boxShadow: "0 18px 48px rgba(0,0,0,0.55)",
          }}
        >
          <div
            className="flex items-center justify-between px-6 py-3"
            style={{
              backgroundColor: theme.secondary,
              borderBottom: `1.5px solid ${theme.border}`,
            }}
          >
            <div className="flex items-center gap-3">
              <span
                className="px-2.5 py-1 rounded font-extrabold text-[11px] uppercase tracking-wider font-display inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: theme.primaryDeep,
                  color: theme.primaryForeground,
                }}
              >
                <Radio className="w-3 h-3" />
                MEJICHAN UMA PROFILE
              </span>
              <span className="text-sm font-bold" style={{ color: theme.text }}>
                {tournament.name}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <div
                className="px-3 py-1 rounded-lg flex items-center gap-2"
                style={{
                  backgroundColor: hexToRgba(accent, 0.18),
                  border: `1px solid ${hexToRgba(accent, 0.45)}`,
                }}
              >
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: accent }} />
                <span className="text-xs font-bold font-display" style={{ color: theme.text }}>
                  {mejichanFeatured.teamName}
                </span>
              </div>
              <div
                className="flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-lg"
                style={{
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  color: theme.primaryDeep,
                }}
              >
                <User className="w-3.5 h-3.5" />
                <span>Trainer: {mejichanFeatured.playerName}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-6 p-6 items-center">
            <div className="col-span-5 flex justify-center">
              <div
                className="relative w-[340px] h-[440px] rounded-2xl overflow-hidden flex items-center justify-center p-4"
                style={{
                  backgroundColor: theme.surfaceMuted,
                  border: `1.5px solid ${theme.border}`,
                }}
              >
                <div
                  className={`absolute inset-0 blur-3xl pointer-events-none ${
                    anim.idleEnabled ? "uma-idle-glow" : "opacity-25"
                  }`}
                  style={{ backgroundColor: accent }}
                />
                <UmaArtwork
                  urls={fUma.standeeCandidates ?? [fUma.renderImg, fUma.avatarImg]}
                  alt={fUma.characterName}
                  className={`relative z-10 w-full h-full object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.6)] ${
                    anim.floatingEnabled ? "uma-idle-float" : ""
                  }`}
                  fallback={<Sparkles className="w-12 h-12" style={{ color: theme.textMuted }} />}
                />
                <div
                  className="absolute bottom-0 inset-x-0 h-2"
                  style={{ backgroundColor: accent }}
                />
              </div>
            </div>

            <div className="col-span-7 flex flex-col justify-center space-y-5">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap mb-1">
                  {mejichanFeatured.runningStyle && (
                    <span
                      className="px-2.5 py-0.5 rounded text-xs font-black uppercase"
                      style={{
                        backgroundColor: mejichanFeatured.runningStyle.bg,
                        color: mejichanFeatured.runningStyle.text,
                      }}
                    >
                      {mejichanFeatured.runningStyle.label}
                    </span>
                  )}
                  {fUma.rankScore != null && (
                    <span
                      className="px-2.5 py-0.5 rounded font-mono text-xs font-black"
                      style={{
                        backgroundColor: "rgba(250, 204, 21, 0.16)",
                        color: "#FACC15",
                        border: "1px solid rgba(250, 204, 21, 0.35)",
                      }}
                    >
                      ★ SCORE {fUma.rankScore.toLocaleString()}
                    </span>
                  )}
                  {fUma.cardId != null && (
                    <span
                      className="px-2 py-0.5 rounded font-mono text-[11px] font-bold"
                      style={{
                        backgroundColor: theme.surfaceMuted,
                        color: theme.textMuted,
                        border: `1px solid ${theme.border}`,
                      }}
                    >
                      CARD #{fUma.cardId}
                    </span>
                  )}
                </div>
                <h1
                  className="text-4xl font-black font-display tracking-tight"
                  style={{ color: theme.text }}
                >
                  {fUma.characterName}
                </h1>
              </div>

              {statsList.length > 0 && (
                <div
                  className="p-4 rounded-xl space-y-3"
                  style={{
                    backgroundColor: theme.surfaceMuted,
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  <span
                    className="text-[10px] font-black uppercase tracking-widest block"
                    style={{ color: theme.primaryDeep }}
                  >
                    Verified Live Uma Stats (Mejichan)
                  </span>
                  <div className="space-y-2.5">
                    {statsList.map((stat) => {
                      const pct = Math.min(100, Math.max(6, Math.round((stat.value / 1600) * 100)));
                      return (
                        <div key={stat.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span style={{ color: theme.textMuted }}>{stat.label}</span>
                            <span className="font-mono font-black" style={{ color: theme.text }}>
                              {stat.value}
                            </span>
                          </div>
                          <div
                            className="h-2 rounded-full overflow-hidden"
                            style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${pct}%`, backgroundColor: stat.color }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div
            className="flex items-center justify-between px-6 py-2.5 text-xs"
            style={{
              backgroundColor: theme.surfaceMuted,
              borderTop: `1px solid ${theme.border}`,
              color: theme.textMuted,
            }}
          >
            <span className="flex items-center gap-1.5 font-bold" style={{ color: theme.primaryDeep }}>
              <Shield className="w-3.5 h-3.5" />
              LIVE ROOM MATCH ROSTER
            </span>
            <span>
              {data.confirmedRoom?.roomName
                ? `${data.confirmedRoom.roomName} · Room #${data.confirmedRoom.roomId}`
                : "Verified via Mejichan"}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (!char) {
    return (
      <div
        className={`${viewportClass} flex items-center justify-center select-none`}
        style={{ backgroundColor: data.opaqueBackground ? theme.background : "transparent" }}
      >
        <div
          className="p-6 rounded-2xl text-center max-w-md backdrop-blur-md"
          style={{
            backgroundColor: hexToRgba(theme.surface, 0.96),
            border: `1.5px solid ${theme.border}`,
          }}
        >
          <Sparkles className="w-10 h-10 mx-auto mb-2.5" style={{ color: theme.primaryDeep }} />
          <h2 className="text-lg font-black font-display" style={{ color: theme.text }}>
            No Character Profile Selected
          </h2>
          <p className="text-xs mt-1.5" style={{ color: theme.textMuted }}>
            Select a focused Uma Musume character in Admin Control to spotlight their profile.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      data-animations={anim.transitionsEnabled ? "on" : "off"}
      data-idle={anim.idleEnabled ? "on" : "off"}
      data-float={anim.floatingEnabled ? "on" : "off"}
      className={`${viewportClass} flex items-center justify-center select-none`}
      style={{
        padding: is720p ? "20px" : "36px",
        backgroundColor: data.opaqueBackground ? theme.background : "transparent",
      }}
    >
      <div
        className={`rounded-2xl overflow-hidden backdrop-blur-md flex flex-col ${
          anim.floatingEnabled ? "uma-float-container" : ""
        }`}
        style={{
          width: "min(100%, 1280px)",
          height: "fit-content",
          backgroundColor: hexToRgba(theme.surface, theme.isDark ? 0.95 : 0.97),
          border: `1.5px solid ${theme.border}`,
          boxShadow: theme.isDark
            ? "0 14px 40px rgba(0,0,0,0.5)"
            : "0 14px 40px rgba(36, 107, 75, 0.16)",
        }}
      >
        {/* Top Header */}
        <div
          className="flex items-center justify-between px-6 py-3"
          style={{
            backgroundColor: theme.secondary,
            borderBottom: `1.5px solid ${theme.border}`,
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="px-2.5 py-1 rounded font-extrabold text-[11px] uppercase tracking-wider font-display"
              style={{
                backgroundColor: theme.primaryDeep,
                color: theme.primaryForeground,
              }}
            >
              CHARACTER SPOTLIGHT
            </span>
            <span className="text-sm font-bold" style={{ color: theme.text }}>
              {tournament.name}
            </span>
          </div>

          {team && player && (
            <div className="flex items-center gap-2.5">
              <div
                className="px-3 py-1 rounded-lg flex items-center gap-2"
                style={{
                  backgroundColor: hexToRgba(team.color, 0.14),
                  border: `1px solid ${hexToRgba(team.color, 0.4)}`,
                }}
              >
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: team.color }}
                />
                <span className="text-xs font-bold font-display" style={{ color: theme.text }}>
                  {team.name}
                </span>
              </div>
              <div
                className="flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-lg"
                style={{
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  color: theme.primaryDeep,
                }}
              >
                <User className="w-3.5 h-3.5" />
                <span>Trainer: {player.name}</span>
              </div>
            </div>
          )}
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-12 gap-6 p-6 items-center">
          {/* Portrait */}
          <div className="col-span-5 flex justify-center">
            <div
              className="relative w-[320px] h-[420px] rounded-2xl overflow-hidden flex items-center justify-center p-4"
              style={{
                backgroundColor: theme.surfaceMuted,
                border: `1.5px solid ${theme.border}`,
              }}
            >
              <div
                className={`absolute inset-0 blur-3xl pointer-events-none ${
                  anim.idleEnabled ? "uma-idle-glow" : "opacity-20"
                }`}
                style={{ backgroundColor: char.colorMain || theme.primary }}
              />

              <UmaArtwork
                urls={
                  resolveUmaImageUrls({
                    charaId: char.charaId,
                    dbRenderImg: char.detailImg,
                    dbThumbImg: char.thumbImg,
                  }).standeeCandidates
                }
                alt={char.nameEn}
                className={`relative z-10 w-full h-full object-contain p-4 ${
                  anim.floatingEnabled ? "uma-idle-float" : ""
                }`}
                fallback={<Sparkles className="w-12 h-12" style={{ color: theme.textMuted }} />}
              />

              <div
                className="absolute bottom-0 inset-x-0 h-2"
                style={{
                  background: `linear-gradient(to right, ${char.colorMain || theme.primary}, ${
                    char.colorSub || theme.primaryDeep
                  })`,
                }}
              />
            </div>
          </div>

          {/* Info */}
          <div className="col-span-7 flex flex-col justify-center space-y-4">
            <div>
              {char.nameJp && (
                <p
                  className="text-base font-bold font-display tracking-wider"
                  style={{ color: theme.primaryDeep }}
                >
                  {char.nameJp}
                </p>
              )}
              <h1
                className="text-4xl font-black font-display tracking-tight"
                style={{ color: theme.text }}
              >
                {char.nameEn}
              </h1>

              {char.slogan && (
                <p
                  className="text-sm font-semibold italic mt-2 pl-3"
                  style={{
                    color: theme.textMuted,
                    borderLeft: `3px solid ${theme.primary}`,
                  }}
                >
                  &quot;{char.slogan}&quot;
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              {char.height !== null && char.height !== undefined && (
                <div
                  className="p-3 rounded-xl flex items-center gap-2.5"
                  style={{
                    backgroundColor: theme.surfaceMuted,
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  <Ruler className="w-4 h-4 shrink-0" style={{ color: theme.primaryDeep }} />
                  <div>
                    <span
                      className="text-[10px] uppercase font-bold block"
                      style={{ color: theme.textMuted }}
                    >
                      Height
                    </span>
                    <span className="text-sm font-black font-mono" style={{ color: theme.text }}>
                      {char.height} cm
                    </span>
                  </div>
                </div>
              )}

              {char.weight && (
                <div
                  className="p-3 rounded-xl flex items-center gap-2.5"
                  style={{
                    backgroundColor: theme.surfaceMuted,
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  <Weight className="w-4 h-4 shrink-0" style={{ color: theme.primaryDeep }} />
                  <div className="min-w-0">
                    <span
                      className="text-[10px] uppercase font-bold block"
                      style={{ color: theme.textMuted }}
                    >
                      Weight
                    </span>
                    <span
                      className="text-sm font-black truncate block"
                      style={{ color: theme.text }}
                    >
                      {char.weight}
                    </span>
                  </div>
                </div>
              )}

              {(char.colorMain || char.colorSub) && (
                <div
                  className="p-3 rounded-xl flex items-center gap-2.5"
                  style={{
                    backgroundColor: theme.surfaceMuted,
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  <div className="flex -space-x-1">
                    {char.colorMain && (
                      <div
                        className="w-4 h-4 rounded-full border border-black/20"
                        style={{ backgroundColor: char.colorMain }}
                      />
                    )}
                    {char.colorSub && (
                      <div
                        className="w-4 h-4 rounded-full border border-black/20"
                        style={{ backgroundColor: char.colorSub }}
                      />
                    )}
                  </div>
                  <div>
                    <span
                      className="text-[10px] uppercase font-bold block"
                      style={{ color: theme.textMuted }}
                    >
                      Colors
                    </span>
                    <span
                      className="text-xs font-mono font-bold"
                      style={{ color: theme.text }}
                    >
                      {char.colorMain}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {char.profile && (
              <div
                className="p-3.5 rounded-xl"
                style={{
                  backgroundColor: theme.surfaceMuted,
                  border: `1px solid ${theme.border}`,
                }}
              >
                <span
                  className="text-[10px] font-bold uppercase tracking-wider block mb-1"
                  style={{ color: theme.primaryDeep }}
                >
                  Official Biography
                </span>
                <p className="text-xs leading-relaxed font-medium" style={{ color: theme.text }}>
                  {char.profile}
                </p>
              </div>
            )}

            {(char.strengths || char.weaknesses) && (
              <div className="grid grid-cols-2 gap-3">
                {char.strengths && (
                  <div
                    className="p-3 rounded-xl"
                    style={{
                      backgroundColor: theme.secondary,
                      border: `1px solid ${theme.border}`,
                    }}
                  >
                    <div
                      className="flex items-center gap-1.5 text-xs font-bold mb-1"
                      style={{ color: theme.primaryDeep }}
                    >
                      <Star className="w-3.5 h-3.5" />
                      <span>Strengths</span>
                    </div>
                    <p className="text-xs" style={{ color: theme.text }}>
                      {char.strengths}
                    </p>
                  </div>
                )}

                {char.weaknesses && (
                  <div
                    className="p-3 rounded-xl"
                    style={{
                      backgroundColor: theme.surfaceMuted,
                      border: `1px solid ${theme.border}`,
                    }}
                  >
                    <div
                      className="flex items-center gap-1.5 text-xs font-bold mb-1"
                      style={{ color: theme.accentCoral }}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Weaknesses</span>
                    </div>
                    <p className="text-xs" style={{ color: theme.text }}>
                      {char.weaknesses}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between px-6 py-2.5 text-xs"
          style={{
            backgroundColor: theme.surfaceMuted,
            borderTop: `1px solid ${theme.border}`,
            color: theme.textMuted,
          }}
        >
          <span className="flex items-center gap-1.5 font-bold" style={{ color: theme.primaryDeep }}>
            <Shield className="w-3.5 h-3.5" />
            AUTHENTIC CHARACTER DATA
          </span>
          <span>Data verified via Umapyoi.net</span>
        </div>
      </div>
    </div>
  );
}
