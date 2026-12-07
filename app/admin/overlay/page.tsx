"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { OverlayPreviewFrame } from "@/components/admin/OverlayPreviewFrame";
import { useTournaments } from "@/lib/useTournaments";
import { ErrorState, OverlaySettingsSkeleton } from "@/components/ui/Skeleton";
import {
  DEFAULT_OVERLAY_LAYOUT_RESET,
  type LayoutPreset,
  type OverlayAlignment,
  type ParticipantDisplayMode,
  type SizeToken,
} from "@/lib/overlayLayout";
import type { PresentationMode } from "@/lib/race-engine/presentation";
import {
  Check,
  Copy,
  ExternalLink,
  Layers,
  Monitor,
  Radio,
  RotateCcw,
  Sliders,
  Sparkles,
  User,
  Users,
} from "lucide-react";

interface OverlaySettingsDTO {
  overlayMode: PresentationMode;
  showRosterPanel: boolean;
  showEventHeader: boolean;
  showTournamentHeader: boolean;
  showTrackInfo: boolean;
  showGateNumbers: boolean;
  canvasPreset?: "1080p" | "720p" | "vertical";
  showUmaName?: boolean;
  showOutfitName?: boolean;
  showPlayerName?: boolean;
  showTeamName?: boolean;
  participantDisplayMode?: ParticipantDisplayMode;
  showRunningStyle?: boolean;
  showTeamLogo?: boolean;
  showTeamColor?: boolean;
  showPortrait?: boolean;
  layoutPreset?: LayoutPreset;
  autoFit?: boolean;
  gridColumns?: number | null;
  portraitSize?: SizeToken;
  textSize?: SizeToken;
  overlayAlign?: OverlayAlignment;
  opaqueBackground?: boolean;
  animationsEnabled?: boolean;
  currentMatchId: string | null;
  currentMatch: {
    id: string;
    matchNumber: number;
    title: string | null;
    status: string;
    raceType: string;
    trackName: string;
    distance: number;
  } | null;
}

interface TournamentDTO {
  id: string;
  name: string;
  day: string | null;
  stage: string | null;
  status: string;
  overlayAccessKey?: string | null;
  groups: Array<{
    id: string;
    name: string;
    matches: Array<{
      id: string;
      matchNumber: number;
      title: string | null;
      status: string;
      raceType: string;
      trackName: string;
      distance: number;
    }>;
  }>;
  overlaySettings: OverlaySettingsDTO | null;
}

interface PreviewTarget {
  key: string;
  label: string;
  desc: string;
  path: (tournamentId: string) => string;
  mode?: PresentationMode;
  kind: "master" | "scene" | "widget";
  resolution: string;
}

const OVERLAY_SOURCES: PreviewTarget[] = [
  {
    key: "auto",
    label: "Master Auto-Switch",
    desc: "1 OBS Browser Source untuk semua scene (otomatis berganti dari Broadcast Control)",
    path: (id) => `/overlay/${id}`,
    kind: "master",
    resolution: "1920×1080",
  },
  {
    key: "idle",
    label: "Idle / Standby",
    desc: "Tampilan pembuka, pengumuman & jadwal match berikutnya",
    path: (id) => `/overlay/${id}/idle`,
    mode: "idle",
    kind: "scene",
    resolution: "1920×1080",
  },
  {
    key: "lobby",
    label: "Lobby Roster",
    desc: "Full-screen panel VS / grid roster Mejichan lengkap dengan gambar Uma",
    path: (id) => `/overlay/${id}/lobby`,
    mode: "lobby",
    kind: "scene",
    resolution: "1920×1080",
  },
  {
    key: "big-three-pre",
    label: "Pre-Race Big Three",
    desc: "3 Uma unggulan sebelum race dimulai",
    path: (id) => `/overlay/${id}/big-three?mode=pre`,
    mode: "pre_race_spotlight",
    kind: "scene",
    resolution: "1920×1080",
  },
  {
    key: "live",
    label: "Live Race HUD",
    desc: "Transparan di tengah untuk gameplay + header, roster & live standings",
    path: (id) => `/overlay/${id}/live`,
    mode: "live",
    kind: "scene",
    resolution: "1920×1080",
  },
  {
    key: "result",
    label: "Official Result",
    desc: "Tabel hasil pertandingan & poin tim",
    path: (id) => `/overlay/${id}/result`,
    mode: "result",
    kind: "scene",
    resolution: "1920×1080",
  },
  {
    key: "big-three-post",
    label: "Post-Race Top 3",
    desc: "Podium resmi juara 1, 2, 3 setelah hasil dikonfirmasi",
    path: (id) => `/overlay/${id}/big-three?mode=post`,
    mode: "post_race_spotlight",
    kind: "scene",
    resolution: "1920×1080",
  },
  {
    key: "standings",
    label: "Standings",
    desc: "Klasemen poin turnamen keseluruhan",
    path: (id) => `/overlay/${id}/standings`,
    mode: "standings",
    kind: "scene",
    resolution: "1920×1080",
  },
  {
    key: "next-match",
    label: "Next Match",
    desc: "Preview track, cuaca, kondisi & roster tim/trainer",
    path: (id) => `/overlay/${id}/next-match`,
    mode: "next_match",
    kind: "scene",
    resolution: "1920×1080",
  },
  {
    key: "profile",
    label: "Uma Profile",
    desc: "Showcase 1 Uma + stats live dari Mejichan",
    path: (id) => `/overlay/${id}/profile`,
    mode: "profile",
    kind: "scene",
    resolution: "1920×1080",
  },
  {
    key: "roster",
    label: "Widget: Roster",
    desc: "Hanya kartu peserta & portrait Uma (transparan)",
    path: (id) => `/overlay/${id}/roster`,
    kind: "widget",
    resolution: "Auto / Bottom",
  },
  {
    key: "positions",
    label: "Widget: Position Board",
    desc: "Papan posisi realtime terpisah (No. Identitas + Rank + Efek Status)",
    path: (id) => `/overlay/${id}/positions`,
    kind: "widget",
    resolution: "Auto / Right",
  },
  {
    key: "header",
    label: "Widget: Header",
    desc: "Hanya banner nama turnamen, match & Room ID",
    path: (id) => `/overlay/${id}/header`,
    kind: "widget",
    resolution: "Auto / Top",
  },
  {
    key: "track",
    label: "Widget: Track Detail",
    desc: "Hanya info lintasan, jarak, cuaca & kondisi",
    path: (id) => `/overlay/${id}/track`,
    kind: "widget",
    resolution: "Auto / Compact",
  },
];

const ALIGN_OPTIONS: Array<{ value: OverlayAlignment; label: string }> = [
  { value: "top-left", label: "Top Left" },
  { value: "top-center", label: "Top Center" },
  { value: "top-right", label: "Top Right" },
  { value: "center", label: "Center" },
  { value: "bottom-left", label: "Bottom Left" },
  { value: "bottom-center", label: "Bottom Center" },
  { value: "bottom-right", label: "Bottom Right" },
];

export default function OverlayHubPage() {
  const {
    tournaments,
    loaded,
    error,
    refresh: refreshTournaments,
  } = useTournaments<TournamentDTO>(0, { compact: true });

  const [selectedTournamentId, setSelectedTournamentId] = useState("");
  const [previewKey, setPreviewKey] = useState("auto");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [previewNonce, setPreviewNonce] = useState(0);

  const tournament = useMemo(() => {
    return (
      tournaments.find((t) => t.id === selectedTournamentId) ||
      tournaments.find((t) => t.status === "Live") ||
      tournaments[0] ||
      null
    );
  }, [tournaments, selectedTournamentId]);

  const overlay = tournament?.overlaySettings ?? null;
  const allMatches = useMemo(() => {
    if (!tournament) return [];
    return tournament.groups.flatMap((g) =>
      g.matches.map((m) => ({ ...m, groupName: g.name })),
    );
  }, [tournament]);

  const activeSource =
    OVERLAY_SOURCES.find((s) => s.key === previewKey) ?? OVERLAY_SOURCES[0];

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const patchOverlay = async (payload: Record<string, unknown>, message?: string) => {
    if (!tournament) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/overlay/${tournament.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          overlayThemePreset: "broadcast-dark",
          ...payload,
        }),
      });
      if (res.ok) {
        await refreshTournaments();
        setPreviewNonce((n) => n + 1);
        if (message) showToast(message);
      }
    } finally {
      setSaving(false);
    }
  };

  const withOverlayKey = (path: string) => {
    const k = tournament?.overlayAccessKey;
    if (!k) return path;
    return `${path}${path.includes("?") ? "&" : "?"}key=${encodeURIComponent(k)}`;
  };

  const copySourceUrl = (key: string, path: string) => {
    if (typeof window === "undefined") return;
    navigator.clipboard.writeText(`${window.location.origin}${withOverlayKey(path)}`);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  if (!loaded) {
    return (
      <AdminShell loading>
        <OverlaySettingsSkeleton />
      </AdminShell>
    );
  }

  if (error && !tournament) {
    return (
      <AdminShell>
        <ErrorState message={error} onRetry={() => void refreshTournaments()} />
      </AdminShell>
    );
  }

  if (!tournament) {
    return (
      <AdminShell>
        <div className="max-w-xl mx-auto mt-16 p-8 rounded-2xl bg-[#12101A] border border-[#2A253D] text-center space-y-4">
          <Radio className="w-10 h-10 mx-auto text-[#FACC15]" />
          <h1 className="text-xl font-black font-display">Belum Ada Turnamen</h1>
          <p className="text-xs text-zinc-400">
            Buat turnamen terlebih dahulu di menu Tournament Setup agar URL OBS Overlay tersedia.
          </p>
          <Link
            href="/admin/tournaments"
            className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-extrabold bg-[#FACC15] hover:bg-[#FDE047] text-[#09080D] transition-colors"
          >
            Buka Tournament Setup →
          </Link>
        </div>
      </AdminShell>
    );
  }

  const activePath = withOverlayKey(activeSource.path(tournament.id));
  const masterSource = OVERLAY_SOURCES[0];
  const sceneSources = OVERLAY_SOURCES.filter((s) => s.kind === "scene");
  const widgetSources = OVERLAY_SOURCES.filter((s) => s.kind === "widget");

  return (
    <AdminShell
      tournament={tournament}
      currentMatch={overlay?.currentMatch ?? null}
      overlayMode={overlay?.overlayMode}
    >
      <div className="max-w-7xl mx-auto space-y-5 pb-12">
        {/* Top Bar */}
        <div className="rounded-2xl bg-[#12101A] border border-[#2A253D] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#FACC15]">
              OBS Browser Sources & Layout
            </div>
            <h1 className="text-2xl font-black font-display text-white">
              OBS Overlay Hub
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {tournaments.length > 1 && (
              <select
                value={tournament.id}
                onChange={(e) => setSelectedTournamentId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
              >
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}

            {allMatches.length > 0 && (
              <select
                value={overlay?.currentMatchId ?? ""}
                onChange={(e) =>
                  void patchOverlay(
                    { currentMatchId: e.target.value || null },
                    "Active match updated on OBS",
                  )
                }
                className="px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
              >
                <option value="">-- Active Match --</option>
                {allMatches.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.groupName} · M{m.matchNumber} ({m.trackName} {m.distance}m)
                  </option>
                ))}
              </select>
            )}

            {toast && (
              <span className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                {toast}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Live Preview + Copyable OBS URLs */}
          <div className="lg:col-span-7 space-y-5">
            {/* Live OBS Preview Card */}
            <section className="rounded-2xl bg-[#12101A] border border-[#2A253D] p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-[#FACC15]" />
                  <h2 className="text-sm font-black font-display uppercase tracking-wider text-white">
                    Live OBS Preview — {activeSource.label}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {activeSource.mode && overlay?.overlayMode !== activeSource.mode && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        void patchOverlay(
                          { overlayMode: activeSource.mode },
                          `OBS scene switched to ${activeSource.label}`,
                        )
                      }
                      className="px-3 py-1 rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#09080D] text-xs font-black cursor-pointer disabled:opacity-50"
                    >
                      Set Live on OBS
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => copySourceUrl(activeSource.key, activePath)}
                    className="px-2.5 py-1 rounded-lg bg-[#191624] hover:bg-white/10 border border-[#2A253D] text-xs font-bold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === activeSource.key ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                  <a
                    href={activePath}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-lg bg-[#191624] hover:bg-white/10 border border-[#2A253D] text-zinc-300 hover:text-white"
                    title="Open in new tab"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* Quick Scene Preview Pills */}
              <div className="flex flex-wrap gap-1.5">
                {OVERLAY_SOURCES.map((src) => {
                  const selected = src.key === previewKey;
                  const isLive = src.mode && overlay?.overlayMode === src.mode;
                  return (
                    <button
                      key={src.key}
                      type="button"
                      onClick={() => setPreviewKey(src.key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        selected
                          ? "bg-[#FACC15] text-[#09080D]"
                          : "bg-[#191624] text-zinc-300 border border-[#2A253D] hover:border-[#FACC15]/50"
                      }`}
                    >
                      {isLive && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            selected ? "bg-[#09080D]" : "bg-emerald-400"
                          }`}
                        />
                      )}
                      {src.label}
                    </button>
                  );
                })}
              </div>

              <OverlayPreviewFrame
                src={activePath}
                canvasPreset={overlay?.canvasPreset || "1080p"}
                badgeLabel={activeSource.label}
                refreshKey={previewNonce}
              />
            </section>

            {/* OBS Browser Source Directory */}
            <section className="rounded-2xl bg-[#12101A] border border-[#2A253D] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-[#FACC15]" />
                  <h2 className="text-sm font-black font-display uppercase tracking-wider">
                    OBS Studio Browser Source URLs
                  </h2>
                </div>
                <span className="text-[11px] text-zinc-400 font-mono">1920 × 1080</span>
              </div>

              {/* Master Source Highlight */}
              <div className="p-4 rounded-xl bg-[#1E192E] border border-[#FACC15]/45 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#FACC15] shrink-0" />
                    <span className="text-sm font-black font-display text-white">
                      {masterSource.label}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#FACC15] text-[#09080D]">
                      RECOMMENDED
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300 mt-1">{masterSource.desc}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => copySourceUrl(masterSource.key, masterSource.path(tournament.id))}
                    className="px-3.5 py-2 rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#09080D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === masterSource.key ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy Master URL
                      </>
                    )}
                  </button>
                  <a
                    href={masterSource.path(tournament.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 rounded-lg bg-[#12101A] hover:bg-white/10 border border-[#2A253D] text-zinc-200"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>

              {/* Dedicated Full-Screen Scenes */}
              <div className="space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                  Dedicated Full-Screen Scenes
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {sceneSources.map((src) => {
                    const url = src.path(tournament.id);
                    return (
                      <div
                        key={src.key}
                        className="p-3 rounded-xl bg-[#191624] border border-[#2A253D] hover:border-[#FACC15]/40 flex items-center justify-between gap-2 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">
                            {src.label}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">{src.desc}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => copySourceUrl(src.key, url)}
                            className="px-2.5 py-1 rounded-md bg-[#12101A] hover:bg-[#FACC15]/20 hover:text-[#FACC15] border border-[#2A253D] text-[11px] font-bold text-zinc-200 cursor-pointer"
                          >
                            {copiedKey === src.key ? "Copied!" : "Copy"}
                          </button>
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded-md bg-[#12101A] hover:bg-white/10 border border-[#2A253D] text-zinc-400 hover:text-white"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Modular Widgets */}
              <div className="space-y-2 pt-2 border-t border-[#2A253D]">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                  <Layers className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Modular Transparent Widgets</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {widgetSources.map((src) => {
                    const url = src.path(tournament.id);
                    return (
                      <div
                        key={src.key}
                        className="p-3 rounded-xl bg-[#191624] border border-[#2A253D] flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-extrabold text-white">{src.label}</div>
                          <div className="text-[10px] text-zinc-400 mt-0.5">{src.desc}</div>
                        </div>
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[10px] font-mono text-zinc-500">
                            {src.resolution}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => copySourceUrl(src.key, url)}
                              className="px-2 py-1 rounded bg-[#12101A] hover:bg-[#FACC15]/20 hover:text-[#FACC15] border border-[#2A253D] text-[10px] font-bold text-zinc-200 cursor-pointer"
                            >
                              {copiedKey === src.key ? "Copied!" : "Copy"}
                            </button>
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1 rounded bg-[#12101A] hover:bg-white/10 border border-[#2A253D] text-zinc-400 hover:text-white"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT: Essential Layout Settings Only */}
          <aside className="lg:col-span-5 rounded-2xl bg-[#12101A] border border-[#2A253D] p-5 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#2A253D]">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#FACC15]" />
                <h2 className="text-sm font-black font-display uppercase tracking-wider">
                  Layout & Display
                </h2>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void patchOverlay(
                    {
                      ...DEFAULT_OVERLAY_LAYOUT_RESET,
                      overlayThemePreset: "broadcast-dark",
                      overlayCustomTheme: null,
                    },
                    "Layout reset to Broadcast Dark default",
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-[#191624] hover:bg-white/10 border border-[#2A253D] text-[11px] font-bold text-zinc-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>

            {/* Canvas Resolution */}
            <div className="space-y-2">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                Canvas Resolution
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "1080p", label: "1080p", sub: "1920×1080" },
                    { id: "720p", label: "720p", sub: "1280×720" },
                    { id: "vertical", label: "Vertical", sub: "1080×1920" },
                  ] as const
                ).map((c) => {
                  const active = (overlay?.canvasPreset || "1080p") === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        void patchOverlay({ canvasPreset: c.id }, `Canvas: ${c.label}`)
                      }
                      className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                        active
                          ? "bg-[#1E192E] border-[#FACC15] text-[#FACC15]"
                          : "bg-[#191624] border-[#2A253D] text-zinc-300 hover:border-white/25"
                      }`}
                    >
                      <div className="text-xs font-black">{c.label}</div>
                      <div className="text-[10px] font-mono text-zinc-400">{c.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Roster Grouping Mode */}
            <div className="space-y-2">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                Roster Presentation Mode
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: "team" as const,
                      label: "Team / Trainer VS",
                      sub: "Slanted VS panels & grouped cards",
                      icon: Users,
                    },
                    {
                      id: "individual" as const,
                      label: "Individual Grid",
                      sub: "Flat grid per Uma runner",
                      icon: User,
                    },
                  ] as const
                ).map((m) => {
                  const active = (overlay?.participantDisplayMode || "team") === m.id;
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        void patchOverlay({ participantDisplayMode: m.id }, `Mode: ${m.label}`)
                      }
                      className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
                        active
                          ? "bg-[#1E192E] border-[#FACC15] text-white"
                          : "bg-[#191624] border-[#2A253D] text-zinc-300 hover:border-white/25"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-black">
                        <Icon className={`w-3.5 h-3.5 ${active ? "text-[#FACC15]" : "text-zinc-400"}`} />
                        <span>{m.label}</span>
                      </div>
                      <div className="text-[10px] text-zinc-400 mt-0.5">{m.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Overlay Roster Position */}
            <div className="space-y-2">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                Live Race Roster Position
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {ALIGN_OPTIONS.map((opt) => {
                  const active = (overlay?.overlayAlign || "bottom-left") === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        void patchOverlay({ overlayAlign: opt.value }, `Position: ${opt.label}`)
                      }
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? "bg-[#FACC15] text-[#09080D] border-[#FACC15]"
                          : "bg-[#191624] text-zinc-300 border-[#2A253D] hover:border-white/25"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact Sizing */}
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">
                  Density
                </label>
                <select
                  value={overlay?.layoutPreset || "balanced"}
                  onChange={(e) =>
                    void patchOverlay({ layoutPreset: e.target.value }, "Density updated")
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
                >
                  <option value="compact">Compact</option>
                  <option value="balanced">Balanced</option>
                  <option value="comfortable">Comfortable</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">
                  Portrait Size
                </label>
                <select
                  value={overlay?.portraitSize || "md"}
                  onChange={(e) =>
                    void patchOverlay({ portraitSize: e.target.value }, "Portrait size updated")
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
                >
                  <option value="sm">Small</option>
                  <option value="md">Medium</option>
                  <option value="lg">Large</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">
                  Text Size
                </label>
                <select
                  value={overlay?.textSize || "md"}
                  onChange={(e) =>
                    void patchOverlay({ textSize: e.target.value }, "Text size updated")
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
                >
                  <option value="sm">Small</option>
                  <option value="md">Medium</option>
                  <option value="lg">Large</option>
                </select>
              </div>
            </div>

            {/* Visibility Switches */}
            <div className="space-y-2 pt-2 border-t border-[#2A253D]">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                Element Visibility
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { key: "showTournamentHeader", label: "Event Header", value: overlay?.showTournamentHeader ?? true },
                    { key: "showTrackInfo", label: "Track & Weather", value: overlay?.showTrackInfo ?? true },
                    { key: "showRosterPanel", label: "Roster Panel", value: overlay?.showRosterPanel ?? true },
                    { key: "showPortrait", label: "Uma Portrait", value: overlay?.showPortrait ?? true },
                    { key: "showUmaName", label: "Uma Name", value: overlay?.showUmaName ?? true },
                    { key: "showRunningStyle", label: "Running Style", value: overlay?.showRunningStyle ?? true },
                    { key: "showGateNumbers", label: "Gate Numbers", value: overlay?.showGateNumbers ?? true },
                    { key: "animationsEnabled", label: "Transitions", value: overlay?.animationsEnabled ?? true },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#191624] border border-[#2A253D] cursor-pointer text-xs font-semibold text-zinc-200 hover:border-white/20"
                  >
                    <span className="truncate">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.value}
                      onChange={(e) =>
                        void patchOverlay({ [item.key]: e.target.checked })
                      }
                      className="w-4 h-4 rounded accent-[#FACC15]"
                    />
                  </label>
                ))}
              </div>

              <label className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#191624] border border-[#2A253D] cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-white">Opaque Canvas Background</div>
                  <div className="text-[10px] text-zinc-400">
                    Biarkan OFF untuk transparansi OBS saat Live Race.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={overlay?.opaqueBackground ?? false}
                  onChange={(e) =>
                    void patchOverlay({ opaqueBackground: e.target.checked })
                  }
                  className="w-4 h-4 rounded accent-[#FACC15]"
                />
              </label>
            </div>
          </aside>
        </div>
      </div>
    </AdminShell>
  );
}
