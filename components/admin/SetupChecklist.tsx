"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, ChevronRight, ClipboardCheck } from "lucide-react";

const PREVIEW_CHECKED_KEY = "uma-overlay-preview-checked-v1";

export function markOverlayPreviewChecked(matchId?: string | null) {
  if (typeof window === "undefined" || !matchId) return;
  try {
    const raw = window.localStorage.getItem(PREVIEW_CHECKED_KEY);
    const parsed: Record<string, boolean> = raw ? JSON.parse(raw) : {};
    parsed[matchId] = true;
    window.localStorage.setItem(PREVIEW_CHECKED_KEY, JSON.stringify(parsed));
  } catch {
    // ignore
  }
}

export interface ChecklistTournamentInput {
  id: string;
  name: string;
  groups: Array<{
    id: string;
    name: string;
    matches: Array<{
      id: string;
      matchNumber: number;
      participants?: Array<{ id: string; playerId: string }>;
      memberUmas?: Array<{ id: string; playerId: string }>;
    }>;
  }>;
  teams: Array<{
    id: string;
    name: string;
    members?: Array<{ id: string; player?: { id: string } }>;
  }>;
  overlaySettings?: {
    currentMatchId: string | null;
    participantDisplayMode?: string;
  } | null;
}

interface SetupChecklistProps {
  tournament?: ChecklistTournamentInput | null;
  matchId?: string | null;
  compact?: boolean;
}

export function SetupChecklist({ tournament, matchId, compact = false }: SetupChecklistProps) {
  const [previewChecked, setPreviewChecked] = useState(false);

  const allMatches = (tournament?.groups ?? []).flatMap((g) => g.matches ?? []);
  const targetMatch =
    allMatches.find((m) => m.id === (matchId || tournament?.overlaySettings?.currentMatchId)) ||
    allMatches[0] ||
    null;

  useEffect(() => {
    if (!targetMatch?.id) {
      queueMicrotask(() => setPreviewChecked(false));
      return;
    }
    try {
      const raw = window.localStorage.getItem(PREVIEW_CHECKED_KEY);
      const parsed: Record<string, boolean> = raw ? JSON.parse(raw) : {};
      queueMicrotask(() => setPreviewChecked(Boolean(parsed[targetMatch.id])));
    } catch {
      queueMicrotask(() => setPreviewChecked(false));
    }
  }, [targetMatch?.id]);

  const totalGroups = tournament?.groups?.length ?? 0;
  const totalTeams = tournament?.teams?.length ?? 0;
  const totalRegisteredPlayers = (tournament?.teams ?? []).reduce(
    (sum, t) => sum + (t.members?.length ?? 0),
    0
  );
  const matchParticipantsCount = targetMatch?.participants?.length ?? 0;
  const assignedUmaCount = targetMatch?.memberUmas?.length ?? 0;
  const expectedPlayers = Math.max(matchParticipantsCount, totalRegisteredPlayers);
  const umaComplete =
    assignedUmaCount > 0 && (expectedPlayers === 0 || assignedUmaCount >= expectedPlayers);
  const hasOverlayConfig = Boolean(tournament?.overlaySettings);
  const isPublished = Boolean(
    targetMatch && tournament?.overlaySettings?.currentMatchId === targetMatch.id
  );

  const items = [
    {
      label: "Tournament configured",
      done: Boolean(tournament),
      href: "/admin/tournaments",
      hint: tournament ? tournament.name : "Create your first tournament",
    },
    {
      label: "Group created",
      done: totalGroups > 0,
      href: "/admin/tournaments",
      hint: totalGroups > 0 ? `${totalGroups} group(s)` : "Add at least 1 group",
    },
    {
      label: "Match created",
      done: Boolean(targetMatch),
      href: "/admin/matches",
      hint: targetMatch ? `Match ${targetMatch.matchNumber}` : "Create a match",
    },
    {
      label: "Teams / display configured",
      done: totalTeams > 0 || matchParticipantsCount > 0,
      href: "/admin/tournaments",
      hint:
        totalTeams > 0
          ? `${totalTeams} team(s) registered`
          : "Add teams or participants",
    },
    {
      label: "Players registered",
      done: totalRegisteredPlayers > 0 || matchParticipantsCount > 0,
      href: "/admin/matches?tab=sectionC",
      hint:
        totalRegisteredPlayers > 0
          ? `${totalRegisteredPlayers} player(s)`
          : "Add players to roster",
    },
    {
      label: "Uma selections completed",
      done: umaComplete,
      href: "/admin/matches?tab=sectionC",
      hint:
        assignedUmaCount > 0
          ? `${assignedUmaCount}/${Math.max(expectedPlayers, assignedUmaCount)} assigned`
          : "Select 1 Uma per player",
    },
    {
      label: "Overlay settings configured",
      done: hasOverlayConfig,
      href: "/admin/overlay",
      hint: hasOverlayConfig
        ? `Mode: ${tournament?.overlaySettings?.participantDisplayMode || "team"}`
        : "Configure display mode",
    },
    {
      label: "Overlay preview checked",
      done: previewChecked,
      href: "/admin/overlay",
      hint: previewChecked ? "Verified" : "Open Overlay Preview",
    },
    {
      label: "Published to OBS",
      done: isPublished,
      href: "/admin/matches",
      hint: isPublished ? "Live on OBS" : "Publish match to OBS",
    },
  ];

  const doneCount = items.filter((i) => i.done).length;
  const pct = Math.round((doneCount / items.length) * 100);

  return (
    <div
      className="rounded-xl p-4 space-y-3"
      style={{
        backgroundColor: "var(--theme-surface)",
        border: "1px solid var(--theme-border)",
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
          <h3 className="text-xs font-black uppercase tracking-wider font-display">
            Match Setup Checklist
          </h3>
        </div>
        <span
          className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full"
          style={{
            backgroundColor: "var(--theme-secondary)",
            color: "var(--theme-primary-deep)",
            border: "1px solid var(--theme-border)",
          }}
        >
          {doneCount}/{items.length} ({pct}%)
        </span>
      </div>

      {/* Progress bar */}
      <div
        className="w-full h-1.5 rounded-full overflow-hidden"
        style={{ backgroundColor: "var(--theme-surface-muted)" }}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${pct}%`,
            backgroundColor: "var(--theme-primary-deep)",
          }}
        />
      </div>

      <div className={`grid ${compact ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"} gap-2`}>
        {items.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg transition-colors"
            style={{
              backgroundColor: item.done
                ? "var(--theme-secondary)"
                : "var(--theme-surface-muted)",
              border: item.done
                ? "1px solid var(--theme-primary)"
                : "1px solid var(--theme-border)",
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              {item.done ? (
                <CheckCircle2
                  className="w-4 h-4 shrink-0"
                  style={{ color: "var(--theme-primary-deep)" }}
                />
              ) : (
                <Circle
                  className="w-4 h-4 shrink-0"
                  style={{ color: "var(--theme-text-muted)" }}
                />
              )}
              <div className="min-w-0">
                <div
                  className="text-xs font-bold truncate"
                  style={{
                    color: item.done ? "var(--theme-primary-deep)" : "var(--theme-text)",
                  }}
                >
                  {item.label}
                </div>
                <div
                  className="text-[10px] truncate"
                  style={{ color: "var(--theme-text-muted)" }}
                >
                  {item.hint}
                </div>
              </div>
            </div>

            {!item.done && (
              <ChevronRight
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: "var(--theme-text-muted)" }}
              />
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
