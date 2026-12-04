"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { AdminShell } from "@/components/admin/AdminShell";
import { OverlayPreviewFrame } from "@/components/admin/OverlayPreviewFrame";
import {
  SpotlightUmaPickerModal,
  type SelectedSpotlightPick,
} from "@/components/admin/SpotlightUmaPickerModal";
import {
  SkillManagerModal,
  getProvenanceBadge,
} from "@/components/admin/SkillManagerModal";
import { UmaProfileEditorPanel } from "@/components/admin/UmaProfileEditorPanel";
import { UmaStatsAptitudeEditor } from "@/components/admin/UmaStatsAptitudeEditor";
import { useTournaments } from "@/lib/useTournaments";
import { ErrorState, OverlaySettingsSkeleton } from "@/components/ui/Skeleton";
import { RUNNING_STYLE_OPTIONS, normalizeRunningStyle } from "@/lib/overlayLayout";
import type {
  SpotlightConfigDTO,
  SpotlightEntryDTO,
  SpotlightSkillDTO,
  UmaAptitudesDTO,
  UmaStatsDTO,
} from "@/lib/useOverlayRealtime";
import {
  Sparkles,
  Plus,
  BookOpen,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Radio,
  Eye,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Star,
  User,
  CheckCircle2,
  Loader2,
  Search,
  ExternalLink,
} from "lucide-react";

interface TournamentDTO {
  id: string;
  name: string;
  day: string | null;
  stage: string | null;
  status: string;
  teams: Array<{
    id: string;
    name: string;
    color: string;
    members: Array<{
      id: string;
      player: { id: string; name: string; playerKey?: string | null };
    }>;
  }>;
  overlaySettings: {
    overlayMode: string;
    canvasPreset?: "1080p" | "720p" | "vertical";
    activeSpotlightConfigId?: string | null;
  } | null;
}

type EditorTab = "uma" | "trainer" | "running" | "skills" | "presentation";

export default function SpotlightAdminPage() {
  const {
    tournaments,
    loaded,
    error: loadError,
    refresh: refreshTournaments,
  } = useTournaments<TournamentDTO>();
  const [selectedTournamentId, setSelectedTournamentId] = useState("");

  const tournament =
    tournaments.find((t) => t.id === selectedTournamentId) ||
    tournaments.find((t) => t.status === "Live") ||
    tournaments[0];

  const [configs, setConfigs] = useState<SpotlightConfigDTO[]>([]);
  const [loadingConfigs, setLoadingConfigs] = useState(false);
  const [selectedConfigId, setSelectedConfigId] = useState("");
  const [selectedEntryId, setSelectedEntryId] = useState("");
  const [editorTab, setEditorTab] = useState<EditorTab>("trainer");
  const [workspaceMode, setWorkspaceMode] = useState<"spotlight" | "profiles">("spotlight");

  // Modals
  const [pickerOpen, setPickerOpen] = useState(false);
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [creatingConfig, setCreatingConfig] = useState(false);
  const [newConfigName, setNewConfigName] = useState("");

  // Skill library for quick assign
  const [skillLibrary, setSkillLibrary] = useState<SpotlightSkillDTO[]>([]);
  const [skillSearch, setSkillSearch] = useState("");
  const [quickSkillName, setQuickSkillName] = useState("");
  const [quickSkillDesc, setQuickSkillDesc] = useState("");

  // Entry editor draft state
  const [entryDraft, setEntryDraft] = useState<{
    playerId: string;
    customTrainerName: string;
    customTrainerSubtitle: string;
    customDescription: string;
    runningStyle: string;
    umaAptitudes: UmaAptitudesDTO;
    umaStats: UmaStatsDTO;
    status: "draft" | "published";
    skills: Array<{
      skillId: string;
      skill: SpotlightSkillDTO;
      customDescription: string;
      isHighlighted: boolean;
    }>;
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [previewNonce, setPreviewNonce] = useState(0);

  const flash = (msg: string) => {
    setActionError(null);
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const activeTournamentId = tournament?.id ?? "";

  const loadConfigs = useCallback(async () => {
    if (!activeTournamentId) return;
    setLoadingConfigs(true);
    try {
      const res = await fetch(`/api/spotlight?tournamentId=${activeTournamentId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success) {
        const list: SpotlightConfigDTO[] = json.data || [];
        setConfigs(list);
        setSelectedConfigId((prev) => {
          if (prev && list.some((c) => c.id === prev)) return prev;
          return list.find((c) => c.isActive)?.id || list[0]?.id || "";
        });
      }
    } catch (err) {
      console.error("Failed to load spotlight configs:", err);
    } finally {
      setLoadingConfigs(false);
    }
  }, [activeTournamentId]);

  const loadSkillLibrary = useCallback(async () => {
    try {
      const res = await fetch("/api/skills", { cache: "no-store" });
      const json = await res.json();
      if (json.success) setSkillLibrary(json.data || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadConfigs();
      void loadSkillLibrary();
    });
  }, [loadConfigs, loadSkillLibrary]);

  const activeConfig =
    configs.find((c) => c.id === selectedConfigId) || configs[0] || null;
  const entries = useMemo(() => activeConfig?.entries ?? [], [activeConfig]);
  const selectedEntry: SpotlightEntryDTO | null =
    entries.find((e) => e.id === selectedEntryId) || entries[0] || null;

  // Sync draft when selected entry changes
  useEffect(() => {
    if (!selectedEntry) {
      queueMicrotask(() => setEntryDraft(null));
      return;
    }
    queueMicrotask(() => {
      const canonicalSkills =
        selectedEntry.outfit?.outfitSkills && selectedEntry.outfit.outfitSkills.length > 0
          ? selectedEntry.outfit.outfitSkills
          : selectedEntry.skills || [];
      setEntryDraft({
        playerId: selectedEntry.playerId || selectedEntry.outfit?.trainerPlayerId || "",
        customTrainerName: selectedEntry.customTrainerName || "",
        customTrainerSubtitle:
          selectedEntry.customTrainerSubtitle || selectedEntry.outfit?.trainerSubtitle || "",
        customDescription:
          selectedEntry.customDescription || selectedEntry.outfit?.description || "",
        runningStyle: selectedEntry.runningStyle || selectedEntry.outfit?.runningStyle || "",
        umaAptitudes:
          selectedEntry.umaAptitudes || selectedEntry.outfit?.umaAptitudes || {},
        umaStats:
          selectedEntry.umaStats || selectedEntry.outfit?.umaStats || {},
        status: selectedEntry.status === "published" ? "published" : "draft",
        skills: canonicalSkills.map((s) => ({
          skillId: s.skillId,
          skill: s.skill,
          customDescription: s.customDescription || "",
          isHighlighted: s.isHighlighted,
        })),
      });
    });
  }, [selectedEntry]);

  // Flatten tournament players for trainer linking
  const tournamentPlayers = useMemo(() => {
    const out: Array<{ id: string; name: string; teamName: string; teamColor: string }> = [];
    const seen = new Set<string>();
    for (const t of tournament?.teams ?? []) {
      for (const m of t.members ?? []) {
        if (m.player && !seen.has(m.player.id)) {
          seen.add(m.player.id);
          out.push({
            id: m.player.id,
            name: m.player.name,
            teamName: t.name,
            teamColor: t.color,
          });
        }
      }
    }
    return out;
  }, [tournament]);

  const handleCreateConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournament || !newConfigName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/spotlight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournamentId: tournament.id,
          name: newConfigName.trim(),
          presentationMode: "single",
        }),
      });
      const json = await res.json();
      if (json.success) {
        setNewConfigName("");
        setCreatingConfig(false);
        await loadConfigs();
        setSelectedConfigId(json.data.id);
        flash("Spotlight configuration created.");
      }
    } finally {
      setSaving(false);
    }
  };

  const patchConfig = async (
    payload: Record<string, unknown>,
    message?: string
  ): Promise<boolean> => {
    if (!activeConfig) return false;
    setSaving(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/spotlight/${activeConfig.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(json.error || "Failed to update Spotlight configuration.");
        return false;
      }
      await loadConfigs();
      setPreviewNonce((n) => n + 1);
      if (message) flash(message);
      return true;
    } catch {
      setActionError("Network error while updating Spotlight configuration.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfig = async () => {
    if (!activeConfig) return;
    if (!window.confirm(`Delete Spotlight configuration "${activeConfig.name}"?`)) return;
    setActionError(null);
    try {
      const res = await fetch(`/api/spotlight/${activeConfig.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(json.error || "Failed to delete Spotlight configuration.");
        return;
      }
      setSelectedConfigId("");
      await loadConfigs();
      flash("Spotlight configuration deleted.");
    } catch {
      setActionError("Network error while deleting Spotlight configuration.");
    }
  };

  const handleAddPicks = async (picks: SelectedSpotlightPick[]) => {
    if (!activeConfig) return;
    setActionError(null);
    const res = await fetch("/api/spotlight/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        configurationId: activeConfig.id,
        items: picks.map((p) => ({ charaId: p.charaId, outfitId: p.outfitId })),
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || "Failed to add entries");
    await loadConfigs();
    setPreviewNonce((n) => n + 1);
    flash(`Added ${json.meta?.addedCount ?? picks.length} Uma profile(s) to Spotlight.`);
  };

  const handleSaveEntry = async () => {
    if (!selectedEntry || !entryDraft) return;
    setSaving(true);
    setActionError(null);
    try {
      const res = await fetch("/api/spotlight/entries", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryId: selectedEntry.id,
          playerId: entryDraft.playerId || null,
          customTrainerName: entryDraft.customTrainerName || null,
          customTrainerSubtitle: entryDraft.customTrainerSubtitle || null,
          customDescription: entryDraft.customDescription || null,
          runningStyle: entryDraft.runningStyle || null,
          umaAptitudes: entryDraft.umaAptitudes,
          umaStats: entryDraft.umaStats,
          status: entryDraft.status,
          skills: entryDraft.skills.map((s, idx) => ({
            skillId: s.skillId,
            customDescription: s.customDescription || null,
            displayOrder: idx,
            isHighlighted: s.isHighlighted,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(json.error || "Failed to save Spotlight entry.");
        return;
      }
      await loadConfigs();
      setPreviewNonce((n) => n + 1);
      flash("Spotlight entry saved.");
    } catch {
      setActionError("Network error while saving Spotlight entry.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
    if (!window.confirm("Remove this Uma from Spotlight? (The Uma Profile record is preserved.)")) {
      return;
    }
    setActionError(null);
    try {
      const res = await fetch(`/api/spotlight/entries?entryId=${entryId}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(json.error || "Failed to remove entry.");
        return;
      }
      if (selectedEntryId === entryId) setSelectedEntryId("");
      await loadConfigs();
      setPreviewNonce((n) => n + 1);
      flash("Removed from Spotlight.");
    } catch {
      setActionError("Network error while removing entry.");
    }
  };

  const handleReorderEntry = async (index: number, direction: -1 | 1) => {
    if (!activeConfig) return;
    const target = index + direction;
    if (target < 0 || target >= entries.length) return;
    const next = [...entries];
    const tmp = next[index];
    next[index] = next[target];
    next[target] = tmp;

    setActionError(null);
    try {
      const res = await fetch("/api/spotlight/entries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          configurationId: activeConfig.id,
          orders: next.map((e, idx) => ({ entryId: e.id, displayOrder: idx })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(json.error || "Failed to reorder entries.");
        return;
      }
      await loadConfigs();
      setPreviewNonce((n) => n + 1);
    } catch {
      setActionError("Network error while reordering entries.");
    }
  };

  const handleQuickCreateSkill = async () => {
    if (!quickSkillName.trim() || !entryDraft) return;
    setSaving(true);
    try {
      const res = await fetch("/api/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameEn: quickSkillName.trim(),
          description: quickSkillDesc.trim() || null,
          verificationStatus: "unverified",
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        const created: SpotlightSkillDTO = json.data;
        setSkillLibrary((prev) => [created, ...prev]);
        setEntryDraft((prev) =>
          prev
            ? {
                ...prev,
                skills: [
                  ...prev.skills,
                  {
                    skillId: created.id,
                    skill: created,
                    customDescription: "",
                    isHighlighted: false,
                  },
                ],
              }
            : prev
        );
        setQuickSkillName("");
        setQuickSkillDesc("");
        flash("Manual skill created & added to entry (click Save Entry to persist).");
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePublishAndShowOnOBS = async () => {
    if (!tournament || !activeConfig) return;
    if (entries.length === 0) {
      setActionError("Select at least one Uma Profile before publishing to OBS.");
      return;
    }
    setActionError(null);
    const ok = await patchConfig({ status: "published", isActive: true });
    if (!ok) return;

    try {
      const res = await fetch(`/api/overlay/${tournament.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          overlayMode: "spotlight",
          activeSpotlightConfigId: activeConfig.id,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(json.error || "Spotlight saved, but failed to activate on OBS.");
        return;
      }
      await refreshTournaments();
      setPreviewNonce((n) => n + 1);
      flash("Spotlight published and live on OBS!");
    } catch {
      setActionError("Network error while activating Spotlight on OBS.");
    }
  };

  const handleStopSpotlight = async () => {
    if (!tournament) return;
    setActionError(null);
    setSaving(true);
    try {
      if (activeConfig) {
        await fetch(`/api/spotlight/${activeConfig.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isPaused: true, autoAdvance: false }),
        });
      }
      const res = await fetch(`/api/overlay/${tournament.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ overlayMode: "lobby" }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(json.error || "Failed to stop Spotlight on OBS.");
        return;
      }
      await loadConfigs();
      await refreshTournaments();
      setPreviewNonce((n) => n + 1);
      flash("Spotlight stopped — OBS returned to Lobby.");
    } catch {
      setActionError("Network error while stopping Spotlight.");
    } finally {
      setSaving(false);
    }
  };

  const publishedCount = entries.filter((e) => e.status === "published").length;
  const draftCount = entries.length - publishedCount;
  const existingOutfitIds = entries
    .map((e) => e.outfit?.outfitId)
    .filter((id): id is number => typeof id === "number");

  const filteredSkillLib = skillLibrary.filter((sk) => {
    const q = skillSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      sk.nameEn.toLowerCase().includes(q) ||
      (sk.nameJp || "").toLowerCase().includes(q) ||
      (sk.description || "").toLowerCase().includes(q)
    );
  });

  return (
    <AdminShell
      tournament={tournament}
      overlayMode={tournament?.overlaySettings?.overlayMode}
      loading={!loaded}
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {!loaded ? (
          <OverlaySettingsSkeleton />
        ) : loadError && !tournament ? (
          <ErrorState message={loadError} onRetry={() => void refreshTournaments()} />
        ) : !tournament ? (
          <div
            className="p-10 rounded-2xl text-center space-y-2"
            style={{
              backgroundColor: "var(--theme-surface)",
              border: "1.5px dashed var(--theme-border)",
            }}
          >
            <p className="text-sm font-bold">Buat turnamen terlebih dahulu untuk menggunakan Uma Spotlight.</p>
          </div>
        ) : (
          <>
            {/* Top Overview & Actions Bar */}
            <div
              className="p-5 rounded-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1px solid var(--theme-border)",
              }}
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Sparkles className="w-5 h-5" style={{ color: "var(--theme-primary-deep)" }} />
                  <h1 className="text-xl font-black font-display">Uma Spotlight Studio</h1>
                  {activeConfig && (
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase"
                      style={
                        activeConfig.status === "published"
                          ? {
                              backgroundColor: "var(--theme-secondary)",
                              color: "var(--theme-primary-deep)",
                              border: "1px solid var(--theme-primary)",
                            }
                          : {
                              backgroundColor: "var(--theme-surface-muted)",
                              color: "var(--theme-text-muted)",
                              border: "1px solid var(--theme-border)",
                            }
                      }
                    >
                      {activeConfig.status}
                    </span>
                  )}
                </div>
                <p className="text-xs mt-1" style={{ color: "var(--theme-text-muted)" }}>
                  {entries.length} Selected • {publishedCount} Published • {draftCount} Draft
                  {activeConfig?.updatedAt
                    ? ` • Updated ${new Date(activeConfig.updatedAt).toLocaleTimeString()}`
                    : ""}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {toast && (
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold"
                    style={{
                      backgroundColor: "var(--theme-secondary)",
                      color: "var(--theme-primary-deep)",
                      border: "1px solid var(--theme-primary)",
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> {toast}
                  </span>
                )}

                {tournaments.length > 1 && (
                  <select
                    value={tournament.id}
                    onChange={(e) => setSelectedTournamentId(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    {tournaments.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => setSkillModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <BookOpen className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
                  <span>Manage Skills ({skillLibrary.length})</span>
                </button>

                {activeConfig && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPickerOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                      style={{
                        backgroundColor: "var(--theme-secondary)",
                        color: "var(--theme-primary-deep)",
                        border: "1px solid var(--theme-primary)",
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Uma</span>
                    </button>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={handlePublishAndShowOnOBS}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-60"
                      style={{
                        backgroundColor: "var(--theme-primary-deep)",
                        color: "var(--theme-primary-fg)",
                      }}
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>Publish &amp; Show on OBS</span>
                    </button>

                    {tournament.overlaySettings?.overlayMode === "spotlight" && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleStopSpotlight}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-60"
                        style={{
                          backgroundColor: "#FEF2F2",
                          color: "#B91C1C",
                          border: "1px solid #FCA5A5",
                        }}
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>Stop Spotlight</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {actionError && (
              <div
                className="px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2"
                style={{
                  backgroundColor: "#FEF2F2",
                  color: "#B91C1C",
                  border: "1px solid #FCA5A5",
                }}
              >
                <span>{actionError}</span>
                <button
                  type="button"
                  onClick={() => setActionError(null)}
                  className="text-[11px] underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* 4-Step Operator Workflow Status Ribbon */}
            {workspaceMode === "spotlight" && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {[
                  {
                    step: "Step 1 · Select Uma",
                    value: `${entries.length} Profile${entries.length === 1 ? "" : "s"} Selected`,
                    active: entries.length > 0,
                  },
                  {
                    step: "Step 2 · Active Slide",
                    value:
                      entries.length > 0
                        ? `${Math.min((activeConfig?.activeEntryIndex ?? 0) + 1, entries.length)} / ${entries.length} · ${
                            entries[Math.min(activeConfig?.activeEntryIndex ?? 0, entries.length - 1)]?.character.nameEn || "—"
                          }`
                        : "None selected",
                    active: entries.length > 0,
                  },
                  {
                    step: "Step 3 · Presentation",
                    value: activeConfig
                      ? `${
                          activeConfig.presentationMode === "sequential"
                            ? "Slideshow"
                            : activeConfig.presentationMode === "multi"
                            ? "Multi-Profile"
                            : "Single Profile"
                        }${
                          activeConfig.autoAdvance && !activeConfig.isPaused
                            ? ` · Auto (${activeConfig.displayDurationSec}s)`
                            : " · Manual"
                        }`
                      : "Not configured",
                    active: Boolean(activeConfig),
                  },
                  {
                    step: "Step 4 · OBS Status",
                    value:
                      tournament.overlaySettings?.overlayMode === "spotlight"
                        ? "ON AIR on OBS"
                        : activeConfig?.status === "published"
                        ? "Published (Standby)"
                        : "Draft",
                    active:
                      tournament.overlaySettings?.overlayMode === "spotlight" ||
                      activeConfig?.status === "published",
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="px-3.5 py-2.5 rounded-xl"
                    style={{
                      backgroundColor: item.active
                        ? "var(--theme-secondary)"
                        : "var(--theme-surface)",
                      border: item.active
                        ? "1px solid var(--theme-primary)"
                        : "1px solid var(--theme-border)",
                    }}
                  >
                    <span
                      className="text-[10px] font-extrabold uppercase tracking-wider block"
                      style={{ color: "var(--theme-text-muted)" }}
                    >
                      {item.step}
                    </span>
                    <span
                      className="text-xs font-black truncate block mt-0.5"
                      style={{
                        color: item.active ? "var(--theme-primary-deep)" : "var(--theme-text)",
                      }}
                    >
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Unified Workspace Switcher: Spotlight Presentation vs Canonical Uma Profile Editor */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWorkspaceMode("spotlight")}
                className="px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all"
                style={
                  workspaceMode === "spotlight"
                    ? {
                        backgroundColor: "var(--theme-primary-deep)",
                        color: "var(--theme-primary-fg)",
                      }
                    : {
                        backgroundColor: "var(--theme-surface)",
                        border: "1px solid var(--theme-border)",
                        color: "var(--theme-text-muted)",
                      }
                }
              >
                Spotlight Presentation
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode("profiles")}
                className="px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all"
                style={
                  workspaceMode === "profiles"
                    ? {
                        backgroundColor: "var(--theme-primary-deep)",
                        color: "var(--theme-primary-fg)",
                      }
                    : {
                        backgroundColor: "var(--theme-surface)",
                        border: "1px solid var(--theme-border)",
                        color: "var(--theme-text-muted)",
                      }
                }
              >
                Uma Profiles (Source of Truth)
              </button>
            </div>

            {workspaceMode === "profiles" ? (
              <UmaProfileEditorPanel
                players={tournamentPlayers}
                skillLibrary={skillLibrary}
                onOpenSkillManager={() => setSkillModalOpen(true)}
                onProfileSaved={() => {
                  void loadConfigs();
                  setPreviewNonce((n) => n + 1);
                }}
                flash={flash}
              />
            ) : (
              <>
            {/* Configuration Selector & Create Bar */}
            <div
              className="p-4 rounded-xl flex flex-wrap items-center justify-between gap-3"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1px solid var(--theme-border)",
              }}
            >
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--theme-text-muted)" }}>
                  Spotlight Config:
                </span>
                {configs.map((c) => {
                  const isSel = c.id === activeConfig?.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedConfigId(c.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5"
                      style={
                        isSel
                          ? {
                              backgroundColor: "var(--theme-secondary)",
                              border: "1.5px solid var(--theme-primary-deep)",
                              color: "var(--theme-primary-deep)",
                            }
                          : {
                              backgroundColor: "var(--theme-surface-muted)",
                              border: "1px solid var(--theme-border)",
                            }
                      }
                    >
                      <span>{c.name}</span>
                      <span className="text-[10px] font-mono opacity-75">({c.entries.length})</span>
                    </button>
                  );
                })}

                {creatingConfig ? (
                  <form onSubmit={handleCreateConfig} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      required
                      placeholder="e.g. Finals Showcase"
                      value={newConfigName}
                      onChange={(e) => setNewConfigName(e.target.value)}
                      className="px-2.5 py-1 rounded-lg text-xs"
                      style={{
                        backgroundColor: "var(--theme-surface-muted)",
                        border: "1px solid var(--theme-primary)",
                      }}
                      autoFocus
                    />
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer"
                      style={{
                        backgroundColor: "var(--theme-primary-deep)",
                        color: "var(--theme-primary-fg)",
                      }}
                    >
                      Create
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreatingConfig(false)}
                      className="text-xs px-2 py-1 cursor-pointer"
                      style={{ color: "var(--theme-text-muted)" }}
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCreatingConfig(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px dashed var(--theme-border)",
                      color: "var(--theme-primary-deep)",
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Spotlight</span>
                  </button>
                )}
              </div>

              {activeConfig && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      patchConfig(
                        { status: activeConfig.status === "published" ? "draft" : "published" },
                        activeConfig.status === "published"
                          ? "Spotlight unpublished (Draft)"
                          : "Spotlight published!"
                      )
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    {activeConfig.status === "published" ? "Unpublish" : "Publish Draft"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteConfig}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                      color: "var(--theme-coral)",
                    }}
                    title="Delete Spotlight Configuration"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {!activeConfig ? (
              <div
                className="p-10 rounded-2xl text-center space-y-3"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1.5px dashed var(--theme-border)",
                }}
              >
                <Sparkles className="w-10 h-10 mx-auto" style={{ color: "var(--theme-primary-deep)" }} />
                <h2 className="text-base font-black font-display">
                  {loadingConfigs
                    ? "Memuat konfigurasi Spotlight..."
                    : "Belum ada Spotlight Configuration."}
                </h2>
                <p className="text-xs max-w-md mx-auto" style={{ color: "var(--theme-text-muted)" }}>
                  Buat Spotlight pertama untuk memilih satu atau banyak varian Uma, mengatur trainer &amp; skill, dan menampilkannya di OBS.
                </p>
                <button
                  type="button"
                  onClick={() => setCreatingConfig(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer"
                  style={{
                    backgroundColor: "var(--theme-primary-deep)",
                    color: "var(--theme-primary-fg)",
                  }}
                >
                  <Plus className="w-4 h-4" />
                  <span>Create First Spotlight</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* LEFT COLUMN: Ordered Selected Uma List */}
                <div
                  className="lg:col-span-3 rounded-xl p-4 space-y-3"
                  style={{
                    backgroundColor: "var(--theme-surface)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-black uppercase tracking-wider font-display">
                      Selected Uma ({entries.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setPickerOpen(true)}
                      className="text-[11px] font-bold cursor-pointer"
                      style={{ color: "var(--theme-primary-deep)" }}
                    >
                      + Add
                    </button>
                  </div>

                  {entries.length === 0 ? (
                    <div
                      className="p-5 rounded-xl text-center space-y-2"
                      style={{
                        backgroundColor: "var(--theme-surface-muted)",
                        border: "1px dashed var(--theme-border)",
                      }}
                    >
                      <p className="text-xs font-semibold" style={{ color: "var(--theme-text-muted)" }}>
                        Belum ada Uma dipilih.
                      </p>
                      <button
                        type="button"
                        onClick={() => setPickerOpen(true)}
                        className="px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
                        style={{
                          backgroundColor: "var(--theme-primary-deep)",
                          color: "var(--theme-primary-fg)",
                        }}
                      >
                        + Select Uma
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {entries.map((entry, idx) => {
                        const isSel = entry.id === selectedEntry?.id;
                        const isActiveOnAir = activeConfig.activeEntryIndex === idx;
                        const thumb = entry.outfit?.thumbImg || entry.character?.thumbImg;
                        return (
                          <div
                            key={entry.id}
                            onClick={() => setSelectedEntryId(entry.id)}
                            className="p-2.5 rounded-xl flex items-center justify-between gap-2 cursor-pointer transition-all"
                            style={{
                              backgroundColor: isSel
                                ? "var(--theme-secondary)"
                                : "var(--theme-surface-muted)",
                              border: isSel
                                ? "1.5px solid var(--theme-primary-deep)"
                                : "1px solid var(--theme-border)",
                            }}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 relative border border-black/10 bg-white">
                                {thumb && (
                                  <Image
                                    src={thumb}
                                    alt={entry.character.nameEn}
                                    width={36}
                                    height={36}
                                    className="w-full h-full object-cover"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold font-display truncate">
                                  {entry.character.nameEn}
                                </div>
                                <div
                                  className="text-[10px] truncate"
                                  style={{ color: "var(--theme-text-muted)" }}
                                >
                                  {entry.outfit?.outfitName || "Original"} · {entry.skills.length} skills
                                </div>
                                {isActiveOnAir && (
                                  <span
                                    className="text-[9px] font-extrabold uppercase"
                                    style={{ color: "var(--theme-primary-deep)" }}
                                  >
                                    ● Active Slot
                                  </span>
                                )}
                              </div>
                            </div>

                            <div
                              className="flex flex-col gap-0.5 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleReorderEntry(idx, -1)}
                                className="p-0.5 disabled:opacity-30 cursor-pointer"
                                title="Move Up"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === entries.length - 1}
                                onClick={() => handleReorderEntry(idx, 1)}
                                className="p-0.5 disabled:opacity-30 cursor-pointer"
                                title="Move Down"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveEntry(entry.id)}
                                className="p-0.5 cursor-pointer"
                                style={{ color: "var(--theme-coral)" }}
                                title="Remove from Spotlight"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* CENTER COLUMN: Sectioned Spotlight Entry Editor */}
                <div
                  className="lg:col-span-5 rounded-xl p-5 space-y-4"
                  style={{
                    backgroundColor: "var(--theme-surface)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  {selectedEntry && entryDraft ? (
                    <>
                      {/* Editor Tabs */}
                      <div
                        className="flex items-center gap-1 overflow-x-auto pb-2"
                        style={{ borderBottom: "1px solid var(--theme-border)" }}
                      >
                        {(
                          [
                            ["uma", "A. Uma"],
                            ["trainer", "B. Trainer"],
                            ["running", "C. Stats & Aptitude"],
                            ["skills", `D. Skills (${entryDraft.skills.length})`],
                            ["presentation", "E. Display"],
                          ] as const
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setEditorTab(id)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            style={
                              editorTab === id
                                ? {
                                    backgroundColor: "var(--theme-primary-deep)",
                                    color: "var(--theme-primary-fg)",
                                  }
                                : {
                                    backgroundColor: "var(--theme-surface-muted)",
                                    color: "var(--theme-text-muted)",
                                  }
                            }
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      {/* TAB A: Uma Information */}
                      {editorTab === "uma" && (
                        <div className="space-y-3">
                          <div className="flex items-center gap-4">
                            <div
                              className="w-20 h-20 rounded-xl overflow-hidden relative shrink-0"
                              style={{ border: "1.5px solid var(--theme-border)" }}
                            >
                              <Image
                                src={selectedEntry.outfit.thumbImg || selectedEntry.character.thumbImg}
                                alt={selectedEntry.character.nameEn}
                                fill
                                sizes="80px"
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-base font-black font-display">
                                {selectedEntry.character.nameEn}
                              </h3>
                              <p className="text-xs" style={{ color: "var(--theme-text-muted)" }}>
                                {selectedEntry.character.nameJp}
                              </p>
                              <span
                                className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold"
                                style={{
                                  backgroundColor: "var(--theme-secondary)",
                                  color: "var(--theme-primary-deep)",
                                }}
                              >
                                Variant: {selectedEntry.outfit.outfitName || selectedEntry.outfit.titleEn || "Original"}
                              </span>
                            </div>
                          </div>
                          <p className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                            References canonical catalog record directly (no duplicate character/outfit records).
                          </p>
                        </div>
                      )}

                      {/* TAB B: Trainer Detail */}
                      {editorTab === "trainer" && (
                        <div className="space-y-3">
                          <div>
                            <label className="text-xs font-bold block mb-1">
                              Link Existing Tournament Player (Optional)
                            </label>
                            <select
                              value={entryDraft.playerId}
                              onChange={(e) =>
                                setEntryDraft({ ...entryDraft, playerId: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-lg text-xs font-bold"
                              style={{
                                backgroundColor: "var(--theme-surface-muted)",
                                border: "1px solid var(--theme-border)",
                              }}
                            >
                              <option value="">— No linked player (Manual / Solo Spotlight) —</option>
                              {tournamentPlayers.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} ({p.teamName})
                                </option>
                              ))}
                            </select>
                            <p className="text-[10px] mt-1" style={{ color: "var(--theme-text-muted)" }}>
                              Links to the existing Player profile without altering tournament records.
                            </p>
                          </div>

                          <div
                            className="p-3 rounded-xl space-y-2.5"
                            style={{
                              backgroundColor: "var(--theme-surface-muted)",
                              border: "1px solid var(--theme-border)",
                            }}
                          >
                            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase">
                              <User className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
                              <span>Spotlight-Specific Trainer Presentation</span>
                            </div>

                            <div>
                              <label className="text-[11px] font-bold block mb-1">
                                Custom Trainer Display Name (overrides linked name on Spotlight only)
                              </label>
                              <input
                                type="text"
                                placeholder="Leave empty to use linked Player name"
                                value={entryDraft.customTrainerName}
                                onChange={(e) =>
                                  setEntryDraft({
                                    ...entryDraft,
                                    customTrainerName: e.target.value,
                                  })
                                }
                                className="w-full px-3 py-1.5 rounded-lg text-xs"
                                style={{
                                  backgroundColor: "var(--theme-surface)",
                                  border: "1px solid var(--theme-border)",
                                }}
                              />
                            </div>

                            <div>
                              <label className="text-[11px] font-bold block mb-1">
                                Trainer Subtitle / Title (Optional)
                              </label>
                              <input
                                type="text"
                                placeholder="e.g. Defending Champion · Seed #1"
                                value={entryDraft.customTrainerSubtitle}
                                onChange={(e) =>
                                  setEntryDraft({
                                    ...entryDraft,
                                    customTrainerSubtitle: e.target.value,
                                  })
                                }
                                className="w-full px-3 py-1.5 rounded-lg text-xs"
                                style={{
                                  backgroundColor: "var(--theme-surface)",
                                  border: "1px solid var(--theme-border)",
                                }}
                              />
                            </div>

                            <div>
                              <label className="text-[11px] font-bold block mb-1">
                                Short Spotlight Introduction (Optional)
                              </label>
                              <textarea
                                rows={2}
                                placeholder="Short commentary note shown on Spotlight..."
                                value={entryDraft.customDescription}
                                onChange={(e) =>
                                  setEntryDraft({
                                    ...entryDraft,
                                    customDescription: e.target.value,
                                  })
                                }
                                className="w-full px-3 py-1.5 rounded-lg text-xs"
                                style={{
                                  backgroundColor: "var(--theme-surface)",
                                  border: "1px solid var(--theme-border)",
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* TAB C: Running Info */}
                      {editorTab === "running" && (
                        <div className="space-y-3">
                          <div>
                            <label className="text-xs font-bold block mb-1">Running Style</label>
                            <select
                              value={entryDraft.runningStyle}
                              onChange={(e) =>
                                setEntryDraft({ ...entryDraft, runningStyle: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-lg text-xs font-bold"
                              style={{
                                backgroundColor: "var(--theme-surface-muted)",
                                border: "1px solid var(--theme-border)",
                              }}
                            >
                              {RUNNING_STYLE_OPTIONS.map((opt) => {
                                const auto = normalizeRunningStyle(
                                  selectedEntry.outfit.runningStyle
                                );
                                return (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.value === ""
                                      ? auto
                                        ? `Auto (${auto.label})`
                                        : "Auto (from Outfit)"
                                      : opt.label}
                                  </option>
                                );
                              })}
                            </select>
                          </div>

                          <div>
                            <label className="text-xs font-bold block mb-1">Entry Status</label>
                            <select
                              value={entryDraft.status}
                              onChange={(e) =>
                                setEntryDraft({
                                  ...entryDraft,
                                  status: e.target.value as "draft" | "published",
                                })
                              }
                              className="w-full px-3 py-2 rounded-lg text-xs font-bold"
                              style={{
                                backgroundColor: "var(--theme-surface-muted)",
                                border: "1px solid var(--theme-border)",
                              }}
                            >
                              <option value="draft">Draft (Hidden from published OBS)</option>
                              <option value="published">Published (Visible on OBS)</option>
                            </select>
                          </div>

                          <UmaStatsAptitudeEditor
                            aptitudes={entryDraft.umaAptitudes}
                            stats={entryDraft.umaStats}
                            onChangeAptitudes={(next) =>
                              setEntryDraft({ ...entryDraft, umaAptitudes: next })
                            }
                            onChangeStats={(next) =>
                              setEntryDraft({ ...entryDraft, umaStats: next })
                            }
                          />
                        </div>
                      )}

                      {/* TAB D: Skills */}
                      {editorTab === "skills" && (
                        <div className="space-y-3">
                          {/* Assigned Skills */}
                          <div className="space-y-2">
                            <span className="text-[11px] font-extrabold uppercase tracking-wider block">
                              Assigned Skills ({entryDraft.skills.length})
                            </span>
                            {entryDraft.skills.length === 0 ? (
                              <p
                                className="text-xs italic p-3 rounded-lg"
                                style={{
                                  backgroundColor: "var(--theme-surface-muted)",
                                  color: "var(--theme-text-muted)",
                                }}
                              >
                                Belum ada skill dipilih untuk varian outfit ini. Pilih dari library di bawah atau buat cepat.
                              </p>
                            ) : (
                              entryDraft.skills.map((item, idx) => {
                                const badge = getProvenanceBadge(
                                  item.skill.provenance,
                                  item.skill.verificationStatus
                                );
                                return (
                                  <div
                                    key={item.skillId}
                                    className="p-2.5 rounded-xl space-y-1.5"
                                    style={{
                                      backgroundColor: item.isHighlighted
                                        ? "var(--theme-secondary)"
                                        : "var(--theme-surface-muted)",
                                      border: item.isHighlighted
                                        ? "1.5px solid var(--theme-primary-deep)"
                                        : "1px solid var(--theme-border)",
                                    }}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="text-xs font-extrabold truncate">
                                          {item.skill.nameEn}
                                        </span>
                                        <span
                                          className="text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0"
                                          style={{
                                            backgroundColor: badge.provStyle.bg,
                                            color: badge.provStyle.color,
                                          }}
                                        >
                                          {badge.provLabel}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-1 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEntryDraft((prev) =>
                                              prev
                                                ? {
                                                    ...prev,
                                                    skills: prev.skills.map((s, i) =>
                                                      i === idx
                                                        ? { ...s, isHighlighted: !s.isHighlighted }
                                                        : s
                                                    ),
                                                  }
                                                : prev
                                            )
                                          }
                                          className="p-1 cursor-pointer"
                                          style={{
                                            color: item.isHighlighted
                                              ? "#D97706"
                                              : "var(--theme-text-muted)",
                                          }}
                                          title="Highlight skill on Spotlight"
                                        >
                                          <Star
                                            className="w-3.5 h-3.5"
                                            fill={item.isHighlighted ? "#F59E0B" : "none"}
                                          />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={idx === 0}
                                          onClick={() =>
                                            setEntryDraft((prev) => {
                                              if (!prev || idx === 0) return prev;
                                              const next = [...prev.skills];
                                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                              return { ...prev, skills: next };
                                            })
                                          }
                                          className="p-1 disabled:opacity-30 cursor-pointer"
                                        >
                                          <ArrowUp className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={idx === entryDraft.skills.length - 1}
                                          onClick={() =>
                                            setEntryDraft((prev) => {
                                              if (!prev || idx >= prev.skills.length - 1) return prev;
                                              const next = [...prev.skills];
                                              [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                              return { ...prev, skills: next };
                                            })
                                          }
                                          className="p-1 disabled:opacity-30 cursor-pointer"
                                        >
                                          <ArrowDown className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEntryDraft((prev) =>
                                              prev
                                                ? {
                                                    ...prev,
                                                    skills: prev.skills.filter((_, i) => i !== idx),
                                                  }
                                                : prev
                                            )
                                          }
                                          className="p-1 cursor-pointer"
                                          style={{ color: "var(--theme-coral)" }}
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>

                                    <input
                                      type="text"
                                      placeholder={
                                        item.skill.description ||
                                        "Optional custom note override for this Spotlight..."
                                      }
                                      value={item.customDescription}
                                      onChange={(e) =>
                                        setEntryDraft((prev) =>
                                          prev
                                            ? {
                                                ...prev,
                                                skills: prev.skills.map((s, i) =>
                                                  i === idx
                                                    ? { ...s, customDescription: e.target.value }
                                                    : s
                                                ),
                                              }
                                            : prev
                                        )
                                      }
                                      className="w-full px-2 py-1 rounded text-[11px]"
                                      style={{
                                        backgroundColor: "var(--theme-surface)",
                                        border: "1px solid var(--theme-border)",
                                      }}
                                    />
                                  </div>
                                );
                              })
                            )}
                          </div>

                          {/* Search & Add from Skill Library */}
                          <div
                            className="p-3 rounded-xl space-y-2"
                            style={{
                              backgroundColor: "var(--theme-surface-muted)",
                              border: "1px solid var(--theme-border)",
                            }}
                          >
                            <div className="relative">
                              <Search
                                className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
                                style={{ color: "var(--theme-text-muted)" }}
                              />
                              <input
                                type="text"
                                value={skillSearch}
                                onChange={(e) => setSkillSearch(e.target.value)}
                                placeholder="Search library to assign..."
                                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg text-xs"
                                style={{
                                  backgroundColor: "var(--theme-surface)",
                                  border: "1px solid var(--theme-border)",
                                }}
                              />
                            </div>

                            <div className="max-h-32 overflow-y-auto space-y-1">
                              {filteredSkillLib.slice(0, 12).map((sk) => {
                                const already = entryDraft.skills.some((s) => s.skillId === sk.id);
                                return (
                                  <button
                                    key={sk.id}
                                    type="button"
                                    disabled={already}
                                    onClick={() =>
                                      setEntryDraft((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              skills: [
                                                ...prev.skills,
                                                {
                                                  skillId: sk.id,
                                                  skill: sk,
                                                  customDescription: "",
                                                  isHighlighted: false,
                                                },
                                              ],
                                            }
                                          : prev
                                      )
                                    }
                                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-xs cursor-pointer disabled:opacity-45"
                                    style={{
                                      backgroundColor: "var(--theme-surface)",
                                      border: "1px solid var(--theme-border)",
                                    }}
                                  >
                                    <span className="font-bold truncate">{sk.nameEn}</span>
                                    <span
                                      className="text-[10px] font-bold shrink-0"
                                      style={{ color: "var(--theme-primary-deep)" }}
                                    >
                                      {already ? "Added" : "+ Add"}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>

                            {/* Quick Create Manual Skill */}
                            <div
                              className="pt-2 space-y-1.5"
                              style={{ borderTop: "1px solid var(--theme-border)" }}
                            >
                              <span className="text-[10px] font-extrabold uppercase block">
                                Quick Add Custom Skill
                              </span>
                              <div className="flex gap-1.5">
                                <input
                                  type="text"
                                  placeholder="Skill name..."
                                  value={quickSkillName}
                                  onChange={(e) => setQuickSkillName(e.target.value)}
                                  className="flex-1 px-2 py-1 rounded text-xs"
                                  style={{
                                    backgroundColor: "var(--theme-surface)",
                                    border: "1px solid var(--theme-border)",
                                  }}
                                />
                                <button
                                  type="button"
                                  disabled={!quickSkillName.trim() || saving}
                                  onClick={handleQuickCreateSkill}
                                  className="px-2.5 py-1 rounded text-xs font-bold cursor-pointer disabled:opacity-40"
                                  style={{
                                    backgroundColor: "var(--theme-primary-deep)",
                                    color: "var(--theme-primary-fg)",
                                  }}
                                >
                                  + Create
                                </button>
                              </div>
                              <input
                                type="text"
                                placeholder="Short description (optional)..."
                                value={quickSkillDesc}
                                onChange={(e) => setQuickSkillDesc(e.target.value)}
                                className="w-full px-2 py-1 rounded text-[11px]"
                                style={{
                                  backgroundColor: "var(--theme-surface)",
                                  border: "1px solid var(--theme-border)",
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* TAB E: Presentation Settings */}
                      {editorTab === "presentation" && (
                        <div className="space-y-3">
                          <div>
                            <label className="text-xs font-bold block mb-1">
                              Spotlight Presentation Mode
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                              {(
                                [
                                  ["single", "Single", "One detailed showcase"],
                                  ["sequential", "Sequential", "Cycle in order"],
                                  ["multi", "Multi-Card", "2–3 cards together"],
                                ] as const
                              ).map(([mode, title, desc]) => (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() =>
                                    patchConfig({ presentationMode: mode }, `Mode: ${title}`)
                                  }
                                  className="p-2.5 rounded-xl text-left cursor-pointer"
                                  style={{
                                    backgroundColor:
                                      activeConfig.presentationMode === mode
                                        ? "var(--theme-secondary)"
                                        : "var(--theme-surface-muted)",
                                    border:
                                      activeConfig.presentationMode === mode
                                        ? "2px solid var(--theme-primary-deep)"
                                        : "1px solid var(--theme-border)",
                                  }}
                                >
                                  <div className="text-xs font-black font-display">{title}</div>
                                  <div
                                    className="text-[10px]"
                                    style={{ color: "var(--theme-text-muted)" }}
                                  >
                                    {desc}
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            {(
                              [
                                ["showTeam", "Show Team", activeConfig.showTeam],
                                ["showRunningStyle", "Show Running Style", activeConfig.showRunningStyle],
                                ["showSkills", "Show Skills", activeConfig.showSkills],
                                ["showTrainerSubtitle", "Show Trainer Subtitle", activeConfig.showTrainerSubtitle],
                                ["showDescription", "Show Intro Note", activeConfig.showDescription],
                                ["loop", "Loop Sequence", activeConfig.loop],
                              ] as const
                            ).map(([key, label, val]) => (
                              <label
                                key={key}
                                className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                                style={{
                                  backgroundColor: "var(--theme-surface-muted)",
                                  border: "1px solid var(--theme-border)",
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={val}
                                  onChange={(e) => patchConfig({ [key]: e.target.checked })}
                                  className="rounded accent-[#FACC15]"
                                />
                                <span>{label}</span>
                              </label>
                            ))}
                          </div>

                          <div>
                            <label className="text-xs font-bold block mb-1">
                              Sequential Display Duration (Seconds: 3–60)
                            </label>
                            <input
                              type="number"
                              min={3}
                              max={60}
                              defaultValue={activeConfig.displayDurationSec}
                              onBlur={(e) => {
                                const v = Math.max(3, Math.min(60, Number(e.target.value) || 8));
                                void patchConfig({ displayDurationSec: v });
                              }}
                              className="w-32 px-3 py-1.5 rounded-lg text-xs font-mono font-bold"
                              style={{
                                backgroundColor: "var(--theme-surface-muted)",
                                border: "1px solid var(--theme-border)",
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Save Entry Button */}
                      <div
                        className="pt-3 flex items-center justify-between"
                        style={{ borderTop: "1px solid var(--theme-border)" }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const idx = entries.findIndex((e) => e.id === selectedEntry.id);
                            if (idx >= 0) {
                              void patchConfig({ activeEntryIndex: idx }, "Focused on OBS");
                            }
                          }}
                          className="text-xs font-bold cursor-pointer"
                          style={{ color: "var(--theme-primary-deep)" }}
                        >
                          Show This Uma Now →
                        </button>

                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleSaveEntry}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          style={{
                            backgroundColor: "var(--theme-primary-deep)",
                            color: "var(--theme-primary-fg)",
                          }}
                        >
                          {saving ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5" />
                          )}
                          <span>Save Entry</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div
                      className="py-12 text-center text-xs"
                      style={{ color: "var(--theme-text-muted)" }}
                    >
                      Pilih salah satu Uma di sebelah kiri untuk mengedit detail trainer dan skill.
                    </div>
                  )}
                </div>

                {/* RIGHT COLUMN: Live Spotlight Sequence Controls & OBS Preview */}
                <div
                  className="lg:col-span-4 rounded-xl p-4 space-y-4 lg:sticky lg:top-20"
                  style={{
                    backgroundColor: "var(--theme-surface)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <div
                    className="flex items-center justify-between pb-2.5"
                    style={{ borderBottom: "1px solid var(--theme-border)" }}
                  >
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                      <h3 className="text-xs font-black uppercase tracking-wider font-display">
                        Spotlight OBS Preview
                      </h3>
                    </div>
                    <a
                      href={`/overlay/${tournament.id}/spotlight`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-bold inline-flex items-center gap-1"
                      style={{ color: "var(--theme-primary-deep)" }}
                    >
                      <span>Open Full</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <OverlayPreviewFrame
                    src={`/overlay/${tournament.id}/spotlight`}
                    canvasPreset={tournament.overlaySettings?.canvasPreset || "1080p"}
                    badgeLabel={`SPOTLIGHT · ${activeConfig.presentationMode}`}
                    refreshKey={previewNonce}
                    title="Spotlight OBS Preview"
                  />

                  {/* Sequence Navigation Controls */}
                  {entries.length > 1 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold" style={{ color: "var(--theme-text-muted)" }}>
                          Sequence Controls
                        </span>
                        <span className="font-mono font-bold">
                          Slot {Math.min(activeConfig.activeEntryIndex + 1, entries.length)} /{" "}
                          {entries.length}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const prevIdx =
                              activeConfig.activeEntryIndex <= 0
                                ? entries.length - 1
                                : activeConfig.activeEntryIndex - 1;
                            void patchConfig({ activeEntryIndex: prevIdx });
                          }}
                          className="flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-bold cursor-pointer"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        >
                          <SkipBack className="w-3.5 h-3.5" />
                          <span>Prev</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            patchConfig({
                              autoAdvance: !activeConfig.autoAdvance || activeConfig.isPaused,
                              isPaused: activeConfig.autoAdvance && !activeConfig.isPaused,
                              presentationMode: "sequential",
                            })
                          }
                          className="flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-extrabold cursor-pointer"
                          style={{
                            backgroundColor:
                              activeConfig.autoAdvance && !activeConfig.isPaused
                                ? "var(--theme-secondary)"
                                : "var(--theme-primary-deep)",
                            color:
                              activeConfig.autoAdvance && !activeConfig.isPaused
                                ? "var(--theme-primary-deep)"
                                : "var(--theme-primary-fg)",
                            border: "1px solid var(--theme-primary-deep)",
                          }}
                        >
                          {activeConfig.autoAdvance && !activeConfig.isPaused ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              <span>Auto</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const nextIdx = (activeConfig.activeEntryIndex + 1) % entries.length;
                            void patchConfig({ activeEntryIndex: nextIdx });
                          }}
                          className="flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-bold cursor-pointer"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px solid var(--theme-border)",
                          }}
                        >
                          <span>Next</span>
                          <SkipForward className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
              </>
            )}
          </>
        )}

        {/* Modals */}
        <SpotlightUmaPickerModal
          isOpen={pickerOpen}
          onClose={() => setPickerOpen(false)}
          existingOutfitIds={existingOutfitIds}
          onConfirm={handleAddPicks}
        />

        <SkillManagerModal
          isOpen={skillModalOpen}
          onClose={() => setSkillModalOpen(false)}
          onSkillsChanged={() => void loadSkillLibrary()}
        />
      </div>
    </AdminShell>
  );
}
