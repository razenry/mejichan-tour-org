import type {
  RaceDetectedSchema,
  RunnerFrame,
  RunnerIdentity,
  TelemetryMessage,
  TelemetrySource,
} from "@/lib/telemetry/schema";
import type { z } from "zod";

/**
 * Race session state machine. Pure and deterministic: `applyEvent(state, event)` returns a new
 * state and never performs I/O, so it can be unit tested and replayed from fixtures.
 *
 * States follow the brief. NOTE: the game exposes no verified countdown signal
 * (see hachimi-telemetry-report.md section 2), so COUNTDOWN is only entered by an explicit
 * operator event, never inferred from telemetry.
 */
export type RaceStatus =
  | "WAITING_FOR_GAME"
  | "GAME_CONNECTED"
  | "RACE_DETECTED"
  | "MAPPING_REQUIRED"
  | "READY"
  | "COUNTDOWN"
  | "RUNNING"
  | "FINISHING"
  | "COMPLETED"
  | "INVALID"
  | "DISCONNECTED";

export type RaceEventKind =
  | "bridge_connected"
  | "bridge_lost"
  | "race_detected"
  | "mapping_confirmed"
  | "race_started"
  | "position_changed"
  | "skill_used"
  | "runner_finished"
  | "race_completed"
  | "race_invalidated"
  | "telemetry_stale"
  | "telemetry_recovered"
  | "validation_required"
  | "duplicate_ignored"
  | "out_of_order_ignored";

export interface TimelineEvent {
  kind: RaceEventKind;
  atMs: number;
  gate?: number;
  detail?: string;
}

export interface RunnerState {
  identity: RunnerIdentity;
  frame: RunnerFrame | null;
  /** Gate -> participant mapping is resolved in the tournament domain, not here. */
  finished: boolean;
  finishSeq: number | null;
  curOrderAtFinish: number | null;
  usedSkillIds: number[];
}

export interface RaceSessionState {
  status: RaceStatus;
  /** True when ANY message came from a simulator. Must be shown in the UI. */
  simulated: boolean;
  source: TelemetrySource | null;
  sessionId: string | null;
  raceKey: string | null;
  courseDistance: number | null;
  runners: Record<number, RunnerState>;
  mappingConfirmed: boolean;
  lastSeq: number;
  lastMessageAtMs: number | null;
  stale: boolean;
  finishCounter: number;
  /** Game-provided order, if any. UNRESOLVED validity, always needs operator confirmation. */
  reportedFinishOrder: number[] | null;
  counters: { duplicates: number; outOfOrder: number; gaps: number; rejected: number };
  timeline: TimelineEvent[];
}

export const MAX_TIMELINE = 200;

export function initialState(): RaceSessionState {
  return {
    status: "WAITING_FOR_GAME",
    simulated: false,
    source: null,
    sessionId: null,
    raceKey: null,
    courseDistance: null,
    runners: {},
    mappingConfirmed: false,
    lastSeq: -1,
    lastMessageAtMs: null,
    stale: false,
    finishCounter: 0,
    reportedFinishOrder: null,
    counters: { duplicates: 0, outOfOrder: 0, gaps: 0, rejected: 0 },
    timeline: [],
  };
}

export type EngineEvent =
  | { type: "telemetry"; message: TelemetryMessage; receivedAtMs: number }
  | { type: "bridge_lost"; atMs: number }
  | { type: "tick"; nowMs: number; staleAfterMs: number }
  | { type: "operator_confirm_mapping"; atMs: number }
  | { type: "operator_start_monitoring"; atMs: number }
  | { type: "operator_mark_countdown"; atMs: number }
  | { type: "operator_invalidate"; atMs: number; reason: string }
  | { type: "operator_reset"; atMs: number };

const ACTIVE: RaceStatus[] = ["READY", "COUNTDOWN", "RUNNING", "FINISHING"];

function log(state: RaceSessionState, e: TimelineEvent): RaceSessionState {
  const timeline = [...state.timeline, e];
  if (timeline.length > MAX_TIMELINE) timeline.splice(0, timeline.length - MAX_TIMELINE);
  return { ...state, timeline };
}

function runnersFrom(
  msg: z.infer<typeof RaceDetectedSchema>,
): Record<number, RunnerState> {
  const out: Record<number, RunnerState> = {};
  for (const identity of msg.runners) {
    out[identity.gate] = {
      identity,
      frame: null,
      finished: false,
      finishSeq: null,
      curOrderAtFinish: null,
      usedSkillIds: [],
    };
  }
  return out;
}

/** Live order for display. Prefers the game's own rank, falls back to distance. */
export function liveStandings(
  state: RaceSessionState,
): { gate: number; rank: number; basis: "curOrder" | "distance" }[] {
  const list = Object.values(state.runners);
  if (list.length === 0) return [];
  const allHaveOrder = list.every((r) => r.frame?.curOrder !== undefined);
  if (allHaveOrder) {
    return list
      .map((r) => ({ gate: r.identity.gate, rank: r.frame!.curOrder!, basis: "curOrder" as const }))
      .sort((a, b) => a.rank - b.rank || a.gate - b.gate);
  }
  const allHaveDistance = list.every((r) => r.frame?.distance !== undefined);
  if (!allHaveDistance) return [];
  return list
    .slice()
    .sort((a, b) => b.frame!.distance! - a.frame!.distance! || a.identity.gate - b.identity.gate)
    .map((r, i) => ({ gate: r.identity.gate, rank: i + 1, basis: "distance" as const }));
}

function handleTelemetry(
  state: RaceSessionState,
  message: TelemetryMessage,
  receivedAtMs: number,
): RaceSessionState {
  let next = state;

  // Session change: a new sessionId resets sequence tracking (plugin or game restarted).
  if (state.sessionId !== message.sessionId) {
    next = {
      ...next,
      sessionId: message.sessionId,
      lastSeq: -1,
      status: state.status === "WAITING_FOR_GAME" || state.status === "DISCONNECTED"
        ? "GAME_CONNECTED"
        : state.status,
    };
  }

  next = {
    ...next,
    source: message.source,
    simulated: next.simulated || message.source.simulated,
  };

  // Duplicate / out-of-order / gap detection on the per-session sequence.
  if (message.seq <= next.lastSeq) {
    const dup = message.seq === next.lastSeq;
    next = {
      ...next,
      counters: {
        ...next.counters,
        duplicates: next.counters.duplicates + (dup ? 1 : 0),
        outOfOrder: next.counters.outOfOrder + (dup ? 0 : 1),
      },
    };
    return log(next, {
      kind: dup ? "duplicate_ignored" : "out_of_order_ignored",
      atMs: receivedAtMs,
      detail: `seq ${message.seq} <= ${next.lastSeq}`,
    });
  }
  const gap = next.lastSeq >= 0 && message.seq > next.lastSeq + 1;
  next = {
    ...next,
    lastSeq: message.seq,
    lastMessageAtMs: receivedAtMs,
    counters: gap ? { ...next.counters, gaps: next.counters.gaps + 1 } : next.counters,
  };

  if (next.stale) {
    next = log({ ...next, stale: false }, { kind: "telemetry_recovered", atMs: receivedAtMs });
  }
  if (next.status === "DISCONNECTED") {
    next = log({ ...next, status: "GAME_CONNECTED" }, { kind: "bridge_connected", atMs: receivedAtMs });
  }

  switch (message.type) {
    case "heartbeat": {
      if (next.status === "WAITING_FOR_GAME") {
        next = log({ ...next, status: "GAME_CONNECTED" }, { kind: "bridge_connected", atMs: receivedAtMs });
      }
      return next;
    }

    case "race_detected": {
      // Ignore re-announcements of the race already being tracked.
      if (next.raceKey === message.raceKey && next.status !== "GAME_CONNECTED") return next;
      // Mapping gate -> participant is always confirmed explicitly by the operator,
      // because game identity (gate/name) is not a stable key across races.
      next = {
        ...next,
        raceKey: message.raceKey,
        courseDistance: message.courseDistance ?? null,
        runners: runnersFrom(message),
        mappingConfirmed: false,
        finishCounter: 0,
        reportedFinishOrder: null,
        status: "MAPPING_REQUIRED",
      };
      return log(next, {
        kind: "race_detected",
        atMs: receivedAtMs,
        detail: `${message.runners.length} runners`,
      });
    }

    case "frame": {
      if (message.raceKey !== next.raceKey) return next;
      const runners = { ...next.runners };
      const before = liveStandings(next);
      for (const f of message.runners) {
        const cur = runners[f.gate];
        if (!cur) continue; // unknown gate: ignore, never invent a runner
        runners[f.gate] = { ...cur, frame: { ...cur.frame, ...f } };
      }
      next = { ...next, runners };
      if (next.status === "READY" || next.status === "COUNTDOWN") {
        const moved = message.runners.some((f) => (f.distance ?? 0) > 0);
        if (moved) {
          next = log({ ...next, status: "RUNNING" }, { kind: "race_started", atMs: receivedAtMs });
        }
      }
      const after = liveStandings(next);
      if (
        before.length > 0 &&
        before.map((b) => b.gate).join() !== after.map((b) => b.gate).join()
      ) {
        next = log(next, { kind: "position_changed", atMs: receivedAtMs });
      }
      return next;
    }

    case "skill_used": {
      if (message.raceKey !== next.raceKey) return next;
      const cur = next.runners[message.gate];
      if (!cur || cur.usedSkillIds.includes(message.skillId)) return next;
      next = {
        ...next,
        runners: {
          ...next.runners,
          [message.gate]: { ...cur, usedSkillIds: [...cur.usedSkillIds, message.skillId] },
        },
      };
      return log(next, {
        kind: "skill_used",
        atMs: receivedAtMs,
        gate: message.gate,
        detail: String(message.skillId),
      });
    }

    case "runner_finished": {
      if (message.raceKey !== next.raceKey) return next;
      const cur = next.runners[message.gate];
      if (!cur || cur.finished) return next;
      const finishCounter = next.finishCounter + 1;
      next = {
        ...next,
        finishCounter,
        runners: {
          ...next.runners,
          [message.gate]: {
            ...cur,
            finished: true,
            finishSeq: finishCounter,
            curOrderAtFinish: message.curOrder ?? null,
          },
        },
      };
      if (next.status === "RUNNING") next = { ...next, status: "FINISHING" };
      return log(next, { kind: "runner_finished", atMs: receivedAtMs, gate: message.gate });
    }

    case "race_ended": {
      if (message.raceKey !== next.raceKey) return next;
      next = {
        ...next,
        reportedFinishOrder: message.finishOrder ?? null,
        status: "COMPLETED",
      };
      return log(next, { kind: "race_completed", atMs: receivedAtMs });
    }
  }
}

export function applyEvent(state: RaceSessionState, event: EngineEvent): RaceSessionState {
  switch (event.type) {
    case "telemetry":
      return handleTelemetry(state, event.message, event.receivedAtMs);

    case "bridge_lost": {
      if (state.status === "WAITING_FOR_GAME") return state;
      return log({ ...state, status: "DISCONNECTED" }, { kind: "bridge_lost", atMs: event.atMs });
    }

    case "tick": {
      if (state.lastMessageAtMs === null || state.stale) return state;
      if (!ACTIVE.includes(state.status)) return state;
      if (event.nowMs - state.lastMessageAtMs > event.staleAfterMs) {
        return log({ ...state, stale: true }, { kind: "telemetry_stale", atMs: event.nowMs });
      }
      return state;
    }

    case "operator_confirm_mapping": {
      if (state.status !== "MAPPING_REQUIRED") return state;
      return log(
        { ...state, mappingConfirmed: true, status: "READY" },
        { kind: "mapping_confirmed", atMs: event.atMs },
      );
    }

    case "operator_start_monitoring":
      return state; // monitoring begins when READY; kept for the operator workflow/UI

    case "operator_mark_countdown": {
      if (state.status !== "READY") return state;
      return { ...state, status: "COUNTDOWN" };
    }

    case "operator_invalidate": {
      return log(
        { ...state, status: "INVALID" },
        { kind: "race_invalidated", atMs: event.atMs, detail: event.reason },
      );
    }

    case "operator_reset":
      // Session reset only clears the live session. Historical results live in the database.
      return initialState();
  }
}
