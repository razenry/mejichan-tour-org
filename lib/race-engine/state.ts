import type {
  RaceDetectedSchema,
  RoomParticipant,
  RoomSnapshot,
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
  | "room_detected"
  | "room_changed"
  | "room_participant_joined"
  | "room_participant_left"
  | "room_roster_changed"
  | "spectator_detected"
  | "room_confirmed"
  | "room_cancelled"
  | "room_disconnected"
  | "race_roster_locked"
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

export type RoomConfirmationStatus = "PENDING_CONFIRMATION" | "CONFIRMED" | "CANCELLED";

export interface DetectedRoomState {
  roomId: string;
  roomName: string | null;
  hostViewerId: number | null;
  raceInstanceId: number | null;
  season: number | null;
  weather: number | null;
  groundCondition: number | null;
  entryNum: number | null;
  currentEntryNum: number | null;
  isAllowWatching: boolean | null;
  roomStatus: number | null;
  localViewerId: number | null;
  localJoinType: number | null;
  isLocalSpectator: boolean;
  participants: RoomParticipant[];
  detectedAtMs: number;
  updatedAtMs: number;
  confirmationStatus: RoomConfirmationStatus;
  associatedMatchId: string | null;
  confirmedBy: string | null;
  confirmedAtMs: number | null;
  /** Once a race starts/is detected, the race roster snapshot is frozen. */
  rosterLocked: boolean;
  lockedRoster: RoomParticipant[] | null;
  rosterLockedAtMs: number | null;
}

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
  finishOrder: number | null;
  usedSkillIds: number[];
}

export interface RaceSessionState {
  status: RaceStatus;
  /** True when ANY message came from a simulator. Must be shown in the UI. */
  simulated: boolean;
  source: TelemetrySource | null;
  sessionId: string | null;
  /** Detected Room Match + Spectator state (strictly requires operator confirmation before publish). */
  room: DetectedRoomState | null;
  /** IL2CPP fields the plugin honestly reported as unavailable on this build. */
  unavailableFields: string[];
  raceKey: string | null;
  courseDistance: number | null;
  runners: Record<number, RunnerState>;
  mappingConfirmed: boolean;
  lastSeq: number;
  lastMessageAtMs: number | null;
  stale: boolean;
  finishCounter: number;
  /** Game-provided order, if any. Always needs operator confirmation before becoming official. */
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
    room: null,
    unavailableFields: [],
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
  | { type: "operator_confirm_room"; atMs: number; matchId: string; actor: string }
  | { type: "operator_cancel_room"; atMs: number; actor: string }
  | { type: "operator_reassign_room"; atMs: number; matchId: string; actor: string }
  | { type: "operator_retry_room_detection"; atMs: number }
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

function cloneParticipants(list: RoomParticipant[]): RoomParticipant[] {
  return list.map((p) => ({
    ...p,
    trainedCharas: p.trainedCharas.map((tc) => ({ ...tc })),
  }));
}

function toDetectedRoom(
  snap: RoomSnapshot,
  nowMs: number,
  prev: DetectedRoomState | null,
): DetectedRoomState {
  const sameRoom = prev !== null && prev.roomId === snap.roomId;
  return {
    roomId: snap.roomId,
    roomName: snap.roomName ?? null,
    hostViewerId: snap.hostViewerId ?? null,
    raceInstanceId: snap.raceInstanceId ?? null,
    season: snap.season ?? null,
    weather: snap.weather ?? null,
    groundCondition: snap.groundCondition ?? null,
    entryNum: snap.entryNum ?? null,
    currentEntryNum: snap.currentEntryNum ?? null,
    isAllowWatching: snap.isAllowWatching ?? null,
    roomStatus: snap.status ?? null,
    localViewerId: snap.localViewerId ?? null,
    localJoinType: snap.localJoinType ?? null,
    isLocalSpectator: snap.isLocalSpectator,
    participants: cloneParticipants(snap.participants),
    detectedAtMs: sameRoom ? prev.detectedAtMs : nowMs,
    updatedAtMs: nowMs,
    // Guardrail: a different roomId ALWAYS resets confirmation so we never attach to the wrong match.
    confirmationStatus: sameRoom ? prev.confirmationStatus : "PENDING_CONFIRMATION",
    associatedMatchId: sameRoom ? prev.associatedMatchId : null,
    confirmedBy: sameRoom ? prev.confirmedBy : null,
    confirmedAtMs: sameRoom ? prev.confirmedAtMs : null,
    rosterLocked: sameRoom ? prev.rosterLocked : false,
    lockedRoster: sameRoom ? prev.lockedRoster : null,
    rosterLockedAtMs: sameRoom ? prev.rosterLockedAtMs : null,
  };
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
      finishOrder: null,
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
      next = { ...next, unavailableFields: [...message.unavailableFields] };
      if (next.status === "WAITING_FOR_GAME") {
        next = log({ ...next, status: "GAME_CONNECTED" }, { kind: "bridge_connected", atMs: receivedAtMs });
      }
      return next;
    }

    case "room_detected": {
      if (next.status === "WAITING_FOR_GAME") {
        next = log({ ...next, status: "GAME_CONNECTED" }, { kind: "bridge_connected", atMs: receivedAtMs });
      }
      const prevRoom = next.room;
      const changed = prevRoom !== null && prevRoom.roomId !== message.room.roomId;
      const room = toDetectedRoom(message.room, receivedAtMs, prevRoom);
      next = { ...next, room };
      next = log(next, {
        kind: changed ? "room_changed" : "room_detected",
        atMs: receivedAtMs,
        detail: `Room #${room.roomId} (${room.participants.length} users)`,
      });
      if (room.isLocalSpectator) {
        next = log(next, {
          kind: "spectator_detected",
          atMs: receivedAtMs,
          detail: `Room #${room.roomId} (joinType=${room.localJoinType ?? "unknown"})`,
        });
      }
      return next;
    }

    case "room_updated": {
      if (next.status === "WAITING_FOR_GAME") {
        next = log({ ...next, status: "GAME_CONNECTED" }, { kind: "bridge_connected", atMs: receivedAtMs });
      }
      const prevRoom = next.room;
      const room = toDetectedRoom(message.room, receivedAtMs, prevRoom);
      next = { ...next, room };

      if (!prevRoom || prevRoom.roomId !== room.roomId) {
        next = log(next, {
          kind: prevRoom ? "room_changed" : "room_detected",
          atMs: receivedAtMs,
          detail: `Room #${room.roomId} (${room.participants.length} users)`,
        });
      } else {
        const prevByViewer = new Map(prevRoom.participants.map((p) => [p.viewerId, p]));
        const nextByViewer = new Map(room.participants.map((p) => [p.viewerId, p]));

        for (const p of room.participants) {
          if (!prevByViewer.has(p.viewerId)) {
            next = log(next, {
              kind: "room_participant_joined",
              atMs: receivedAtMs,
              detail: p.name,
            });
          } else {
            const old = prevByViewer.get(p.viewerId)!;
            if (JSON.stringify(old.trainedCharas) !== JSON.stringify(p.trainedCharas)) {
              next = log(next, {
                kind: "room_roster_changed",
                atMs: receivedAtMs,
                detail: `${p.name} updated Uma roster`,
              });
            }
          }
        }
        for (const old of prevRoom.participants) {
          if (!nextByViewer.has(old.viewerId)) {
            next = log(next, {
              kind: "room_participant_left",
              atMs: receivedAtMs,
              detail: old.name,
            });
          }
        }
      }

      if (room.isLocalSpectator && (!prevRoom || !prevRoom.isLocalSpectator)) {
        next = log(next, {
          kind: "spectator_detected",
          atMs: receivedAtMs,
          detail: `Room #${room.roomId}`,
        });
      }
      return next;
    }

    case "room_left": {
      if (!next.room || next.room.roomId !== message.roomId) return next;
      // Do not wipe a locked race roster mid-race; only clear room once race is not active.
      if (ACTIVE.includes(next.status) && next.room.rosterLocked) {
        return log(next, {
          kind: "room_disconnected",
          atMs: receivedAtMs,
          detail: `Room #${message.roomId} left during active race (locked roster preserved)`,
        });
      }
      next = { ...next, room: null };
      return log(next, {
        kind: "room_disconnected",
        atMs: receivedAtMs,
        detail: `Room #${message.roomId}`,
      });
    }

    case "race_detected": {
      // Ignore re-announcements of the race already being tracked.
      if (next.raceKey === message.raceKey && next.status !== "GAME_CONNECTED") return next;
      // Preserve immutable race roster snapshot once race begins.
      let room = next.room;
      let lockedJustNow = false;
      if (room && !room.rosterLocked) {
        room = {
          ...room,
          rosterLocked: true,
          lockedRoster: cloneParticipants(room.participants),
          rosterLockedAtMs: receivedAtMs,
        };
        lockedJustNow = true;
      }
      // Mapping gate -> participant is always confirmed explicitly by the operator,
      // because game identity (gate/name) is not a stable key across races.
      next = {
        ...next,
        room,
        raceKey: message.raceKey,
        courseDistance: message.courseDistance ?? null,
        runners: runnersFrom(message),
        mappingConfirmed: false,
        finishCounter: 0,
        reportedFinishOrder: null,
        status: "MAPPING_REQUIRED",
      };
      if (lockedJustNow) {
        next = log(next, {
          kind: "race_roster_locked",
          atMs: receivedAtMs,
          detail: `Locked ${room!.lockedRoster?.length ?? 0} participants from Room #${room!.roomId}`,
        });
      }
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
        runners[f.gate] = {
          ...cur,
          frame: { ...cur.frame, ...f },
          finishOrder: f.finishOrder ?? cur.finishOrder,
        };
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
            finishOrder: message.finishOrder ?? cur.finishOrder,
          },
        },
      };
      if (next.status === "RUNNING") next = { ...next, status: "FINISHING" };
      return log(next, { kind: "runner_finished", atMs: receivedAtMs, gate: message.gate });
    }

    case "race_ended": {
      if (message.raceKey !== next.raceKey) return next;
      let reportedFinishOrder: number[] | null = message.finishOrder ?? null;
      if (!reportedFinishOrder) {
        const allRunners = Object.values(next.runners);
        const withFinishOrder = allRunners.filter(
          (r) => typeof r.finishOrder === "number" && r.finishOrder >= 1,
        );
        if (allRunners.length > 0 && withFinishOrder.length === allRunners.length) {
          const uniqueRanks = new Set(withFinishOrder.map((r) => r.finishOrder!));
          if (uniqueRanks.size === allRunners.length) {
            reportedFinishOrder = withFinishOrder
              .slice()
              .sort((a, b) => a.finishOrder! - b.finishOrder!)
              .map((r) => r.identity.gate);
          }
        }
      }
      next = {
        ...next,
        reportedFinishOrder,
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

    case "operator_confirm_room": {
      if (!state.room) return state;
      const room: DetectedRoomState = {
        ...state.room,
        confirmationStatus: "CONFIRMED",
        associatedMatchId: event.matchId,
        confirmedBy: event.actor,
        confirmedAtMs: event.atMs,
      };
      return log(
        { ...state, room },
        {
          kind: "room_confirmed",
          atMs: event.atMs,
          detail: `Room #${room.roomId} confirmed for match ${event.matchId}`,
        },
      );
    }

    case "operator_cancel_room": {
      if (!state.room) return state;
      const room: DetectedRoomState = {
        ...state.room,
        confirmationStatus: "CANCELLED",
        associatedMatchId: null,
        confirmedBy: null,
        confirmedAtMs: null,
      };
      return log(
        { ...state, room },
        { kind: "room_cancelled", atMs: event.atMs, detail: `Room #${room.roomId} cancelled by ${event.actor}` },
      );
    }

    case "operator_reassign_room": {
      if (!state.room) return state;
      const room: DetectedRoomState = {
        ...state.room,
        confirmationStatus: "CONFIRMED",
        associatedMatchId: event.matchId,
        confirmedBy: event.actor,
        confirmedAtMs: event.atMs,
      };
      return log(
        { ...state, room },
        {
          kind: "room_confirmed",
          atMs: event.atMs,
          detail: `Room #${room.roomId} reassigned to match ${event.matchId}`,
        },
      );
    }

    case "operator_retry_room_detection": {
      return { ...state, room: null };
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
