"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { SetupChecklist } from "@/components/admin/SetupChecklist";
import { OverlayPreviewFrame } from "@/components/admin/OverlayPreviewFrame";
import {
  Swords,
  Radio,
  ExternalLink,
  Flame,
  CheckCircle2,
  Eye,
  RefreshCw,
  Sun,
  Cloud,
  CloudRain,
  Snowflake,
  ChevronRight,
  Copy,
  Check,
  Plus,
  Users,
  User,
} from "lucide-react";

interface Match {
  id: string;
  matchNumber: number;
  title: string | null;
  status: string;
  raceType: string;
  trackName: string;
  distance: number;
  surface: string;
  weather: string;
  trackCondition: string;
  participants?: Array<{ id: string; playerId: string }>;
  memberUmas?: Array<{ id: string; playerId: string }>;
}

interface TournamentSummary {
  id: string;
  name: string;
  day: string | null;
  stage: string | null;
  status: string;
  groups: Array<{
    id: string;
    name: string;
    matches: Match[];
  }>;
  teams: Array<{
    id: string;
    name: string;
    color: string;
    members?: Array<{ id: string; player?: { id: string } }>;
  }>;
  overlaySettings: {
    overlayMode: "lobby" | "live" | "result" | "profile";
    participantDisplayMode?: "individual" | "team";
    canvasPreset?: "1080p" | "720p" | "vertical";
    showRosterPanel: boolean;
    showEventHeader: boolean;
    showTournamentHeader: boolean;
    showTrackInfo: boolean;
    showGateNumbers: boolean;
    currentMatchId: string | null;
    focusedCharacterId: string | null;
    currentMatch: Match | null;
  } | null;
}

export default function DashboardPage() {
  const [tournaments, setTournaments] = useState<TournamentSummary[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");
  const [updatingMode, setUpdatingMode] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const selectedTournamentIdRef = useRef(selectedTournamentId);

  useEffect(() => {
    selectedTournamentIdRef.current = selectedTournamentId;
  }, [selectedTournamentId]);

  const fetchTournaments = useCallback(async () => {
    try {
      const res = await fetch("/api/tournaments", { cache: "no-store" });
      const json = await res.json();
      if (json.success && json.data.length > 0) {
        setTournaments(json.data);
        if (!selectedTournamentIdRef.current) {
          const active =
            json.data.find((t: TournamentSummary) => t.status === "Live") ||
            json.data[0];
          setSelectedTournamentId(active.id);
        }
      }
    } catch (err) {
      console.error("Error fetching tournaments:", err);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchTournaments();
    });
    const interval = setInterval(() => {
      void fetchTournaments();
    }, 5000);
    return () => clearInterval(interval);
  }, [fetchTournaments]);

  const tournament =
    tournaments.find((t) => t.id === selectedTournamentId) || tournaments[0];
  const overlay = tournament?.overlaySettings;
  const currentMatch = overlay?.currentMatch;

  const patchOverlay = async (payload: Record<string, unknown>) => {
    if (!tournament) return;
    setUpdatingMode(true);
    try {
      await fetch(`/api/overlay/${tournament.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await fetchTournaments();
    } catch (err) {
      console.error("Failed to update overlay:", err);
    } finally {
      setUpdatingMode(false);
    }
  };

  const copyUrl = (key: string, path: string) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    navigator.clipboard.writeText(`${origin}${path}`);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const getWeatherIcon = (w?: string) => {
    switch (w?.toLowerCase()) {
      case "rainy":
        return <CloudRain className="w-4 h-4" style={{ color: "var(--theme-blue)" }} />;
      case "cloudy":
        return <Cloud className="w-4 h-4" style={{ color: "var(--theme-text-muted)" }} />;
      case "snowy":
        return <Snowflake className="w-4 h-4" style={{ color: "var(--theme-blue)" }} />;
      default:
        return <Sun className="w-4 h-4" style={{ color: "var(--theme-yellow)" }} />;
    }
  };

  return (
    <AdminShell
      tournament={tournament}
      currentMatch={currentMatch}
      overlayMode={overlay?.overlayMode}
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Empty State: No Tournament */}
        {!tournament ? (
          <div
            className="rounded-2xl p-10 text-center space-y-3"
            style={{
              backgroundColor: "var(--theme-surface)",
              border: "1.5px dashed var(--theme-border)",
            }}
          >
            <h1 className="text-xl font-black font-display">
              Belum ada turnamen. Buat turnamen pertama untuk mulai mengatur pertandingan.
            </h1>
            <p className="text-xs max-w-md mx-auto" style={{ color: "var(--theme-text-muted)" }}>
              Create your first tournament to set up groups, matches, participants, and live OBS overlays.
            </p>
            <Link
              href="/admin/tournaments"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold"
              style={{
                backgroundColor: "var(--theme-primary-deep)",
                color: "var(--theme-primary-fg)",
              }}
            >
              <Plus className="w-4 h-4" />
              <span>Create First Tournament</span>
            </Link>
          </div>
        ) : (
          <>
            {/* Tournament Operations Header Banner */}
            <div
              className="rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1px solid var(--theme-border)",
              }}
            >
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider"
                    style={{
                      backgroundColor: "var(--theme-secondary)",
                      color: "var(--theme-primary-deep)",
                      border: "1px solid var(--theme-primary)",
                    }}
                  >
                    Tournament Operations
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                    style={
                      tournament.status === "Live"
                        ? {
                            backgroundColor: "var(--theme-coral)",
                            color: "#FFFFFF",
                          }
                        : {
                            backgroundColor: "var(--theme-surface-muted)",
                            color: "var(--theme-text-muted)",
                            border: "1px solid var(--theme-border)",
                          }
                    }
                  >
                    ● {tournament.status}
                  </span>
                </div>
                <h1 className="text-2xl font-black font-display">{tournament.name}</h1>
                <p className="text-xs mt-0.5" style={{ color: "var(--theme-text-muted)" }}>
                  {tournament.stage || "Championship"} • {tournament.day || "Day 1"} •{" "}
                  {tournament.groups.length} Groups • {tournament.teams.length} Teams
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {tournaments.length > 1 && (
                  <select
                    value={selectedTournamentId}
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
                        {t.name} ({t.status})
                      </option>
                    ))}
                  </select>
                )}

                <Link
                  href="/admin/matches"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold transition-all"
                  style={{
                    backgroundColor: "var(--theme-primary-deep)",
                    color: "var(--theme-primary-fg)",
                  }}
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>Match Control</span>
                </Link>

                <Link
                  href="/admin/overlay"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                    color: "var(--theme-text)",
                  }}
                >
                  <Radio className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
                  <span>Overlay Settings</span>
                </Link>
              </div>
            </div>

            {/* Real DB-Driven Setup Checklist */}
            <SetupChecklist tournament={tournament} matchId={currentMatch?.id} />

            {/* Operational Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column */}
              <div className="lg:col-span-7 space-y-6">
                {/* Currently Published Match */}
                <div
                  className="rounded-xl p-5"
                  style={{
                    backgroundColor: "var(--theme-surface)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <div
                    className="flex items-center justify-between pb-3 mb-4"
                    style={{ borderBottom: "1px solid var(--theme-border)" }}
                  >
                    <div className="flex items-center gap-2">
                      <Flame className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                      <h2 className="text-xs font-black uppercase tracking-wider font-display">
                        Currently Published Match
                      </h2>
                    </div>
                    <span className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                      Displayed on OBS Browser Sources
                    </span>
                  </div>

                  {currentMatch ? (
                    <div className="space-y-4">
                      <div
                        className="p-4 rounded-xl flex items-start justify-between gap-4"
                        style={{
                          backgroundColor: "var(--theme-surface-muted)",
                          border: "1px solid var(--theme-border)",
                        }}
                      >
                        <div>
                          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            <span
                              className="px-2 py-0.5 rounded font-extrabold text-xs font-display"
                              style={{
                                backgroundColor: "var(--theme-primary-deep)",
                                color: "var(--theme-primary-fg)",
                              }}
                            >
                              MATCH {currentMatch.matchNumber}
                            </span>
                            <span
                              className="text-xs font-bold uppercase tracking-wider"
                              style={{ color: "var(--theme-primary-deep)" }}
                            >
                              {currentMatch.raceType} RACE
                            </span>
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                              style={{
                                backgroundColor: "var(--theme-surface)",
                                border: "1px solid var(--theme-border)",
                                color: "var(--theme-text-muted)",
                              }}
                            >
                              {currentMatch.status}
                            </span>
                          </div>
                          <h3 className="text-base font-black font-display">
                            {currentMatch.title || `Match ${currentMatch.matchNumber}`}
                          </h3>
                          <p className="text-xs mt-1" style={{ color: "var(--theme-text-muted)" }}>
                            Course:{" "}
                            <strong style={{ color: "var(--theme-text)" }}>
                              {currentMatch.trackName} {currentMatch.distance}m
                            </strong>{" "}
                            • Track:{" "}
                            <strong style={{ color: "var(--theme-primary-deep)" }}>
                              {currentMatch.trackCondition}
                            </strong>
                          </p>
                        </div>

                        <div
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg shrink-0"
                          style={{
                            backgroundColor: "var(--theme-surface)",
                            border: "1px solid var(--theme-border)",
                          }}
                        >
                          {getWeatherIcon(currentMatch.weather)}
                          <span className="text-xs font-bold">{currentMatch.weather}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs" style={{ color: "var(--theme-text-muted)" }}>
                          Edit roster, gates, running styles, and conditions:
                        </span>
                        <Link
                          href="/admin/matches"
                          className="text-xs font-bold flex items-center gap-1"
                          style={{ color: "var(--theme-primary-deep)" }}
                        >
                          <span>Open in Match Control</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="p-6 text-center rounded-xl space-y-2"
                      style={{
                        backgroundColor: "var(--theme-surface-muted)",
                        border: "1px dashed var(--theme-border)",
                      }}
                    >
                      <p className="text-xs font-bold">
                        Overlay belum siap. Pilih dan publish match terlebih dahulu.
                      </p>
                      <Link
                        href="/admin/matches"
                        className="inline-flex items-center gap-1.5 mt-2 px-3.5 py-2 rounded-lg text-xs font-extrabold"
                        style={{
                          backgroundColor: "var(--theme-primary-deep)",
                          color: "var(--theme-primary-fg)",
                        }}
                      >
                        <Swords className="w-3.5 h-3.5" />
                        <span>Go to Match Control</span>
                      </Link>
                    </div>
                  )}
                </div>

                {/* Broadcast Scene & Display Mode Quick Control */}
                <div
                  className="rounded-xl p-5 space-y-4"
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
                        Quick Broadcast Switcher
                      </h2>
                    </div>
                    {updatingMode && (
                      <span
                        className="text-xs font-bold flex items-center gap-1"
                        style={{ color: "var(--theme-primary-deep)" }}
                      >
                        <RefreshCw className="w-3 h-3 animate-spin" /> Syncing...
                      </span>
                    )}
                  </div>

                  {/* Individual vs Team Quick Toggle */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={updatingMode}
                      onClick={() => patchOverlay({ participantDisplayMode: "individual" })}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left cursor-pointer"
                      style={{
                        backgroundColor:
                          overlay?.participantDisplayMode === "individual"
                            ? "var(--theme-secondary)"
                            : "var(--theme-surface-muted)",
                        border:
                          overlay?.participantDisplayMode === "individual"
                            ? "2px solid var(--theme-primary-deep)"
                            : "1px solid var(--theme-border)",
                      }}
                    >
                      <User className="w-4 h-4 shrink-0" style={{ color: "var(--theme-primary-deep)" }} />
                      <div>
                        <div className="text-xs font-extrabold font-display">Individual Display</div>
                        <div className="text-[10px]" style={{ color: "var(--theme-text-muted)" }}>
                          Flat compact cards
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={updatingMode}
                      onClick={() => patchOverlay({ participantDisplayMode: "team" })}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left cursor-pointer"
                      style={{
                        backgroundColor:
                          (overlay?.participantDisplayMode || "team") === "team"
                            ? "var(--theme-secondary)"
                            : "var(--theme-surface-muted)",
                        border:
                          (overlay?.participantDisplayMode || "team") === "team"
                            ? "2px solid var(--theme-primary-deep)"
                            : "1px solid var(--theme-border)",
                      }}
                    >
                      <Users className="w-4 h-4 shrink-0" style={{ color: "var(--theme-primary-deep)" }} />
                      <div>
                        <div className="text-xs font-extrabold font-display">Team Display</div>
                        <div className="text-[10px]" style={{ color: "var(--theme-text-muted)" }}>
                          Grouped compact containers
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Scene Buttons */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      { id: "lobby", title: "Lobby", desc: "Pre-race lineup" },
                      { id: "live", title: "Live Race", desc: "Transparent HUD" },
                      { id: "result", title: "Results", desc: "Rankings & scores" },
                      { id: "profile", title: "Spotlight", desc: "Character profile" },
                    ].map((mode) => {
                      const isActive = overlay?.overlayMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => patchOverlay({ overlayMode: mode.id })}
                          disabled={updatingMode}
                          className="p-3 rounded-xl text-left transition-all cursor-pointer relative"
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
                          {isActive && (
                            <CheckCircle2 className="w-3.5 h-3.5 absolute top-2 right-2" />
                          )}
                          <h4 className="font-black text-xs font-display mb-0.5">{mode.title}</h4>
                          <p className="text-[10px] opacity-75 leading-tight">{mode.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Live Preview & Modular Sources */}
              <div className="lg:col-span-5 space-y-6">
                <div
                  className="rounded-xl p-5 space-y-4"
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
                      <h3 className="text-xs font-black uppercase tracking-wider font-display">
                        OBS Overlay Live Preview
                      </h3>
                    </div>
                    <a
                      href={`/overlay/${tournament.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-bold flex items-center gap-1"
                      style={{ color: "var(--theme-primary-deep)" }}
                    >
                      <span>Popout</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <OverlayPreviewFrame
                    src={`/overlay/${tournament.id}`}
                    canvasPreset={overlay?.canvasPreset || "1080p"}
                    badgeLabel={overlay?.overlayMode || "lobby"}
                    matchId={currentMatch?.id}
                    title="OBS Live Stream Preview"
                  />

                  <div
                    className="space-y-2 pt-3"
                    style={{ borderTop: "1px solid var(--theme-border)" }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider"
                        style={{ color: "var(--theme-text-muted)" }}
                      >
                        Quick OBS Browser Sources
                      </span>
                      <Link
                        href="/admin/overlay"
                        className="text-[11px] font-bold"
                        style={{ color: "var(--theme-primary-deep)" }}
                      >
                        All Settings &amp; Sources →
                      </Link>
                    </div>

                    {[
                      { key: "auto", name: "Auto-Switch Main Overlay", path: `/overlay/${tournament.id}` },
                      { key: "roster", name: "Compact Roster Only", path: `/overlay/${tournament.id}/roster` },
                      { key: "header", name: "Tournament Header", path: `/overlay/${tournament.id}/header` },
                    ].map((item) => {
                      const isCopied = copiedKey === item.key;
                      return (
                        <div
                          key={item.key}
                          className="p-2.5 rounded-lg flex items-center justify-between text-xs"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        >
                          <span className="font-semibold">{item.name}</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => copyUrl(item.key, item.path)}
                              className="px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer"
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
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
