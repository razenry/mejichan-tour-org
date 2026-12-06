"use client";

import type { OverlayData } from "@/lib/useOverlayRealtime";
import { extractMatchParticipants, getGateBadgeStyle } from "@/lib/overlayLayout";
import { RunnerStatusIndicators } from "@/components/overlay/RunnerStatusIndicators";
import type { RunnerStatusEffect } from "@/lib/race-engine/status";
import { AlertTriangle, WifiOff } from "lucide-react";

interface RealTimePositionBoardProps {
  data: OverlayData;
  connectionStatus?: "connected" | "connecting" | "error";
  compact?: boolean;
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
  gate: number;
  rank: number | null;
  rankIndex: number;
  rankDelta: number;
  finished: boolean;
  isAccelerating: boolean;
  statuses: RunnerStatusEffect[];
}

/**
 * LIVE POSITION BOARD (Layout B)
 *
 * Broadcast-clean real-time order board:
 *  - Shows ONLY the consistent 2-digit participant identity number ("01".."18") + live ordinal rank.
 *  - Uses fixed-stride `translateY` transforms keyed by stable runner identity so overtakes
 *    glide smoothly without DOM re-ordering flicker.
 *  - Displays honest `WAITING` / `STALE` / `DISCONNECTED` states; never guesses unreceived positions.
 */
export function RealTimePositionBoard({
  data,
  connectionStatus = "connected",
  compact = false,
}: RealTimePositionBoardProps) {
  const { participants } = extractMatchParticipants(data);
  const liveRace = data.liveRace ?? null;
  const liveRunners = liveRace?.runners ?? [];
  const standings = liveRace?.standings ?? [];
  const is720p = data.canvasPreset === "720p" || compact;

  const standingsByGate = new Map(standings.map((s) => [s.gate, s]));
  const participantByGate = new Map<number, (typeof participants)[number]>();
  for (const p of participants) {
    if (p.gateNumber != null) {
      participantByGate.set(p.gateNumber, p);
    }
  }

  // Prefer active live runners; before telemetry arrives, fall back to configured identity numbers without guessing rank
  const entries: BoardEntry[] = [];

  if (liveRunners.length > 0) {
    const orderedGates =
      standings.length > 0
        ? standings.map((s) => s.gate)
        : liveRunners.map((r) => r.gate).sort((a, b) => a - b);

    const rankIndexByGate = new Map(orderedGates.map((g, i) => [g, i]));
    const sortedByStableKey = [...liveRunners].sort((a, b) => a.gate - b.gate);

    for (const r of sortedByStableKey) {
      const matchedParticipant = participantByGate.get(r.gate);
      const idNum = matchedParticipant?.identityNumber ?? r.gate;
      const idCode = matchedParticipant?.identityCode ?? String(idNum).padStart(2, "0");
      const st = standingsByGate.get(r.gate);
      const rank = st?.rank ?? (r.finishOrder ?? null);
      const rankIndex = rankIndexByGate.get(r.gate) ?? entries.length;
      const statuses = r.statuses ?? [];

      entries.push({
        key: `gate-${r.gate}`,
        identityNumber: idNum,
        identityCode: idCode,
        gate: r.gate,
        rank,
        rankIndex,
        rankDelta: r.rankDelta ?? 0,
        finished: r.finished,
        isAccelerating:
          Boolean(r.isAccelerating) || statuses.some((s) => s.kind === "acceleration"),
        statuses,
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
        gate: p.gateNumber ?? idNum,
        rank: null,
        rankIndex: idx,
        rankDelta: 0,
        finished: false,
        isAccelerating: false,
        statuses: [],
      });
    });
  }

  if (entries.length === 0) {
    return null;
  }

  const dense = entries.length > 10 || is720p;
  const rowHeight = dense ? 34 : 40;
  const rowGap = dense ? 4 : 5;
  const rowStride = rowHeight + rowGap;
  const listHeight = entries.length * rowStride - rowGap;

  const isDisconnected =
    connectionStatus === "error" || liveRace?.status === "DISCONNECTED";
  const isStale = Boolean(liveRace?.stale);
  const hasRealStandings = standings.length > 0;
  const primaryBasis = standings[0]?.basis ?? null;

  return (
    <div
      data-position-board="true"
      data-runner-count={entries.length}
      data-stale={isStale ? "true" : "false"}
      className="rounded-2xl backdrop-blur-md overflow-hidden select-none"
      style={{
        width: dense ? "232px" : "258px",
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
      <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#12101A]">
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
          Waiting for live race positions…
        </div>
      )}

      {/* Smooth transform-based position rows (stable keys = zero flicker) */}
      <div className="p-2">
        <div className="relative w-full" style={{ height: `${listHeight}px` }}>
          {entries.map((entry) => {
            const gateStyle = getGateBadgeStyle(entry.gate);
            const isFirst = entry.rank === 1;
            const isTop3 = entry.rank != null && entry.rank <= 3;

            return (
              <div
                key={entry.key}
                data-identity-code={entry.identityCode}
                data-rank={entry.rank ?? "pending"}
                className={`absolute left-0 right-0 px-2 rounded-xl flex items-center justify-between gap-2 overflow-hidden ${
                  entry.isAccelerating ? "uma-accel-row" : ""
                }`}
                style={{
                  height: `${rowHeight}px`,
                  transform: `translate3d(0, ${entry.rankIndex * rowStride}px, 0)`,
                  transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                  backgroundColor: entry.isAccelerating
                    ? "rgba(250, 204, 21, 0.16)"
                    : isFirst
                      ? "rgba(250, 204, 21, 0.13)"
                      : isTop3
                        ? "rgba(255, 255, 255, 0.055)"
                        : "rgba(255, 255, 255, 0.025)",
                  border: entry.isAccelerating
                    ? "1px solid rgba(250, 204, 21, 0.65)"
                    : isFirst
                      ? "1px solid rgba(250, 204, 21, 0.45)"
                      : "1px solid rgba(255, 255, 255, 0.07)",
                  boxShadow: entry.isAccelerating
                    ? "0 0 14px rgba(250, 204, 21, 0.25)"
                    : undefined,
                }}
              >
                {/* Acceleration speed streak background overlay */}
                {entry.isAccelerating && (
                  <div className="uma-speed-streak pointer-events-none absolute inset-0 opacity-45" />
                )}

                {/* Left: Ordinal Rank + Identity No. */}
                <div className="relative z-10 flex items-center gap-2 min-w-0">
                  <span
                    className="w-8 font-mono font-black tracking-tight shrink-0"
                    style={{
                      fontSize: dense ? "11px" : "12px",
                      color:
                        entry.rank === 1
                          ? "#FACC15"
                          : entry.rank === 2
                            ? "#E2E8F0"
                            : entry.rank === 3
                              ? "#FB923C"
                              : entry.rank !== null
                                ? "rgba(255,255,255,0.85)"
                                : "rgba(255,255,255,0.4)",
                    }}
                  >
                    {entry.rank !== null ? formatOrdinal(entry.rank) : "—"}
                  </span>

                  <span
                    className="inline-flex items-center justify-center rounded-md font-mono font-black shrink-0"
                    style={{
                      width: dense ? "26px" : "28px",
                      height: dense ? "22px" : "24px",
                      fontSize: dense ? "12px" : "13px",
                      backgroundColor: gateStyle.bg,
                      color: gateStyle.text,
                      border: `1.5px solid ${
                        entry.isAccelerating ? "#FACC15" : gateStyle.border
                      }`,
                      boxShadow: entry.isAccelerating
                        ? "0 0 10px rgba(250, 204, 21, 0.7)"
                        : undefined,
                    }}
                  >
                    {entry.identityCode}
                  </span>

                  {entry.rankDelta !== 0 && !entry.finished && (
                    <span
                      className={`font-mono text-[9px] font-black ${
                        entry.rankDelta > 0 ? "text-emerald-300" : "text-rose-300"
                      }`}
                    >
                      {entry.rankDelta > 0 ? `▲${entry.rankDelta}` : `▼${Math.abs(entry.rankDelta)}`}
                    </span>
                  )}
                </div>

                {/* Right: Status / Finish Indicators */}
                <div className="relative z-10 flex items-center gap-1 shrink-0">
                  {entry.finished ? (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 font-mono text-[9px] font-black">
                      FIN
                    </span>
                  ) : (
                    <RunnerStatusIndicators statuses={entry.statuses} compact={true} />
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
