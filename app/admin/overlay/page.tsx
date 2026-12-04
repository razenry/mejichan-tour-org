"use client";

import { useState, useEffect } from "react";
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
  type SpacingToken,
} from "@/lib/overlayLayout";
import {
  DEFAULT_CUSTOM_COLORS,
  THEME_PRESET_LIST,
  type CustomThemeColors,
  type ThemePresetId,
} from "@/lib/themes";
import {
  ANIMATION_PRESETS,
  normalizePerOverlayAnimations,
  type AnimationIntensity,
  type AnimationPreset,
  type OverlayAnimationKey,
  type PerOverlayAnimationsMap,
  type TransitionStyle,
} from "@/lib/animations";
import {
  Radio,
  Copy,
  Check,
  ExternalLink,
  Eye,
  CheckCircle2,
  RefreshCw,
  Users,
  User,
  Sliders,
  Palette,
  Monitor,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Info,
  Swords,
} from "lucide-react";

interface OverlaySettingsDTO {
  overlayMode: "lobby" | "live" | "result" | "profile" | "spotlight";
  showRosterPanel: boolean;
  showEventHeader: boolean;
  showTournamentHeader: boolean;
  showTrackInfo: boolean;
  showGateNumbers: boolean;
  canvasPreset?: "1080p" | "720p" | "vertical";
  umaVisibility?: "portrait_only" | "name_only" | "portrait_name" | "portrait_name_outfit" | "full";
  umaImageStyle?: "portrait" | "square" | "circle" | "render";
  displayDensity?: "compact" | "balanced" | "spacious";
  showUmaName?: boolean;
  showOutfitName?: boolean;
  showPlayerName?: boolean;
  showTeamName?: boolean;
  participantDisplayMode?: ParticipantDisplayMode;
  enableIndividualMode?: boolean;
  enableTeamMode?: boolean;
  showRunningStyle?: boolean;
  showTeamLogo?: boolean;
  showTeamColor?: boolean;
  showPortrait?: boolean;
  layoutPreset?: LayoutPreset;
  autoFit?: boolean;
  gridColumns?: number | null;
  portraitSize?: SizeToken;
  cardSpacing?: SpacingToken;
  textSize?: SizeToken;
  overlayAlign?: OverlayAlignment;
  maxOverlayWidth?: number | null;
  maxOverlayHeight?: number | null;
  opaqueBackground?: boolean;
  overlayThemePreset?: ThemePresetId;
  overlayCustomTheme?: Partial<CustomThemeColors> | null;
  animationsEnabled?: boolean;
  idleAnimationsEnabled?: boolean;
  floatingAnimationsEnabled?: boolean;
  animationPreset?: AnimationPreset;
  transitionStyle?: TransitionStyle;
  transitionDurationMs?: number;
  animationIntensity?: AnimationIntensity;
  reducedMotion?: boolean;
  perOverlayAnimations?: PerOverlayAnimationsMap | null;
  currentMatchId: string | null;
  focusedCharacterId: string | null;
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

interface Tournament {
  id: string;
  name: string;
  day: string | null;
  stage: string | null;
  status: string;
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

export default function OverlayControlPage() {
  const {
    tournaments,
    loaded,
    error: loadError,
    refresh: fetchTournaments,
  } = useTournaments<Tournament>();
  const [selectedTournamentId, setSelectedTournamentId] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<string>("auto");
  const [updating, setUpdating] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [showAdvancedLayout, setShowAdvancedLayout] = useState(false);
  const [showCustomOverlayColors, setShowCustomOverlayColors] = useState(false);
  const [showSourcesPanel, setShowSourcesPanel] = useState(false);
  const [customOverlayDraft, setCustomOverlayDraft] =
    useState<CustomThemeColors>(DEFAULT_CUSTOM_COLORS);
  const [previewNonce, setPreviewNonce] = useState(0);

  const tournament =
    tournaments.find((t) => t.id === selectedTournamentId) ||
    tournaments.find((t) => t.status === "Live") ||
    tournaments[0];
  const overlay = tournament?.overlaySettings;
  const currentGroup = tournament?.groups[0];
  const currentMatch = overlay?.currentMatch;

  useEffect(() => {
    queueMicrotask(() => {
      setCustomOverlayDraft({
        ...DEFAULT_CUSTOM_COLORS,
        ...(overlay?.overlayCustomTheme || {}),
      });
    });
  }, [overlay?.overlayCustomTheme]);

  const patchOverlay = async (payload: Record<string, unknown>, message?: string) => {
    if (!tournament) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/overlay/${tournament.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) {
        alert(json.error || "Failed to update overlay settings.");
        return;
      }
      await fetchTournaments();
      setPreviewNonce((n) => n + 1);
      if (message) {
        setSaveToast(message);
        setTimeout(() => setSaveToast(null), 2200);
      }
    } catch (err) {
      console.error("Failed to update overlay settings:", err);
    } finally {
      setUpdating(false);
    }
  };

  const handleLayoutPreset = (preset: LayoutPreset) => {
    const presetConfig: Record<
      LayoutPreset,
      {
        layoutPreset: LayoutPreset;
        displayDensity: "compact" | "balanced" | "spacious";
        portraitSize: SizeToken;
        cardSpacing: SpacingToken;
        textSize: SizeToken;
      }
    > = {
      compact: {
        layoutPreset: "compact",
        displayDensity: "compact",
        portraitSize: "sm",
        cardSpacing: "tight",
        textSize: "sm",
      },
      balanced: {
        layoutPreset: "balanced",
        displayDensity: "balanced",
        portraitSize: "md",
        cardSpacing: "normal",
        textSize: "md",
      },
      comfortable: {
        layoutPreset: "comfortable",
        displayDensity: "spacious",
        portraitSize: "lg",
        cardSpacing: "relaxed",
        textSize: "lg",
      },
    };
    void patchOverlay(presetConfig[preset], `Applied ${preset} layout preset`);
  };

  const handleResetLayout = () => {
    if (
      !window.confirm(
        "Reset overlay layout settings (display mode, field toggles, spacing, alignment, and canvas) back to defaults?"
      )
    ) {
      return;
    }
    void patchOverlay(DEFAULT_OVERLAY_LAYOUT_RESET, "Overlay layout restored to defaults");
  };

  const getFullUrl = (path: string) => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}${path}`;
    }
    return `http://localhost:3000${path}`;
  };

  const copyToClipboard = (key: string, path: string) => {
    const url = getFullUrl(path);
    navigator.clipboard.writeText(url);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  const enableIndividual = overlay?.enableIndividualMode ?? true;
  const enableTeam = overlay?.enableTeamMode ?? true;
  const activeDisplayMode: ParticipantDisplayMode =
    !enableTeam && enableIndividual
      ? "individual"
      : !enableIndividual && enableTeam
      ? "team"
      : overlay?.participantDisplayMode || "team";

  const previewPath = tournament
    ? previewMode === "auto"
      ? `/overlay/${tournament.id}`
      : `/overlay/${tournament.id}/${previewMode}`
    : "";

  return (
    <AdminShell
      tournament={tournament}
      currentGroup={currentGroup}
      currentMatch={currentMatch}
      overlayMode={overlay?.overlayMode}
      loading={!loaded}
    >
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Top Title Bar */}
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl"
          style={{
            backgroundColor: "var(--theme-surface)",
            border: "1px solid var(--theme-border)",
          }}
        >
          <div>
            <h1 className="text-xl font-black font-display">OBS Overlay Settings &amp; Preview</h1>
            <p className="text-xs mt-0.5" style={{ color: "var(--theme-text-muted)" }}>
              Configure Individual or Team display modes, compact content-driven layout, OBS theme, and live browser sources.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {updating && (
              <span
                className="text-xs font-bold flex items-center gap-1.5 px-2.5 py-1 rounded-lg"
                style={{
                  backgroundColor: "var(--theme-secondary)",
                  color: "var(--theme-primary-deep)",
                }}
              >
                <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Syncing OBS...
              </span>
            )}
            {saveToast && !updating && (
              <span
                className="text-xs font-bold flex items-center gap-1.5 px-2.5 py-1 rounded-lg"
                style={{
                  backgroundColor: "var(--theme-secondary)",
                  color: "var(--theme-primary-deep)",
                  border: "1px solid var(--theme-primary)",
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> {saveToast}
              </span>
            )}

            {tournaments.length > 1 && (
              <select
                value={tournament?.id ?? ""}
                onChange={(e) => setSelectedTournamentId(e.target.value)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold focus:outline-none"
                style={{
                  backgroundColor: "var(--theme-surface-muted)",
                  border: "1px solid var(--theme-border)",
                  color: "var(--theme-text)",
                }}
              >
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {!loaded ? (
          <OverlaySettingsSkeleton />
        ) : loadError && !tournament ? (
          <ErrorState message={loadError} onRetry={() => void fetchTournaments()} />
        ) : !tournament ? (
          <div
            className="p-10 rounded-xl text-center space-y-3"
            style={{
              backgroundColor: "var(--theme-surface)",
              border: "1px dashed var(--theme-border)",
            }}
          >
            <p className="text-sm font-bold">
              Overlay belum siap. Lengkapi turnamen, lineup, dan pengaturan terlebih dahulu.
            </p>
            <Link
              href="/admin/tournaments"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold"
              style={{
                backgroundColor: "var(--theme-primary-deep)",
                color: "var(--theme-primary-fg)",
              }}
            >
              <span>Create Tournament</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN: Structured Sections A - E */}
            <div className="lg:col-span-7 space-y-5">
              {/* ======================================================= */}
              {/* SECTION A: DISPLAY MODE */}
              {/* ======================================================= */}
              <section
                className="p-5 rounded-xl space-y-4"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1px solid var(--theme-border)",
                }}
              >
                <div
                  className="flex items-center justify-between pb-3"
                  style={{ borderBottom: "1px solid var(--theme-border)" }}
                >
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                    <h2 className="text-xs font-black uppercase tracking-wider font-display">
                      A. Display Mode
                    </h2>
                  </div>
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: "var(--theme-secondary)",
                      color: "var(--theme-primary-deep)",
                    }}
                  >
                    Active: {activeDisplayMode === "individual" ? "Individual" : "Team"}
                  </span>
                </div>

                {/* Contextual Help */}
                <div
                  className="p-3 rounded-lg flex items-start gap-2 text-xs"
                  style={{
                    backgroundColor: "var(--theme-secondary)",
                    border: "1px solid var(--theme-border)",
                    color: "var(--theme-text-muted)",
                  }}
                >
                  <Info
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: "var(--theme-primary-deep)" }}
                  />
                  <span>
                    Choose whether participants are displayed individually or grouped by team.
                    Switching display mode is a presentation preference and never modifies participant database records.
                  </span>
                </div>

                {/* Independent Enable / Disable Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    className="flex items-start gap-3 p-3 rounded-xl cursor-pointer"
                    style={{
                      backgroundColor: enableIndividual
                        ? "var(--theme-secondary)"
                        : "var(--theme-surface-muted)",
                      border: enableIndividual
                        ? "1px solid var(--theme-primary)"
                        : "1px solid var(--theme-border)",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={enableIndividual}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const nextPayload: Record<string, unknown> = {
                          enableIndividualMode: checked,
                        };
                        if (!checked && enableTeam) {
                          nextPayload.participantDisplayMode = "team";
                        } else if (checked && !enableTeam) {
                          nextPayload.participantDisplayMode = "individual";
                        }
                        void patchOverlay(nextPayload, "Updated Individual Mode availability");
                      }}
                      className="mt-0.5 rounded accent-[#FACC15]"
                    />
                    <div>
                      <div className="text-xs font-extrabold font-display">Enable Individual Mode</div>
                      <div className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                        Display participants independently without team headers or containers.
                      </div>
                    </div>
                  </label>

                  <label
                    className="flex items-start gap-3 p-3 rounded-xl cursor-pointer"
                    style={{
                      backgroundColor: enableTeam
                        ? "var(--theme-secondary)"
                        : "var(--theme-surface-muted)",
                      border: enableTeam
                        ? "1px solid var(--theme-primary)"
                        : "1px solid var(--theme-border)",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={enableTeam}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const nextPayload: Record<string, unknown> = {
                          enableTeamMode: checked,
                        };
                        if (!checked && enableIndividual) {
                          nextPayload.participantDisplayMode = "individual";
                        } else if (checked && !enableIndividual) {
                          nextPayload.participantDisplayMode = "team";
                        }
                        void patchOverlay(nextPayload, "Updated Team Mode availability");
                      }}
                      className="mt-0.5 rounded accent-[#FACC15]"
                    />
                    <div>
                      <div className="text-xs font-extrabold font-display">Enable Team Mode</div>
                      <div className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                        Group participants inside compact, content-sized team containers.
                      </div>
                    </div>
                  </label>
                </div>

                {/* Active Presentation Selector */}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={!enableIndividual || updating}
                    onClick={() =>
                      patchOverlay(
                        { participantDisplayMode: "individual" },
                        "Switched to Individual Mode"
                      )
                    }
                    className="p-3.5 rounded-xl text-left transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-start gap-3"
                    style={{
                      backgroundColor:
                        activeDisplayMode === "individual"
                          ? "var(--theme-secondary)"
                          : "var(--theme-surface-muted)",
                      border:
                        activeDisplayMode === "individual"
                          ? "2px solid var(--theme-primary-deep)"
                          : "1px solid var(--theme-border)",
                    }}
                  >
                    <User
                      className="w-5 h-5 shrink-0 mt-0.5"
                      style={{ color: "var(--theme-primary-deep)" }}
                    />
                    <div>
                      <div className="text-xs font-black font-display">Individual Mode</div>
                      <p className="text-[11px] mt-0.5" style={{ color: "var(--theme-text-muted)" }}>
                        Flat compact cards sorted by gate/order. Zero team headers.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={!enableTeam || updating}
                    onClick={() =>
                      patchOverlay({ participantDisplayMode: "team" }, "Switched to Team Mode")
                    }
                    className="p-3.5 rounded-xl text-left transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-start gap-3"
                    style={{
                      backgroundColor:
                        activeDisplayMode === "team"
                          ? "var(--theme-secondary)"
                          : "var(--theme-surface-muted)",
                      border:
                        activeDisplayMode === "team"
                          ? "2px solid var(--theme-primary-deep)"
                          : "1px solid var(--theme-border)",
                    }}
                  >
                    <Users
                      className="w-5 h-5 shrink-0 mt-0.5"
                      style={{ color: "var(--theme-primary-deep)" }}
                    />
                    <div>
                      <div className="text-xs font-black font-display">Team Mode</div>
                      <p className="text-[11px] mt-0.5" style={{ color: "var(--theme-text-muted)" }}>
                        Compact team boxes side-by-side. Short teams stay small.
                      </p>
                    </div>
                  </button>
                </div>

                {/* Broadcast Scene Mode (Lobby / Live / Result / Profile) */}
                <div className="pt-3" style={{ borderTop: "1px solid var(--theme-border)" }}>
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider block mb-2"
                    style={{ color: "var(--theme-text-muted)" }}
                  >
                    Broadcast Scene (Auto-Switch Overlay)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {[
                      { id: "lobby", title: "Lobby", desc: "Pre-race lineup" },
                      { id: "spotlight", title: "Spotlight", desc: "Multi-Uma showcase" },
                      { id: "live", title: "Live Race", desc: "Transparent HUD" },
                      { id: "result", title: "Results", desc: "Rankings & points" },
                      { id: "profile", title: "Profile", desc: "Single bio card" },
                    ].map((m) => {
                      const isActive = overlay?.overlayMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          disabled={updating}
                          onClick={() =>
                            patchOverlay({ overlayMode: m.id }, `Switched scene to ${m.title}`)
                          }
                          className="p-2.5 rounded-lg text-left transition-all cursor-pointer"
                          style={{
                            backgroundColor: isActive
                              ? "var(--theme-primary-deep)"
                              : "var(--theme-surface-muted)",
                            color: isActive ? "var(--theme-primary-fg)" : "var(--theme-text)",
                            border: isActive
                              ? "1px solid var(--theme-primary-deep)"
                              : "1px solid var(--theme-border)",
                          }}
                        >
                          <div className="text-xs font-extrabold font-display">{m.title}</div>
                          <div
                            className="text-[10px]"
                            style={{
                              opacity: isActive ? 0.85 : 0.7,
                            }}
                          >
                            {m.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* ======================================================= */}
              {/* SECTION B: PARTICIPANT INFORMATION */}
              {/* ======================================================= */}
              <section
                className="p-5 rounded-xl space-y-4"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1px solid var(--theme-border)",
                }}
              >
                <div
                  className="flex items-center justify-between pb-3"
                  style={{ borderBottom: "1px solid var(--theme-border)" }}
                >
                  <div className="flex items-center gap-2">
                    <Radio className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                    <h2 className="text-xs font-black uppercase tracking-wider font-display">
                      B. Participant Information
                    </h2>
                  </div>
                  <span className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                    Toggle fields displayed on each card
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { key: "showGateNumbers", label: "Gate Number", value: overlay?.showGateNumbers ?? true },
                    { key: "showRunningStyle", label: "Running Style", value: overlay?.showRunningStyle ?? true },
                    { key: "showPlayerName", label: "Player Name", value: overlay?.showPlayerName ?? true },
                    { key: "showUmaName", label: "Character Name", value: overlay?.showUmaName ?? true },
                    { key: "showOutfitName", label: "Outfit Name", value: overlay?.showOutfitName ?? true },
                    { key: "showPortrait", label: "Uma Portrait", value: overlay?.showPortrait ?? true },
                    { key: "showTeamName", label: "Team Name", value: overlay?.showTeamName ?? true },
                    { key: "showTeamLogo", label: "Team Logo", value: overlay?.showTeamLogo ?? true },
                    { key: "showTeamColor", label: "Team Color Bar", value: overlay?.showTeamColor ?? true },
                    { key: "showTournamentHeader", label: "Tournament Header", value: overlay?.showTournamentHeader ?? true },
                    { key: "showTrackInfo", label: "Track Info", value: overlay?.showTrackInfo ?? true },
                    { key: "showRosterPanel", label: "Roster Panel", value: overlay?.showRosterPanel ?? true },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer text-xs font-semibold"
                      style={{
                        backgroundColor: item.value
                          ? "var(--theme-secondary)"
                          : "var(--theme-surface-muted)",
                        border: item.value
                          ? "1px solid var(--theme-primary)"
                          : "1px solid var(--theme-border)",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={item.value}
                        onChange={(e) => patchOverlay({ [item.key]: e.target.checked })}
                        className="rounded accent-[#FACC15]"
                      />
                      <span className="truncate">{item.label}</span>
                    </label>
                  ))}
                </div>
              </section>

              {/* ======================================================= */}
              {/* SECTION C: LAYOUT (PRESETS, AUTO FIT, COLLAPSIBLE ADVANCED) */}
              {/* ======================================================= */}
              <section
                className="p-5 rounded-xl space-y-4"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1px solid var(--theme-border)",
                }}
              >
                <div
                  className="flex items-center justify-between pb-3"
                  style={{ borderBottom: "1px solid var(--theme-border)" }}
                >
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                    <h2 className="text-xs font-black uppercase tracking-wider font-display">
                      C. Content-Driven Layout
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetLayout}
                    disabled={updating}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                      color: "var(--theme-text-muted)",
                    }}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Layout</span>
                  </button>
                </div>

                {/* Layout Presets */}
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: "compact",
                        title: "Compact",
                        desc: "Smaller portraits, tight spacing. Best for dense race HUDs.",
                      },
                      {
                        id: "balanced",
                        title: "Balanced",
                        desc: "Recommended default for 1–18 participants.",
                      },
                      {
                        id: "comfortable",
                        title: "Comfortable",
                        desc: "Larger portraits & roomier cards for smaller rosters.",
                      },
                    ] as const
                  ).map((p) => {
                    const isActive = (overlay?.layoutPreset || "balanced") === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={updating}
                        onClick={() => handleLayoutPreset(p.id)}
                        className="p-3 rounded-xl text-left transition-all cursor-pointer"
                        style={{
                          backgroundColor: isActive
                            ? "var(--theme-secondary)"
                            : "var(--theme-surface-muted)",
                          border: isActive
                            ? "2px solid var(--theme-primary-deep)"
                            : "1px solid var(--theme-border)",
                        }}
                      >
                        <div className="text-xs font-black font-display">{p.title}</div>
                        <p
                          className="text-[10px] mt-0.5 leading-snug"
                          style={{ color: "var(--theme-text-muted)" }}
                        >
                          {p.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Auto Fit Toggle */}
                <label
                  className="flex items-center justify-between gap-3 p-3 rounded-xl cursor-pointer"
                  style={{
                    backgroundColor: (overlay?.autoFit ?? true)
                      ? "var(--theme-secondary)"
                      : "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <div>
                    <div className="text-xs font-extrabold font-display">Auto Fit Layout</div>
                    <div className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                      Automatically sizes cards, columns, and spacing to actual participant count while keeping text readable.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={overlay?.autoFit ?? true}
                    onChange={(e) => patchOverlay({ autoFit: e.target.checked })}
                    className="w-4 h-4 rounded accent-[#FACC15]"
                  />
                </label>

                {/* Collapsible Advanced Layout Options (Collapsed by default) */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowAdvancedLayout((v) => !v)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <span>Advanced Layout Controls (Columns, Sizes, Alignment, Max Bounds)</span>
                    {showAdvancedLayout ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>

                  {showAdvancedLayout && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3">
                      <div>
                        <label
                          className="text-[10px] font-bold uppercase block mb-1"
                          style={{ color: "var(--theme-text-muted)" }}
                        >
                          Grid Columns
                        </label>
                        <select
                          value={overlay?.gridColumns ?? ""}
                          onChange={(e) =>
                            patchOverlay({
                              gridColumns: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs font-bold"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        >
                          <option value="">Auto (Content-driven)</option>
                          {[1, 2, 3, 4, 5, 6].map((c) => (
                            <option key={c} value={c}>
                              {c} {c === 1 ? "Column" : "Columns"}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          className="text-[10px] font-bold uppercase block mb-1"
                          style={{ color: "var(--theme-text-muted)" }}
                        >
                          Portrait Size
                        </label>
                        <select
                          value={overlay?.portraitSize || "md"}
                          onChange={(e) => patchOverlay({ portraitSize: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs font-bold"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        >
                          <option value="sm">Small (Compact)</option>
                          <option value="md">Medium (Default)</option>
                          <option value="lg">Large</option>
                        </select>
                      </div>

                      <div>
                        <label
                          className="text-[10px] font-bold uppercase block mb-1"
                          style={{ color: "var(--theme-text-muted)" }}
                        >
                          Portrait Shape
                        </label>
                        <select
                          value={overlay?.umaImageStyle || "portrait"}
                          onChange={(e) => patchOverlay({ umaImageStyle: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs font-bold"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        >
                          <option value="portrait">Rounded</option>
                          <option value="circle">Circle</option>
                          <option value="square">Square</option>
                          <option value="render">Contain / Full</option>
                        </select>
                      </div>

                      <div>
                        <label
                          className="text-[10px] font-bold uppercase block mb-1"
                          style={{ color: "var(--theme-text-muted)" }}
                        >
                          Card Spacing
                        </label>
                        <select
                          value={overlay?.cardSpacing || "normal"}
                          onChange={(e) => patchOverlay({ cardSpacing: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs font-bold"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        >
                          <option value="tight">Tight</option>
                          <option value="normal">Normal</option>
                          <option value="relaxed">Relaxed</option>
                        </select>
                      </div>

                      <div>
                        <label
                          className="text-[10px] font-bold uppercase block mb-1"
                          style={{ color: "var(--theme-text-muted)" }}
                        >
                          Text Size
                        </label>
                        <select
                          value={overlay?.textSize || "md"}
                          onChange={(e) => patchOverlay({ textSize: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs font-bold"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        >
                          <option value="sm">Small</option>
                          <option value="md">Medium</option>
                          <option value="lg">Large</option>
                        </select>
                      </div>

                      <div>
                        <label
                          className="text-[10px] font-bold uppercase block mb-1"
                          style={{ color: "var(--theme-text-muted)" }}
                        >
                          Overlay Alignment
                        </label>
                        <select
                          value={overlay?.overlayAlign || "bottom-left"}
                          onChange={(e) => patchOverlay({ overlayAlign: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs font-bold"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        >
                          <option value="top-left">Top Left</option>
                          <option value="top-center">Top Center</option>
                          <option value="top-right">Top Right</option>
                          <option value="center">Center</option>
                          <option value="bottom-left">Bottom Left</option>
                          <option value="bottom-center">Bottom Center</option>
                          <option value="bottom-right">Bottom Right</option>
                        </select>
                      </div>

                      <div>
                        <label
                          className="text-[10px] font-bold uppercase block mb-1"
                          style={{ color: "var(--theme-text-muted)" }}
                        >
                          Max Width (px)
                        </label>
                        <input
                          key={`maxw-${overlay?.maxOverlayWidth ?? "auto"}`}
                          type="number"
                          min={240}
                          max={1920}
                          step={20}
                          placeholder="Auto"
                          defaultValue={overlay?.maxOverlayWidth ?? ""}
                          onBlur={(e) => {
                            const raw = e.target.value.trim();
                            const num = raw ? Math.max(240, Math.min(1920, Number(raw))) : null;
                            if (num !== (overlay?.maxOverlayWidth ?? null)) {
                              void patchOverlay({ maxOverlayWidth: num });
                            }
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        />
                      </div>

                      <div>
                        <label
                          className="text-[10px] font-bold uppercase block mb-1"
                          style={{ color: "var(--theme-text-muted)" }}
                        >
                          Max Height (px)
                        </label>
                        <input
                          key={`maxh-${overlay?.maxOverlayHeight ?? "auto"}`}
                          type="number"
                          min={120}
                          max={1920}
                          step={20}
                          placeholder="Auto"
                          defaultValue={overlay?.maxOverlayHeight ?? ""}
                          onBlur={(e) => {
                            const raw = e.target.value.trim();
                            const num = raw ? Math.max(120, Math.min(1920, Number(raw))) : null;
                            if (num !== (overlay?.maxOverlayHeight ?? null)) {
                              void patchOverlay({ maxOverlayHeight: num });
                            }
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* ======================================================= */}
              {/* SECTION D: APPEARANCE (OBS OVERLAY THEME) */}
              {/* ======================================================= */}
              <section
                className="p-5 rounded-xl space-y-4"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1px solid var(--theme-border)",
                }}
              >
                <div
                  className="flex items-center justify-between pb-3"
                  style={{ borderBottom: "1px solid var(--theme-border)" }}
                >
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                    <h2 className="text-xs font-black uppercase tracking-wider font-display">
                      D. OBS Overlay Appearance
                    </h2>
                  </div>
                  <span className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                    Independent from Admin Dashboard Theme
                  </span>
                </div>

                {/* Overlay Theme Presets */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {THEME_PRESET_LIST.map((p) => {
                    const isActive = (overlay?.overlayThemePreset || "broadcast-dark") === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          patchOverlay({ overlayThemePreset: p.id }, `Overlay theme: ${p.label}`)
                        }
                        className="p-2.5 rounded-xl text-left flex items-center justify-between gap-2 cursor-pointer"
                        style={{
                          backgroundColor: p.surface,
                          color: p.text,
                          border: isActive
                            ? `2px solid ${p.primaryDeep}`
                            : `1px solid ${p.border}`,
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-4 h-4 rounded-full shrink-0 border border-black/10"
                            style={{ backgroundColor: p.primary }}
                          />
                          <span className="text-xs font-extrabold font-display truncate">
                            {p.label}
                          </span>
                        </div>
                        {isActive && (
                          <Check className="w-3.5 h-3.5 shrink-0" style={{ color: p.primaryDeep }} />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Transparent vs Opaque Background */}
                <label
                  className="flex items-center justify-between gap-3 p-3 rounded-xl cursor-pointer"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <div>
                    <div className="text-xs font-bold">Opaque Full-Canvas Background</div>
                    <div className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                      Leave OFF (recommended) to preserve OBS transparency outside actual overlay content.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={overlay?.opaqueBackground ?? false}
                    onChange={(e) => patchOverlay({ opaqueBackground: e.target.checked })}
                    className="w-4 h-4 rounded accent-[#FACC15]"
                  />
                </label>

                {/* Collapsible Custom Overlay Colors */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowCustomOverlayColors((v) => !v)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <span>Custom OBS Overlay Colors</span>
                    {showCustomOverlayColors ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>

                  {showCustomOverlayColors && (
                    <div className="pt-3 space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {(
                          [
                            ["primary", "Primary"],
                            ["secondary", "Secondary"],
                            ["accent", "Accent"],
                            ["background", "Backdrop"],
                            ["surface", "Card Surface"],
                            ["text", "Text"],
                            ["border", "Border"],
                          ] as const
                        ).map(([key, label]) => (
                          <label
                            key={key}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs"
                            style={{
                              backgroundColor: "var(--theme-surface-muted)",
                              border: "1px solid var(--theme-border)",
                            }}
                          >
                            <span className="font-semibold">{label}</span>
                            <input
                              type="color"
                              value={customOverlayDraft[key]}
                              onChange={(e) =>
                                setCustomOverlayDraft((prev) => ({
                                  ...prev,
                                  [key]: e.target.value,
                                }))
                              }
                              className="w-6 h-6 rounded border bg-transparent cursor-pointer"
                            />
                          </label>
                        ))}
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCustomOverlayDraft(DEFAULT_CUSTOM_COLORS);
                            void patchOverlay(
                              { overlayThemePreset: "broadcast-dark", overlayCustomTheme: null },
                              "Reset overlay theme to Broadcast Dark"
                            );
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        >
                          Reset Theme
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            patchOverlay(
                              {
                                overlayThemePreset: "custom",
                                overlayCustomTheme: customOverlayDraft,
                              },
                              "Saved custom OBS overlay theme"
                            )
                          }
                          className="px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
                          style={{
                            backgroundColor: "var(--theme-primary-deep)",
                            color: "var(--theme-primary-fg)",
                          }}
                        >
                          Apply Custom Overlay Theme
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* ======================================================= */}
              {/* SECTION E: CANVAS RESOLUTION */}
              {/* ======================================================= */}
              <section
                className="p-5 rounded-xl space-y-3"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1px solid var(--theme-border)",
                }}
              >
                <div
                  className="flex items-center justify-between pb-3"
                  style={{ borderBottom: "1px solid var(--theme-border)" }}
                >
                  <div className="flex items-center gap-2">
                    <Monitor className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                    <h2 className="text-xs font-black uppercase tracking-wider font-display">
                      E. OBS Canvas Dimensions
                    </h2>
                  </div>
                  <span className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                    Match your OBS Browser Source size
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: "1080p", label: "1920 × 1080", sub: "Full HD (Standard)" },
                      { id: "720p", label: "1280 × 720", sub: "HD Stream" },
                      { id: "vertical", label: "1080 × 1920", sub: "Vertical / Shorts" },
                    ] as const
                  ).map((c) => {
                    const isActive = (overlay?.canvasPreset || "1080p") === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          patchOverlay({ canvasPreset: c.id }, `Canvas set to ${c.label}`)
                        }
                        className="p-3 rounded-xl text-left cursor-pointer"
                        style={{
                          backgroundColor: isActive
                            ? "var(--theme-secondary)"
                            : "var(--theme-surface-muted)",
                          border: isActive
                            ? "2px solid var(--theme-primary-deep)"
                            : "1px solid var(--theme-border)",
                        }}
                      >
                        <div className="text-xs font-mono font-black">{c.label}</div>
                        <div className="text-[10px]" style={{ color: "var(--theme-text-muted)" }}>
                          {c.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* ======================================================= */}
              {/* SECTION E2: BROADCAST ANIMATIONS & TRANSITIONS */}
              {/* ======================================================= */}
              <section
                className="p-5 rounded-xl space-y-4"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1px solid var(--theme-border)",
                }}
              >
                <div
                  className="flex items-center justify-between pb-3"
                  style={{ borderBottom: "1px solid var(--theme-border)" }}
                >
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                    <h2 className="text-xs font-black uppercase tracking-wider font-display">
                      Broadcast Transitions &amp; Animations
                    </h2>
                  </div>
                  <span className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                    Race-start roster always stays stable
                  </span>
                </div>

                {/* A. Animation Presets (Minimal / Balanced / Dynamic) */}
                <div className="space-y-2">
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider block"
                    style={{ color: "var(--theme-text-muted)" }}
                  >
                    Animation Presets
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(["minimal", "balanced", "dynamic"] as const).map((presetKey) => {
                      const preset = ANIMATION_PRESETS[presetKey];
                      const active = (overlay?.animationPreset || "balanced") === presetKey;
                      return (
                        <button
                          key={presetKey}
                          type="button"
                          onClick={() =>
                            patchOverlay({
                              animationPreset: preset.id,
                              animationsEnabled: preset.animationsEnabled,
                              idleAnimationsEnabled: preset.idleAnimationsEnabled,
                              floatingAnimationsEnabled: preset.floatingAnimationsEnabled,
                              transitionStyle: preset.transitionStyle,
                              transitionDurationMs: preset.transitionDurationMs,
                              animationIntensity: preset.animationIntensity,
                              reducedMotion: preset.reducedMotion,
                            })
                          }
                          className="p-3 rounded-xl text-left transition-all cursor-pointer space-y-1"
                          style={{
                            backgroundColor: active
                              ? "var(--theme-secondary)"
                              : "var(--theme-surface-muted)",
                            border: active
                              ? "1.5px solid var(--theme-primary-deep)"
                              : "1px solid var(--theme-border)",
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black font-display">{preset.label}</span>
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                presetKey === "dynamic"
                                  ? "uma-idle-breathe"
                                  : presetKey === "balanced"
                                  ? "opacity-90"
                                  : "opacity-40"
                              }`}
                              style={{ backgroundColor: "var(--theme-primary-deep)" }}
                            />
                          </div>
                          <p className="text-[10px] leading-snug" style={{ color: "var(--theme-text-muted)" }}>
                            {preset.tagline}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* B. Global Animation Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <label
                    className="flex items-center justify-between gap-2 p-3 rounded-xl cursor-pointer text-xs font-bold"
                    style={{
                      backgroundColor: (overlay?.animationsEnabled ?? true)
                        ? "var(--theme-secondary)"
                        : "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <span>Scene Transitions</span>
                    <input
                      type="checkbox"
                      checked={overlay?.animationsEnabled ?? true}
                      onChange={(e) => patchOverlay({ animationsEnabled: e.target.checked })}
                      className="w-4 h-4 rounded accent-[#FACC15]"
                    />
                  </label>

                  <label
                    className="flex items-center justify-between gap-2 p-3 rounded-xl cursor-pointer text-xs font-bold"
                    style={{
                      backgroundColor: (overlay?.idleAnimationsEnabled ?? true)
                        ? "var(--theme-secondary)"
                        : "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <span>Idle Animations</span>
                    <input
                      type="checkbox"
                      checked={overlay?.idleAnimationsEnabled ?? true}
                      onChange={(e) => patchOverlay({ idleAnimationsEnabled: e.target.checked })}
                      className="w-4 h-4 rounded accent-[#FACC15]"
                    />
                  </label>

                  <label
                    className="flex items-center justify-between gap-2 p-3 rounded-xl cursor-pointer text-xs font-bold"
                    style={{
                      backgroundColor: (overlay?.floatingAnimationsEnabled ?? true)
                        ? "var(--theme-secondary)"
                        : "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <span>Floating Cards</span>
                    <input
                      type="checkbox"
                      checked={overlay?.floatingAnimationsEnabled ?? true}
                      onChange={(e) => patchOverlay({ floatingAnimationsEnabled: e.target.checked })}
                      className="w-4 h-4 rounded accent-[#FACC15]"
                    />
                  </label>

                  <label
                    className="flex items-center justify-between gap-2 p-3 rounded-xl cursor-pointer text-xs font-bold"
                    style={{
                      backgroundColor: (overlay?.reducedMotion ?? false)
                        ? "var(--theme-secondary)"
                        : "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <span>Reduced Motion</span>
                    <input
                      type="checkbox"
                      checked={overlay?.reducedMotion ?? false}
                      onChange={(e) => patchOverlay({ reducedMotion: e.target.checked })}
                      className="w-4 h-4 rounded accent-[#FACC15]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      className="text-[10px] font-bold uppercase block mb-1"
                      style={{ color: "var(--theme-text-muted)" }}
                    >
                      Transition Style
                    </label>
                    <select
                      value={overlay?.transitionStyle || "fade-slide"}
                      onChange={(e) => patchOverlay({ transitionStyle: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs font-bold"
                      style={{
                        backgroundColor: "var(--theme-surface-muted)",
                        border: "1px solid var(--theme-border)",
                      }}
                    >
                      <option value="fade-slide">Fade + Slide (Default)</option>
                      <option value="fade">Fade</option>
                      <option value="slide">Slide</option>
                      <option value="scale">Scale</option>
                      <option value="reveal">Reveal</option>
                      <option value="crossfade">Crossfade</option>
                    </select>
                  </div>

                  <div>
                    <label
                      className="text-[10px] font-bold uppercase block mb-1"
                      style={{ color: "var(--theme-text-muted)" }}
                    >
                      Intensity
                    </label>
                    <select
                      value={overlay?.animationIntensity || "normal"}
                      onChange={(e) => patchOverlay({ animationIntensity: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs font-bold"
                      style={{
                        backgroundColor: "var(--theme-surface-muted)",
                        border: "1px solid var(--theme-border)",
                      }}
                    >
                      <option value="subtle">Subtle</option>
                      <option value="normal">Normal</option>
                      <option value="expressive">Expressive</option>
                    </select>
                  </div>

                  <div>
                    <label
                      className="text-[10px] font-bold uppercase block mb-1"
                      style={{ color: "var(--theme-text-muted)" }}
                    >
                      Duration (ms)
                    </label>
                    <input
                      key={`dur-${overlay?.transitionDurationMs ?? 420}`}
                      type="number"
                      min={180}
                      max={1000}
                      step={40}
                      defaultValue={overlay?.transitionDurationMs ?? 420}
                      onBlur={(e) => {
                        const val = Math.max(180, Math.min(1000, Number(e.target.value) || 420));
                        void patchOverlay({ transitionDurationMs: val });
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold"
                      style={{
                        backgroundColor: "var(--theme-surface-muted)",
                        border: "1px solid var(--theme-border)",
                      }}
                    />
                  </div>
                </div>

                {/* C. Per-Overlay Animation Controls */}
                <div className="space-y-2 pt-2 border-t border-[var(--theme-border)]">
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider block"
                    style={{ color: "var(--theme-text-muted)" }}
                  >
                    Per-Overlay Controls
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(
                      [
                        { key: "lobby", label: "Lobby" },
                        { key: "team", label: "Team" },
                        { key: "individual", label: "Individual" },
                        { key: "spotlight", label: "Spotlight" },
                        { key: "live", label: "Live Race (Roster Static)" },
                        { key: "result", label: "Result" },
                        { key: "nextMatch", label: "Next Match" },
                      ] as Array<{ key: OverlayAnimationKey; label: string }>
                    ).map((item) => {
                      const map = normalizePerOverlayAnimations(overlay?.perOverlayAnimations);
                      const cur = map[item.key] || {};
                      const transOn = cur.transitions ?? true;
                      const idleOn = item.key === "live" ? false : (cur.idle ?? true);
                      return (
                        <div
                          key={item.key}
                          className="px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-xs"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        >
                          <span className="font-bold truncate">{item.label}</span>
                          <div className="flex items-center gap-2.5 shrink-0 text-[11px]">
                            <label className="inline-flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={transOn}
                                onChange={(e) => {
                                  const next = {
                                    ...map,
                                    [item.key]: { ...cur, transitions: e.target.checked },
                                  };
                                  void patchOverlay({ perOverlayAnimations: next });
                                }}
                                className="w-3.5 h-3.5 accent-[#FACC15]"
                              />
                              <span>Trans</span>
                            </label>
                            <label
                              className={`inline-flex items-center gap-1 ${
                                item.key === "live" ? "opacity-45 cursor-not-allowed" : "cursor-pointer"
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={item.key === "live"}
                                checked={idleOn}
                                onChange={(e) => {
                                  const next = {
                                    ...map,
                                    [item.key]: { ...cur, idle: e.target.checked },
                                  };
                                  void patchOverlay({ perOverlayAnimations: next });
                                }}
                                className="w-3.5 h-3.5 accent-[#FACC15]"
                              />
                              <span>Idle</span>
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN: SECTION F — LIVE PREVIEW & PUBLISHING */}
            <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
              <section
                className="p-5 rounded-xl space-y-4"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1px solid var(--theme-border)",
                }}
              >
                <div
                  className="flex items-center justify-between pb-3"
                  style={{ borderBottom: "1px solid var(--theme-border)" }}
                >
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                    <h2 className="text-xs font-black uppercase tracking-wider font-display">
                      F. Live Preview &amp; Publishing
                    </h2>
                  </div>

                  <a
                    href={previewPath}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-bold flex items-center gap-1"
                    style={{ color: "var(--theme-primary-deep)" }}
                  >
                    <span>Open Full</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                {/* Preview Scene Tabs */}
                <div className="flex items-center gap-1 flex-wrap">
                  {["auto", "lobby", "spotlight", "live", "result", "profile", "roster"].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPreviewMode(m)}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase cursor-pointer transition-colors"
                      style={
                        previewMode === m
                          ? {
                              backgroundColor: "var(--theme-primary-deep)",
                              color: "var(--theme-primary-fg)",
                            }
                          : {
                              backgroundColor: "var(--theme-surface-muted)",
                              color: "var(--theme-text-muted)",
                              border: "1px solid var(--theme-border)",
                            }
                      }
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <OverlayPreviewFrame
                  src={previewPath}
                  canvasPreset={overlay?.canvasPreset || "1080p"}
                  badgeLabel={
                    previewMode === "auto" ? overlay?.overlayMode || "lobby" : previewMode
                  }
                  matchId={currentMatch?.id}
                  refreshKey={previewNonce}
                  title="OBS Live Preview"
                />

                <p className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                  Checkerboard areas are 100% transparent in OBS Studio. Preview renders your actual saved match data in real time.
                </p>

                {/* Primary OBS URL Copy + Match Control shortcut */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => copyToClipboard("primary-auto", `/overlay/${tournament.id}`)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-primary-deep)",
                      color: "var(--theme-primary-fg)",
                    }}
                  >
                    {copiedKey === "primary-auto" ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>OBS URL Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Main OBS URL</span>
                      </>
                    )}
                  </button>

                  <Link
                    href="/admin/matches"
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                      color: "var(--theme-text)",
                    }}
                  >
                    <Swords className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
                    <span>Match Control</span>
                  </Link>
                </div>

                {/* Collapsible Full Directory of 8 OBS Browser Source URLs */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowSourcesPanel((v) => !v)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <span>All 8 OBS Browser Source URLs (Modular &amp; Full-Screen)</span>
                    {showSourcesPanel ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>

                  {showSourcesPanel && (
                    <div className="pt-2.5 space-y-2">
                      {[
                        { key: "auto", title: "Auto-Switch Dynamic", path: `/overlay/${tournament.id}` },
                        { key: "spotlight", title: "Scene: Uma Spotlight", path: `/overlay/${tournament.id}/spotlight` },
                        { key: "roster", title: "Modular: Compact Roster", path: `/overlay/${tournament.id}/roster` },
                        { key: "header", title: "Modular: Header Banner", path: `/overlay/${tournament.id}/header` },
                        { key: "track", title: "Modular: Track Details", path: `/overlay/${tournament.id}/track` },
                        { key: "lobby", title: "Scene: Lobby", path: `/overlay/${tournament.id}/lobby` },
                        { key: "live", title: "Scene: Live Race", path: `/overlay/${tournament.id}/live` },
                        { key: "result", title: "Scene: Results", path: `/overlay/${tournament.id}/result` },
                        { key: "profile", title: "Scene: Uma Spotlight", path: `/overlay/${tournament.id}/profile` },
                      ].map((item) => {
                        const isCopied = copiedKey === item.key;
                        return (
                          <div
                            key={item.key}
                            className="px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-xs"
                            style={{
                              backgroundColor: "var(--theme-surface-muted)",
                              border: "1px solid var(--theme-border)",
                            }}
                          >
                            <span className="font-bold truncate">{item.title}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => copyToClipboard(item.key, item.path)}
                                className="px-2 py-1 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                style={{
                                  backgroundColor: "var(--theme-surface)",
                                  border: "1px solid var(--theme-border)",
                                  color: isCopied
                                    ? "var(--theme-primary-deep)"
                                    : "var(--theme-text)",
                                }}
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                              <a
                                href={item.path}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1 rounded"
                                style={{
                                  backgroundColor: "var(--theme-surface)",
                                  border: "1px solid var(--theme-border)",
                                  color: "var(--theme-text-muted)",
                                }}
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
