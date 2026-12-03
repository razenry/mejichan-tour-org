"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { SpotlightConfigDTO } from "@/lib/useOverlayRealtime";
import {
  Sparkles,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Radio,
  ExternalLink,
  RefreshCw,
} from "lucide-react";

interface MatchControlSpotlightDeckProps {
  tournamentId: string;
  currentOverlayMode: string;
  activeSpotlightConfigId?: string | null;
  onOverlayChanged: () => Promise<void>;
}

export function MatchControlSpotlightDeck({
  tournamentId,
  currentOverlayMode,
  activeSpotlightConfigId,
  onOverlayChanged,
}: MatchControlSpotlightDeckProps) {
  const [configs, setConfigs] = useState<SpotlightConfigDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadConfigs = useCallback(async () => {
    if (!tournamentId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/spotlight?tournamentId=${tournamentId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success) setConfigs(json.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadConfigs();
    });
  }, [loadConfigs, currentOverlayMode]);

  const activeConfig =
    configs.find((c) => c.id === activeSpotlightConfigId) ||
    configs.find((c) => c.isActive) ||
    configs[0] ||
    null;

  const entries = activeConfig?.entries || [];
  const safeIndex = Math.max(
    0,
    Math.min(activeConfig?.activeEntryIndex ?? 0, Math.max(0, entries.length - 1))
  );
  const currentEntry = entries[safeIndex] || null;

  const patchConfig = async (configId: string, payload: Record<string, unknown>) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/spotlight/${configId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setConfigs((prev) => prev.map((c) => (c.id === json.data.id ? json.data : c)));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSelectConfig = async (configId: string) => {
    setBusy(true);
    try {
      await fetch(`/api/overlay/${tournamentId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeSpotlightConfigId: configId }),
      });
      await patchConfig(configId, { isActive: true });
      await onOverlayChanged();
    } finally {
      setBusy(false);
    }
  };

  const handleShowSpotlight = async () => {
    if (!activeConfig) return;
    setBusy(true);
    try {
      await fetch(`/api/overlay/${tournamentId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          overlayMode: "spotlight",
          activeSpotlightConfigId: activeConfig.id,
        }),
      });
      await onOverlayChanged();
    } finally {
      setBusy(false);
    }
  };

  const isSpotlightLive = currentOverlayMode === "spotlight";

  return (
    <div
      className="p-4 rounded-xl space-y-3"
      style={{
        backgroundColor: "var(--theme-surface)",
        border: isSpotlightLive
          ? "1.5px solid var(--theme-primary-deep)"
          : "1px solid var(--theme-border)",
      }}
    >
      <div
        className="flex items-center justify-between gap-2 pb-2.5"
        style={{ borderBottom: "1px solid var(--theme-border)" }}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
          <h3 className="text-xs font-black uppercase tracking-wider font-display">
            Spotlight Slideshow Deck
          </h3>
          <span
            className="px-2 py-0.5 rounded-full text-[10px] font-bold"
            style={{
              backgroundColor: isSpotlightLive
                ? "var(--theme-primary-deep)"
                : "var(--theme-surface-muted)",
              color: isSpotlightLive ? "var(--theme-primary-fg)" : "var(--theme-text-muted)",
            }}
          >
            {isSpotlightLive ? "ON AIR" : `Active: ${currentOverlayMode.toUpperCase()}`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadConfigs()}
            className="p-1 rounded-lg hover:opacity-80 cursor-pointer"
            title="Refresh Spotlight configs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <Link
            href="/admin/spotlight"
            className="inline-flex items-center gap-1 text-[11px] font-bold"
            style={{ color: "var(--theme-primary-deep)" }}
          >
            Studio <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {!activeConfig ? (
        <div className="py-3 text-center text-xs" style={{ color: "var(--theme-text-muted)" }}>
          No Spotlight configuration yet.{" "}
          <Link
            href="/admin/spotlight"
            className="font-bold underline"
            style={{ color: "var(--theme-primary-deep)" }}
          >
            Create one in Profiles &amp; Spotlight →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Config Selector & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={activeConfig.id}
              onChange={(e) => void handleSelectConfig(e.target.value)}
              disabled={busy}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold"
              style={{
                backgroundColor: "var(--theme-surface-muted)",
                border: "1px solid var(--theme-border)",
              }}
            >
              {configs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.entries.length} Uma · {c.status})
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleShowSpotlight()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
              style={{
                backgroundColor: isSpotlightLive
                  ? "var(--theme-secondary)"
                  : "var(--theme-primary-deep)",
                color: isSpotlightLive ? "var(--theme-primary-deep)" : "var(--theme-primary-fg)",
                border: isSpotlightLive ? "1px solid var(--theme-primary-deep)" : "none",
              }}
            >
              <Radio className="w-3.5 h-3.5" />
              {isSpotlightLive ? "Spotlight Live on OBS" : "Switch OBS to Spotlight"}
            </button>
          </div>

          {/* Active Slide Status */}
          {entries.length > 0 && currentEntry ? (
            <div
              className="p-2.5 rounded-xl flex items-center justify-between gap-2 text-xs"
              style={{
                backgroundColor: "var(--theme-surface-muted)",
                border: "1px solid var(--theme-border)",
              }}
            >
              <div className="min-w-0">
                <p className="font-extrabold truncate">{currentEntry.character.nameEn}</p>
                <p className="text-[10px] truncate" style={{ color: "var(--theme-text-muted)" }}>
                  {currentEntry.outfit?.outfitName || currentEntry.outfit?.titleEn || "Original"} ·{" "}
                  {activeConfig.autoAdvance && !activeConfig.isPaused
                    ? `Autoplay (${activeConfig.displayDurationSec}s)`
                    : "Manual / Paused"}
                </p>
              </div>
              <span
                className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold shrink-0"
                style={{
                  backgroundColor: "var(--theme-secondary)",
                  color: "var(--theme-primary-deep)",
                }}
              >
                {safeIndex + 1} / {entries.length}
              </span>
            </div>
          ) : (
            <p className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
              No Uma profiles added to this configuration yet.
            </p>
          )}

          {/* Slideshow Controls */}
          {entries.length > 0 && (
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                disabled={busy || entries.length <= 1}
                onClick={() => {
                  const prevIdx = (safeIndex - 1 + entries.length) % entries.length;
                  void patchConfig(activeConfig.id, { activeEntryIndex: prevIdx });
                }}
                className="flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: "var(--theme-surface-muted)",
                  border: "1px solid var(--theme-border)",
                }}
              >
                <SkipBack className="w-3.5 h-3.5" /> Prev
              </button>

              <button
                type="button"
                disabled={busy || entries.length <= 1}
                onClick={() => {
                  const isRunning = activeConfig.autoAdvance && !activeConfig.isPaused;
                  void patchConfig(activeConfig.id, {
                    presentationMode: "sequential",
                    autoAdvance: true,
                    isPaused: isRunning,
                  });
                }}
                className="col-span-2 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-40"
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
                    <Pause className="w-3.5 h-3.5" /> Pause Slideshow
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" /> Start Slideshow
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={busy || entries.length <= 1}
                onClick={() => {
                  const nextIdx = (safeIndex + 1) % entries.length;
                  void patchConfig(activeConfig.id, { activeEntryIndex: nextIdx });
                }}
                className="flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: "var(--theme-surface-muted)",
                  border: "1px solid var(--theme-border)",
                }}
              >
                Next <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Slide Duration Quick Control */}
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span style={{ color: "var(--theme-text-muted)" }}>
              Switching to Live Race or Result automatically pauses autoplay.
            </span>
            <label className="inline-flex items-center gap-1.5 shrink-0 font-bold">
              <span>Sec:</span>
              <input
                key={`mc-dur-${activeConfig.id}-${activeConfig.displayDurationSec}`}
                type="number"
                min={3}
                max={60}
                defaultValue={activeConfig.displayDurationSec}
                onBlur={(e) => {
                  const sec = Math.max(3, Math.min(60, Number(e.target.value) || 8));
                  void patchConfig(activeConfig.id, { displayDurationSec: sec });
                }}
                className="w-12 px-1.5 py-0.5 rounded border text-center font-mono text-xs"
                style={{
                  backgroundColor: "var(--theme-surface-muted)",
                  borderColor: "var(--theme-border)",
                }}
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
