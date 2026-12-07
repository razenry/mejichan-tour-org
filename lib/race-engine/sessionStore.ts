import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { realtimeHub } from "@/lib/events";
import {
  applyEvent,
  initialState,
  liveStandings,
  type EngineEvent,
  type RaceSessionState,
} from "@/lib/race-engine/state";
import {
  computeProvisionalPlacement,
  type ProvisionalResult,
} from "@/lib/race-engine/placement";
import {
  deriveRunnerStatuses,
  RANK_DELTA_TTL_MS,
  SKILL_EFFECT_TTL_MS,
  type RunnerStatusEffect,
} from "@/lib/race-engine/status";
import type { TelemetryMessage } from "@/lib/telemetry/schema";

const FRAME_BROADCAST_INTERVAL_MS = 50;
export const DEFAULT_STALE_AFTER_MS = 5000;

const LIFECYCLE_EVENT_KINDS = new Set([
  "bridge_connected",
  "bridge_lost",
  "room_detected",
  "room_changed",
  "room_confirmed",
  "room_cancelled",
  "room_disconnected",
  "race_roster_locked",
  "race_detected",
  "mapping_confirmed",
  "race_started",
  "runner_finished",
  "race_completed",
  "race_invalidated",
  "telemetry_stale",
  "telemetry_recovered",
]);

export interface SerializedLiveRunner {
  gate: number;
  charaName: string;
  trainerName: string | null;
  charaId: number | null;
  cardId: number | null;
  trainedCharaId: number | null;
  viewerId: number | null;
  curOrder: number | null;
  rawCurOrder: number | null;
  distance: number | null;
  speed: number | null;
  accel: number | null;
  hp: number | null;
  maxHp: number | null;
  phase: string | null;
  finished: boolean;
  finishOrder: number | null;
  isAccelerating: boolean;
  statuses: RunnerStatusEffect[];
  recentSkill: { skillId: number; skillName?: string; effectCategory?: string } | null;
  rankDelta: number;
  rankChangedAtMs: number | null;
  lastFrameSeq: number | null;
  lastFrameAtMs: number | null;
}

export interface SerializedLiveRacePayload {
  status: RaceSessionState["status"];
  simulated: boolean;
  stale: boolean;
  raceKey: string | null;
  courseDistance: number | null;
  lastSeq: number;
  lastMessageAtMs: number | null;
  lastMessageSentAtMs: number | null;
  sourceKind: string | null;
  standings: ReturnType<typeof liveStandings>;
  runners: SerializedLiveRunner[];
}

export function serializeLiveRacePayload(
  state: RaceSessionState,
  nowMs = Date.now(),
): SerializedLiveRacePayload {
  return {
    status: state.status,
    simulated: state.simulated,
    stale: state.stale,
    raceKey: state.raceKey,
    courseDistance: state.courseDistance,
    lastSeq: state.lastSeq,
    lastMessageAtMs: state.lastMessageAtMs,
    lastMessageSentAtMs: state.lastMessageSentAtMs,
    sourceKind: state.source?.kind ?? null,
    standings: liveStandings(state),
    runners: Object.values(state.runners).map((r) => {
      const effectiveRankDelta =
        !r.finished &&
        r.rankDelta !== 0 &&
        r.rankChangedAtMs != null &&
        nowMs - r.rankChangedAtMs <= RANK_DELTA_TTL_MS
          ? r.rankDelta
          : 0;

      const statuses = deriveRunnerStatuses(
        {
          frame: r.frame,
          prevFrame: r.prevFrame,
          finished: r.finished,
          activeSkills: r.activeSkills,
          rankDelta: effectiveRankDelta,
          rankChangedAtMs: r.rankChangedAtMs,
        },
        nowMs,
      );
      const isAccelerating = statuses.some((s) => s.kind === "acceleration");
      const latestActiveSkill =
        r.activeSkills.length > 0
          ? r.activeSkills.filter((sk) => nowMs - sk.activatedAtMs <= SKILL_EFFECT_TTL_MS).at(-1) ?? null
          : null;

      return {
        gate: r.identity.gate,
        charaName: r.identity.charaName,
        trainerName: r.identity.trainerName ?? null,
        charaId: r.identity.charaId ?? null,
        cardId: r.identity.cardId ?? null,
        trainedCharaId: r.identity.trainedCharaId ?? null,
        viewerId: r.identity.viewerId ?? null,
        curOrder: r.frame?.curOrder ?? null,
        rawCurOrder: r.frame?.rawCurOrder ?? null,
        distance: r.frame?.distance ?? null,
        speed: r.frame?.speed ?? null,
        accel: r.frame?.accel ?? null,
        hp: r.frame?.hp ?? null,
        maxHp: r.frame?.maxHp ?? null,
        phase: r.frame?.phase ?? null,
        finished: r.finished,
        finishOrder: r.finishOrder,
        isAccelerating,
        statuses,
        recentSkill: latestActiveSkill
          ? {
              skillId: latestActiveSkill.skillId,
              skillName: latestActiveSkill.skillName,
              effectCategory: latestActiveSkill.effectCategory,
            }
          : null,
        rankDelta: effectiveRankDelta,
        rankChangedAtMs: r.rankChangedAtMs,
        lastFrameSeq: r.lastFrameSeq,
        lastFrameAtMs: r.lastFrameAtMs,
      };
    }),
  };
}

interface TournamentRuntime {
  state: RaceSessionState;
  dbSessionId: string | null;
  dbRoomSessionId: string | null;
  matchId: string | null;
  lastFrameBroadcastAtMs: number;
  persistChain: Promise<void>;
}

class RaceSessionStore {
  private sessions = new Map<string, TournamentRuntime>();

  private getOrCreate(tournamentId: string): TournamentRuntime {
    let runtime = this.sessions.get(tournamentId);
    if (!runtime) {
      runtime = {
        state: initialState(),
        dbSessionId: null,
        dbRoomSessionId: null,
        matchId: null,
        lastFrameBroadcastAtMs: 0,
        persistChain: Promise.resolve(),
      };
      this.sessions.set(tournamentId, runtime);
    }
    return runtime;
  }

  getState(tournamentId: string): RaceSessionState {
    return this.getOrCreate(tournamentId).state;
  }

  getRuntimeMeta(tournamentId: string): { dbSessionId: string | null; matchId: string | null } {
    const rt = this.getOrCreate(tournamentId);
    return { dbSessionId: rt.dbSessionId, matchId: rt.matchId };
  }

  setMatchId(tournamentId: string, matchId: string | null) {
    const rt = this.getOrCreate(tournamentId);
    const changed = rt.matchId !== matchId;
    rt.matchId = matchId;
    // Prevent stale completed/invalid race telemetry from bleeding into a newly selected match.
    if (
      changed &&
      (rt.state.status === "COMPLETED" ||
        rt.state.status === "INVALID" ||
        rt.state.status === "MAPPING_REQUIRED")
    ) {
      rt.state = {
        ...rt.state,
        raceKey: null,
        courseDistance: null,
        runners: {},
        mappingConfirmed: false,
        finishCounter: 0,
        reportedFinishOrder: null,
        status: rt.state.lastMessageAtMs ? "GAME_CONNECTED" : "WAITING_FOR_GAME",
      };
      rt.dbSessionId = null;
      realtimeHub.broadcast(tournamentId, "race_state_updated", {
        ...serializeLiveRacePayload(rt.state, Date.now()),
        room: rt.state.room,
        events: [],
      });
    }
  }

  /**
   * Process a validated telemetry message or operator/timer event:
   *  - Advances deterministic state machine.
   *  - Throttles high-frequency `frame` broadcasts to avoid flooding SSE clients.
   *  - Persists `RaceSession` and meaningful `RaceEvent` rows (never raw frames).
   */
  async dispatch(
    tournamentId: string,
    event: EngineEvent,
    options?: { matchId?: string | null; persist?: boolean },
  ): Promise<{
    state: RaceSessionState;
    dbSessionId: string | null;
    newEventsCount: number;
  }> {
    const rt = this.getOrCreate(tournamentId);
    if (options?.matchId !== undefined) {
      rt.matchId = options.matchId;
    }

    const prevState = rt.state;
    const prevTimelineLen = prevState.timeline.length;
    const nextState = applyEvent(prevState, event);
    rt.state = nextState;

    const newEvents = nextState.timeline.slice(prevTimelineLen);
    const shouldPersist = options?.persist !== false;

    const nowMs = Date.now();
    const isFrame = event.type === "telemetry" && event.message.type === "frame";
    const isSkill = event.type === "telemetry" && event.message.type === "skill_used";
    const statusChanged = prevState.status !== nextState.status || prevState.stale !== nextState.stale;
    const roomChanged =
      prevState.room?.roomId !== nextState.room?.roomId ||
      prevState.room?.updatedAtMs !== nextState.room?.updatedAtMs ||
      prevState.room?.confirmationStatus !== nextState.room?.confirmationStatus ||
      prevState.room?.rosterLocked !== nextState.room?.rosterLocked;
    const hasLifecycleEvent = newEvents.some((e) => LIFECYCLE_EVENT_KINDS.has(e.kind));
    const hasLiveDeltaEvent = newEvents.some(
      (e) => e.kind === "position_changed" || e.kind === "skill_used",
    );

    // 1. Broadcast SSE IMMEDIATELY from memory (zero DB wait!) so OBS updates in sub-second realtime.
    if (roomChanged) {
      realtimeHub.broadcast(tournamentId, "room_state_updated", {
        room: nextState.room,
        events: newEvents,
      });
    }

    if (statusChanged || hasLifecycleEvent) {
      const livePayload = serializeLiveRacePayload(nextState, nowMs);
      realtimeHub.broadcast(tournamentId, "race_state_updated", {
        ...livePayload,
        room: nextState.room,
        events: newEvents,
      });
      rt.lastFrameBroadcastAtMs = nowMs;
    } else if (
      hasLiveDeltaEvent ||
      isSkill ||
      (isFrame && nowMs - rt.lastFrameBroadcastAtMs >= FRAME_BROADCAST_INTERVAL_MS)
    ) {
      realtimeHub.broadcast(
        tournamentId,
        "race_frame",
        serializeLiveRacePayload(nextState, nowMs),
      );
      rt.lastFrameBroadcastAtMs = nowMs;
    }

    // 2. Persist meaningful transitions cleanly:
    //    - High-frequency mid-race frames/position_changed/skill_used NEVER block the HTTP response!
    //    - Structural/operator/lifecycle transitions persist via serialized per-tournament chain.
    if (shouldPersist && (statusChanged || roomChanged || hasLifecycleEvent || !rt.dbSessionId)) {
      const isOperatorAction = event.type !== "telemetry";
      const persistTask = () =>
        this.persistTransition(tournamentId, rt, prevState, nextState, newEvents).catch((err) => {
          console.error("[raceSessionStore] persistTransition warning:", err);
        });
      rt.persistChain = rt.persistChain.then(persistTask, persistTask);
      if (isOperatorAction) {
        await rt.persistChain;
      }
    }

    if (event.type === "operator_reset") {
      rt.dbSessionId = null;
      rt.dbRoomSessionId = null;
    }

    return {
      state: nextState,
      dbSessionId: rt.dbSessionId,
      newEventsCount: newEvents.length,
    };
  }

  async ingestTelemetry(
    tournamentId: string,
    message: TelemetryMessage,
    options?: { matchId?: string | null; persist?: boolean },
  ) {
    return this.dispatch(
      tournamentId,
      { type: "telemetry", message, receivedAtMs: Date.now() },
      options,
    );
  }

  async checkStale(tournamentId: string, staleAfterMs = DEFAULT_STALE_AFTER_MS) {
    return this.dispatch(tournamentId, {
      type: "tick",
      nowMs: Date.now(),
      staleAfterMs,
    });
  }

  /** Fast non-DB stale evaluation called on polling/API reads so stale state never lags. */
  evaluateStaleInMemory(tournamentId: string, staleAfterMs = DEFAULT_STALE_AFTER_MS): RaceSessionState {
    const rt = this.getOrCreate(tournamentId);
    const nowMs = Date.now();
    const nextState = applyEvent(rt.state, { type: "tick", nowMs, staleAfterMs });
    if (nextState !== rt.state) {
      rt.state = nextState;
      realtimeHub.broadcast(tournamentId, "race_state_updated", {
        ...serializeLiveRacePayload(nextState, nowMs),
        room: nextState.room,
        events: nextState.timeline.slice(-1),
      });
    }
    return rt.state;
  }

  private async persistTransition(
    tournamentId: string,
    rt: TournamentRuntime,
    prev: RaceSessionState,
    next: RaceSessionState,
    newEvents: RaceSessionState["timeline"],
  ) {
    // Only persist when a session is active or has transitioned meaningfully.
    if (next.status === "WAITING_FOR_GAME" && prev.status === "WAITING_FOR_GAME") return;

    const statusChanged = prev.status !== next.status;
    const meaningfulEvents = newEvents.filter(
      (e) => e.kind !== "duplicate_ignored" && e.kind !== "out_of_order_ignored",
    );

    // Each distinct raceKey gets its own RaceSession record so Match 2 never overwrites Match 1.
    if (prev.raceKey && next.raceKey && prev.raceKey !== next.raceKey) {
      rt.dbSessionId = null;
    }

    if (!rt.dbSessionId && next.sessionId) {
      const created = await prisma.raceSession.create({
        data: {
          tournamentId,
          matchId: rt.matchId,
          externalSessionId: next.sessionId,
          raceKey: next.raceKey,
          status: next.status,
          simulated: next.simulated,
          sourceKind: next.source?.kind ?? null,
          sourceVersion: next.source?.version ?? null,
          courseDistance: next.courseDistance !== null ? Math.round(next.courseDistance) : null,
          mappingConfirmed: next.mappingConfirmed,
          lastSeq: next.lastSeq,
          lastMessageAt: next.lastMessageAtMs ? new Date(next.lastMessageAtMs) : null,
        },
      });
      rt.dbSessionId = created.id;
    } else if (rt.dbSessionId && (statusChanged || meaningfulEvents.length > 0)) {
      await prisma.raceSession.update({
        where: { id: rt.dbSessionId },
        data: {
          matchId: rt.matchId,
          raceKey: next.raceKey,
          status: next.status,
          simulated: next.simulated,
          courseDistance: next.courseDistance !== null ? Math.round(next.courseDistance) : null,
          mappingConfirmed: next.mappingConfirmed,
          lastSeq: next.lastSeq,
          lastMessageAt: next.lastMessageAtMs ? new Date(next.lastMessageAtMs) : null,
          reportedFinishOrder: next.reportedFinishOrder
            ? (next.reportedFinishOrder as unknown as Prisma.InputJsonValue)
            : undefined,
          liveSnapshot: {
            standings: liveStandings(next),
            runnersCount: Object.keys(next.runners).length,
          } as unknown as Prisma.InputJsonValue,
          startedAt:
            prev.status !== "RUNNING" && next.status === "RUNNING" ? new Date() : undefined,
          completedAt:
            prev.status !== "COMPLETED" && next.status === "COMPLETED" ? new Date() : undefined,
          invalidatedAt:
            prev.status !== "INVALID" && next.status === "INVALID" ? new Date() : undefined,
        },
      });
    }

    if (rt.dbSessionId && meaningfulEvents.length > 0) {
      await prisma.raceEvent.createMany({
        data: meaningfulEvents.map((e) => ({
          raceSessionId: rt.dbSessionId!,
          kind: e.kind,
          gate: e.gate ?? null,
          detail: e.detail ?? null,
          occurredAt: new Date(e.atMs),
        })),
      });
    }

    // Persist RoomSession changes (automatic room detection, hybrid confirmation, locked roster)
    const roomChanged =
      prev.room?.roomId !== next.room?.roomId ||
      prev.room?.updatedAtMs !== next.room?.updatedAtMs ||
      prev.room?.confirmationStatus !== next.room?.confirmationStatus ||
      prev.room?.associatedMatchId !== next.room?.associatedMatchId ||
      prev.room?.rosterLocked !== next.room?.rosterLocked;

    if (roomChanged) {
      if (next.room) {
        const r = next.room;
        const roomData = {
          matchId: r.associatedMatchId,
          roomName: r.roomName,
          hostViewerId: r.hostViewerId !== null ? String(r.hostViewerId) : null,
          raceInstanceId: r.raceInstanceId,
          entryNum: r.entryNum,
          currentEntryNum: r.currentEntryNum,
          isAllowWatching: r.isAllowWatching,
          roomStatus: r.roomStatus,
          localViewerId: r.localViewerId !== null ? String(r.localViewerId) : null,
          localJoinType: r.localJoinType,
          spectatorDetected: r.isLocalSpectator,
          confirmationStatus: r.confirmationStatus,
          confirmedBy: r.confirmedBy,
          confirmedAt: r.confirmedAtMs ? new Date(r.confirmedAtMs) : null,
          rosterSnapshot: r.participants as unknown as Prisma.InputJsonValue,
          lockedRaceRoster: r.lockedRoster
            ? (r.lockedRoster as unknown as Prisma.InputJsonValue)
            : undefined,
          rosterLockedAt: r.rosterLockedAtMs ? new Date(r.rosterLockedAtMs) : null,
        };
        if (!rt.dbRoomSessionId || prev.room?.roomId !== r.roomId) {
          const createdRoom = await prisma.roomSession.create({
            data: {
              tournamentId,
              roomId: r.roomId,
              ...roomData,
            },
          });
          rt.dbRoomSessionId = createdRoom.id;
        } else {
          await prisma.roomSession.update({
            where: { id: rt.dbRoomSessionId },
            data: roomData,
          });
        }
      } else if (rt.dbRoomSessionId && prev.room) {
        await prisma.roomSession.update({
          where: { id: rt.dbRoomSessionId },
          data: { confirmationStatus: "DISCONNECTED" },
        });
        rt.dbRoomSessionId = null;
      }
    }
  }

  /** Reset in-memory state (useful for deterministic tests). */
  clear(tournamentId?: string) {
    if (tournamentId) {
      this.sessions.delete(tournamentId);
    } else {
      this.sessions.clear();
    }
  }
}

const globalForRaceStore = globalThis as unknown as {
  raceSessionStore: RaceSessionStore | undefined;
};

export const raceSessionStore =
  globalForRaceStore.raceSessionStore ?? new RaceSessionStore();

globalForRaceStore.raceSessionStore = raceSessionStore;

/**
 * Computes provisional placement for a tournament's active race using either:
 *  - confirmed GameIdentityMapping gates for the match, or
 *  - expected gates from MatchParticipant.gateNumber, or
 *  - all gates currently observed in telemetry.
 */
export async function getRaceSnapshot(tournamentId: string, matchId: string | null): Promise<{
  state: RaceSessionState;
  standings: ReturnType<typeof liveStandings>;
  provisional: ProvisionalResult | null;
  runtimeMatchId: string | null;
  belongsToRequestedMatch: boolean;
  mappings: Array<{
    gate: number;
    participantId: string;
    detectedCharaName: string;
    detectedTrainerName: string | null;
    confidence: string;
    confirmed: boolean;
  }>;
}> {
  const state = raceSessionStore.getState(tournamentId);
  const runtimeMatchId = raceSessionStore.getRuntimeMeta(tournamentId).matchId;
  const belongsToRequestedMatch = !matchId || !runtimeMatchId || runtimeMatchId === matchId;
  const standings = belongsToRequestedMatch ? liveStandings(state) : [];

  const mappings = matchId
    ? await prisma.gameIdentityMapping.findMany({
        where: { matchId },
        orderBy: { gate: "asc" },
        select: {
          gate: true,
          participantId: true,
          detectedCharaName: true,
          detectedTrainerName: true,
          confidence: true,
          confirmed: true,
        },
      })
    : [];

  let expectedGates: number[] = [];
  if (mappings.length > 0) {
    expectedGates = mappings.map((m) => m.gate);
  } else if (matchId) {
    const participants = await prisma.matchParticipant.findMany({
      where: { matchId, status: "active", gateNumber: { not: null } },
      select: { gateNumber: true },
    });
    expectedGates = participants
      .map((p) => p.gateNumber)
      .filter((g): g is number => typeof g === "number");
  }
  if (expectedGates.length === 0 && belongsToRequestedMatch) {
    expectedGates = Object.keys(state.runners).map(Number);
  }

  const provisional =
    belongsToRequestedMatch &&
    expectedGates.length > 0 &&
    (state.status === "FINISHING" || state.status === "COMPLETED")
      ? computeProvisionalPlacement(state, expectedGates)
      : null;

  return { state, standings, provisional, runtimeMatchId, belongsToRequestedMatch, mappings };
}
