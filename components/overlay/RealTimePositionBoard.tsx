"use client";

import { memo, useEffect, useMemo, useState } from "react";
import type { OverlayData } from "@/lib/useOverlayRealtime";
import { extractMatchParticipants, getGateBadgeStyle } from "@/lib/overlayLayout";
import {
  computeEntryPosition,
  computePositionBoardLayout,
} from "@/lib/positionBoardLayout";
import {
  PopOutStatusDock,
  resolveDominantBarStatus,
  STATUS_VISUAL_THEME,
  StatusLegendFooter,
} from "@/components/overlay/RunnerStatusIndicators";
import {
  RANK_DELTA_TTL_MS,
  type RunnerStatusEffect,
} from "@/lib/race-engine/status";
import { AlertTriangle, WifiOff } from "lucide-react";

interface RealTimePositionBoardProps {
  data: OverlayData;
  connectionStatus?: "connected" | "connecting" | "error";
  compact?: boolean;
  reducedMotion?: boolean;
  showLegend?: boolean;
}

export function formatOrdinal(rank: number): string {
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}

interface BoardEntry {
  key: string;
  identityNumber: number;
  identityCode: string;
  playerName: string;
  gate: number;
  rank: number | null;
  rankIndex: number;
  rankDelta: number;
  rankChangedAtMs: number | null;
  finished: boolean;
  isAccelerating: boolean;
  statuses: RunnerStatusEffect[];
}

interface PositionBoardRowProps {
  entry: BoardEntry;
  x: number;
  y: number;
  colWidth: number;
  rowHeight: number;
  rankFontPx: number;
  idFontPx: number;
  nameFontPx: number;
  maxStatusBadges: number;
  hasRealStandings: boolean;
  reducedMotion: boolean;
  isFrozen: boolean;
}

const PositionBoardRow = memo(function PositionBoardRow({
  entry,
  x,
  y,
  colWidth,
  rowHeight,
  rankFontPx,
  idFontPx,
  nameFontPx,
  maxStatusBadges,
  hasRealStandings,
  reducedMotion,
  isFrozen,
}: PositionBoardRowProps) {
  const gateStyle = getGateBadgeStyle(entry.gate);
  const isFirst = entry.rank === 1;
  const isTop3 = entry.rank != null && entry.rank <= 3;
  const isOvertaking = entry.rankDelta > 0 && !entry.finished;
  const isDropping = entry.rankDelta < 0 && !entry.finished;

  const dominantStatus = entry.finished ? null : resolveDominantBarStatus(entry.statuses);
  const statusTheme = dominantStatus ? STATUS_VISUAL_THEME[dominantStatus.kind] : null;
  const isBlazingAccel = dominantStatus?.kind === "acceleration";

  const rowFlashCls =
    reducedMotion || isFrozen
      ? ""
      : isOvertaking
        ? "uma-lb-row-overtake"
        : isDropping
          ? "uma-lb-row-drop"
          : "";

  const rowBg = entry.finished
    ? "linear-gradient(90deg, rgba(16, 185, 129, 0.24) 0%, rgba(16, 185, 129, 0.1) 100%)"
    : statusTheme
      ? statusTheme.barBg
      : isFirst
        ? "linear-gradient(90deg, rgba(250, 204, 21, 0.18) 0%, rgba(250, 204, 21, 0.06) 100%)"
        : isTop3
          ? "rgba(255, 255, 255, 0.06)"
          : "rgba(255, 255, 255, 0.028)";

  const rowBorder = entry.finished
    ? "1px solid rgba(52, 211, 153, 0.62)"
    : statusTheme
      ? `1px solid ${statusTheme.barBorder}`
      : isFirst
        ? "1px solid rgba(250, 204, 21, 0.48)"
        : "1px solid rgba(255, 255, 255, 0.08)";

  const rowShadow = entry.finished
    ? "0 0 12px rgba(16, 185, 129, 0.24)"
    : statusTheme && statusTheme.barShadow !== "none"
      ? statusTheme.barShadow
      : undefined;

  const leftAccentColor = entry.finished
    ? "#34D399"
    : statusTheme
      ? statusTheme.accent
      : isFirst
        ? "#FACC15"
        : gateStyle.border;

  return (
    <div
      data-identity-code={entry.identityCode}
      data-rank={entry.rank ?? "pending"}
      data-dominant-status={dominantStatus?.kind ?? (entry.finished ? "finished" : "normal")}
      data-x={x}
      data-y={y}
      className={`uma-lb-row absolute top-0 left-0 pl-2.5 pr-4 rounded-xl flex items-center justify-between gap-1.5 overflow-visible ${rowFlashCls}`}
      style={{
        width: `${colWidth}px`,
        height: `${rowHeight}px`,
        transform: `translate3d(${x}px, ${y}px, 0)`,
        zIndex: isBlazingAccel ? 24 : isOvertaking ? 20 : isFirst ? 15 : 10,
        background: rowBg,
        border: rowBorder,
        boxShadow: rowShadow,
      }}
    >
      {/* Inner clipped layer for elemental bar FX (blazing orange fire, purple debuff, red rushed, blue heal, gold skill) */}
      <div className="pointer-events-none absolute inset-0 rounded-xl overflow-hidden">
        {/* Left elemental energy rail */}
        <span
          className="absolute left-0 top-1 bottom-1 w-[3px] rounded-r-full transition-colors duration-300"
          style={{
            backgroundColor: leftAccentColor,
            boxShadow: statusTheme ? `0 0 8px ${leftAccentColor}` : undefined,
          }}
        />
        {/* Animated elemental sweep overlay */}
        {statusTheme && statusTheme.barOverlayClass && !reducedMotion && !isFrozen && (
          <div className={`${statusTheme.barOverlayClass} absolute inset-0`} />
        )}
        {/* Extra rising ember glow layer specifically for Blazing Orange Acceleration */}
        {isBlazingAccel && !reducedMotion && !isFrozen && (
          <div className="uma-fx-fire-embers absolute inset-0" />
        )}
      </div>

      {/* Left: Ordinal Rank + Identity No. + Compact Player Name */}
      <div className="relative z-10 flex items-center gap-1.5 min-w-0 flex-1">
        <span
          key={entry.rank ?? "pending"}
          className={`w-7 font-mono font-black tracking-tight shrink-0 ${
            !reducedMotion && !isFrozen && entry.rankDelta !== 0 ? "uma-rank-pop" : ""
          }`}
          style={{
            fontSize: `${rankFontPx}px`,
            color:
              entry.rank === 1
                ? "#FACC15"
                : entry.rank === 2
                  ? "#E2E8F0"
                  : entry.rank === 3
                    ? "#FB923C"
                    : entry.rank !== null
                      ? "rgba(255,255,255,0.88)"
                      : "rgba(255,255,255,0.4)",
          }}
        >
          {entry.rank !== null ? formatOrdinal(entry.rank) : "—"}
        </span>

        <span
          className="inline-flex items-center justify-center rounded-md font-mono font-black shrink-0 transition-all duration-300"
          style={{
            width: `${Math.max(22, idFontPx + 12)}px`,
            height: `${Math.max(20, rowHeight - 12)}px`,
            fontSize: `${idFontPx}px`,
            backgroundColor: gateStyle.bg,
            color: gateStyle.text,
            border: `1.5px solid ${statusTheme ? statusTheme.accent : gateStyle.border}`,
            boxShadow: statusTheme ? `0 0 10px ${statusTheme.accent}99` : undefined,
          }}
        >
          {entry.identityCode}
        </span>

        {entry.playerName && (
          <span
            className="font-bold truncate text-white/90 min-w-0"
            style={{ fontSize: `${nameFontPx}px` }}
            title={entry.playerName}
          >
            {entry.playerName}
          </span>
        )}
      </div>

      {/* Right inside bar: compact tag (FIN / status short code / rank delta) */}
      <div className="relative z-10 flex items-center gap-1 shrink-0">
        {entry.finished ? (
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 font-mono text-[8.5px] font-black tracking-wider">
            FIN
          </span>
        ) : dominantStatus ? (
          <span
            className="px-1.5 py-0.5 rounded font-mono text-[8.5px] font-black uppercase tracking-wider leading-none"
            style={{
              backgroundColor: "rgba(9, 8, 13, 0.55)",
              color: statusTheme?.text ?? "#FFFFFF",
              border: `1px solid ${statusTheme?.border ?? "rgba(255,255,255,0.2)"}`,
            }}
          >
            {dominantStatus.shortLabel}
          </span>
        ) : hasRealStandings ? (
          <span
            data-status-normal="true"
            className="font-mono text-[9px] font-bold text-white/25 px-0.5 select-none"
          >
            —
          </span>
        ) : null}
        {maxStatusBadges > 0 && !entry.finished && entry.rankDelta !== 0 && (
          <span
            className={`font-mono text-[8.5px] font-black leading-none ${
              entry.rankDelta > 0 ? "text-emerald-300" : "text-rose-300"
            }`}
          >
            {entry.rankDelta > 0 ? `+${entry.rankDelta}` : entry.rankDelta}
          </span>
        )}
      </div>

      {/* Attached Pop-Out Status Logo protruding outside the right edge of the bar */}
      <PopOutStatusDock
        statuses={entry.statuses}
        finished={entry.finished}
        reducedMotion={reducedMotion}
        frozen={isFrozen}
      />
    </div>
  );
});

/**
 * LIVE POSITION BOARD (Layout B)
 *
 * Broadcast-clean real-time leaderboard supporting up to 18 participants:
 *  - 1-9 players -> 1 column; 10-18 players -> 2 balanced columns.
 *  - Uses 2D GPU `translate3d(x, y, 0)` transforms keyed by stable runner identity so
 *    overtakes and column swaps glide smoothly without DOM re-ordering flicker.
 *  - Displays honest `WAITING` / `STALE` / `DISCONNECTED` states; freezes animations on drop.
 */
export function RealTimePositionBoard({
  data,
  connectionStatus = "connected",
  compact = false,
  reducedMotion = false,
  showLegend = true,
}: RealTimePositionBoardProps) {
  const [expiredCutoffMs, setExpiredCutoffMs] = useState(0);

  const { participants } = extractMatchParticipants(data);
  const liveRace = data.liveRace ?? null;
  const liveRunners = useMemo(
    () => liveRace?.runners ?? [],
    [liveRace?.runners],
  );
  const standings = liveRace?.standings ?? [];
  const is720p = data.canvasPreset === "720p" || compact;
  const isVertical = data.canvasPreset === "vertical";

  const isDisconnected =
    connectionStatus === "error" || liveRace?.status === "DISCONNECTED";
  const isStale = Boolean(liveRace?.stale);
  const isFrozen = isDisconnected || isStale;
  const isRaceFinished =
    liveRace?.status === "COMPLETED" || liveRace?.status === "WAITING_FOR_GAME";

  // Single timer strictly matching the earliest pending overtake/drop expiration — zero polling intervals.
  useEffect(() => {
    if (isFrozen || isRaceFinished || liveRunners.length === 0) return;

    let soonestExpiry: number | null = null;
    for (const r of liveRunners) {
      if (
        !r.finished &&
        r.rankDelta !== 0 &&
        r.rankChangedAtMs != null &&
        r.rankChangedAtMs + RANK_DELTA_TTL_MS > expiredCutoffMs
      ) {
        const exp = r.rankChangedAtMs + RANK_DELTA_TTL_MS;
        if (soonestExpiry === null || exp < soonestExpiry) {
          soonestExpiry = exp;
        }
      }
    }
    if (soonestExpiry === null) return;

    const delay = Math.max(60, soonestExpiry - Date.now());
    const timer = setTimeout(() => {
      setExpiredCutoffMs(soonestExpiry);
    }, delay);
    return () => clearTimeout(timer);
  }, [liveRunners, expiredCutoffMs, isFrozen, isRaceFinished]);

  const standingsByGate = new Map(standings.map((s) => [s.gate, s]));
  const participantByGate = new Map<number, (typeof participants)[number]>();
  for (const p of participants) {
    if (p.gateNumber != null) {
      participantByGate.set(p.gateNumber, p);
    }
  }

  const entries: BoardEntry[] = [];

  if (liveRunners.length > 0) {
    const orderedGates =
      standings.length > 0
        ? standings.map((s) => s.gate)
        : liveRunners.map((r) => r.gate).sort((a, b) => a - b);

    const rankIndexByGate = new Map(orderedGates.map((g, i) => [g, i]));
    const sortedByStableKey = [...liveRunners]
      .slice(0, 18)
      .sort((a, b) => a.gate - b.gate);

    for (const r of sortedByStableKey) {
      const matchedParticipant = participantByGate.get(r.gate);
      const idNum = matchedParticipant?.identityNumber ?? r.gate;
      const idCode = matchedParticipant?.identityCode ?? String(idNum).padStart(2, "0");
      const st = standingsByGate.get(r.gate);
      const rank = st?.rank ?? (r.finishOrder ?? null);
      const rankIndex = rankIndexByGate.get(r.gate) ?? entries.length;

      const rawDelta = r.rankDelta ?? 0;
      const deltaStillActive =
        !isRaceFinished &&
        !r.finished &&
        rawDelta !== 0 &&
        (r.rankChangedAtMs == null ||
          r.rankChangedAtMs + RANK_DELTA_TTL_MS > expiredCutoffMs);
      const effectiveRankDelta = deltaStillActive ? rawDelta : 0;

      const filteredStatuses = (r.statuses ?? []).filter((s) => {
        if (
          (s.kind === "overtake" || s.kind === "position_drop") &&
          !deltaStillActive
        ) {
          return false;
        }
        return true;
      });

      entries.push({
        key: `gate-${r.gate}`,
        identityNumber: idNum,
        identityCode: idCode,
        playerName: matchedParticipant?.playerName || r.trainerName || "",
        gate: r.gate,
        rank,
        rankIndex,
        rankDelta: effectiveRankDelta,
        rankChangedAtMs: r.rankChangedAtMs ?? null,
        finished: r.finished,
        isAccelerating:
          Boolean(r.isAccelerating) ||
          filteredStatuses.some((s) => s.kind === "acceleration"),
        statuses: filteredStatuses,
      });
    }
  } else if (participants.length > 0) {
    const sorted = [...participants]
      .slice(0, 18)
      .sort((a, b) => (a.identityNumber ?? a.order) - (b.identityNumber ?? b.order));
    sorted.forEach((p, idx) => {
      const idNum = p.identityNumber ?? p.gateNumber ?? idx + 1;
      entries.push({
        key: `part-${p.id}`,
        identityNumber: idNum,
        identityCode: p.identityCode ?? String(idNum).padStart(2, "0"),
        playerName: p.playerName || "",
        gate: p.gateNumber ?? idNum,
        rank: null,
        rankIndex: idx,
        rankDelta: 0,
        rankChangedAtMs: null,
        finished: false,
        isAccelerating: false,
        statuses: [],
      });
    });
  }

  if (entries.length === 0) {
    return null;
  }

  const layout = computePositionBoardLayout(entries.length, {
    is720p,
    compact,
    isVertical,
  });
  const hasRealStandings = standings.length > 0;
  const primaryBasis = standings[0]?.basis ?? null;

  return (
    <div
      data-position-board="true"
      data-runner-count={entries.length}
      data-columns={layout.columns}
      data-rows-per-col={layout.rowsPerCol}
      data-stale={isStale ? "true" : "false"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      data-telemetry-frozen={isFrozen ? "true" : "false"}
      className="rounded-2xl backdrop-blur-md overflow-visible select-none"
      style={{
        width: `${layout.boardWidth}px`,
        backgroundColor: "rgba(9, 8, 13, 0.92)",
        border: isDisconnected
          ? "1.5px solid rgba(248, 113, 113, 0.65)"
          : isStale
            ? "1.5px solid rgba(251, 191, 36, 0.6)"
            : "1.5px solid rgba(42, 37, 61, 0.95)",
        boxShadow: "0 14px 36px rgba(0, 0, 0, 0.58)",
      }}
    >
      {/* Header */}
      <div className="px-3 py-2 rounded-t-2xl flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#12101A]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isDisconnected
                ? "bg-red-400"
                : isStale
                  ? "bg-amber-400"
                  : hasRealStandings
                    ? "bg-emerald-400"
                    : "bg-sky-400"
            }`}
          />
          <span className="text-[10px] font-black font-display uppercase tracking-widest text-amber-300 truncate">
            POSITIONS
          </span>
          <span className="text-[9px] font-mono font-bold text-white/45 shrink-0">
            ({entries.length})
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isDisconnected && (
            <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-red-500/20 text-red-300 border border-red-400/40 inline-flex items-center gap-0.5">
              <WifiOff className="w-2.5 h-2.5" /> DISC
            </span>
          )}
          {!isDisconnected && isStale && (
            <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-400/40 inline-flex items-center gap-0.5">
              <AlertTriangle className="w-2.5 h-2.5" /> STALE
            </span>
          )}
          {!isDisconnected && !isStale && liveRace?.simulated && (
            <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-400/40">
              SIM
            </span>
          )}
          {!isDisconnected && !isStale && hasRealStandings && primaryBasis && (
            <span className="px-1.5 py-0.5 rounded text-[8px] font-mono font-bold bg-white/[0.06] text-white/60">
              {primaryBasis === "distance" ? "DIST" : primaryBasis === "finishOrder" ? "FIN" : "LIVE"}
            </span>
          )}
        </div>
      </div>

      {/* Waiting banner when telemetry hasn't delivered any order/distance yet */}
      {!hasRealStandings && (
        <div className="px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-sky-300/85 bg-sky-500/10 border-b border-sky-400/20 text-center">
          Menunggu posisi race realtime…
        </div>
      )}

      {/* Smooth 2D GPU-transform position rows (1 column for 1-9, 2 balanced columns for 10-18) */}
      <div className="pl-2.5 pr-4 py-2 overflow-visible">
        <div
          className="relative overflow-visible"
          style={{
            width: `${layout.innerWidth}px`,
            height: `${layout.listHeight}px`,
          }}
        >
          {layout.columns === 2 && (
            <div
              className="pointer-events-none absolute top-0 bottom-0"
              style={{
                left: `${layout.colWidth + Math.floor(layout.colGap / 2)}px`,
                width: "1px",
                backgroundColor: "rgba(255, 255, 255, 0.08)",
              }}
            />
          )}

          {entries.map((entry) => {
            const pos = computeEntryPosition(entry.rankIndex, layout);
            return (
              <PositionBoardRow
                key={entry.key}
                entry={entry}
                x={pos.x}
                y={pos.y}
                colWidth={layout.colWidth}
                rowHeight={layout.rowHeight}
                rankFontPx={layout.rankFontPx}
                idFontPx={layout.idFontPx}
                nameFontPx={layout.nameFontPx}
                maxStatusBadges={layout.maxStatusBadges}
                hasRealStandings={hasRealStandings}
                reducedMotion={reducedMotion}
                isFrozen={isFrozen}
              />
            );
          })}
        </div>
      </div>

      {/* Indonesian Status Legend */}
      {showLegend && (
        <StatusLegendFooter compact={is720p || compact} columns={layout.columns} />
      )}
    </div>
  );
}
