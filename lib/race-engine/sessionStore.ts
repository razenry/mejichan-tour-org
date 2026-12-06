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
import type { TelemetryMessage } from "@/lib/telemetry/schema";

const FRAME_BROADCAST_INTERVAL_MS = 150;
export const DEFAULT_STALE_AFTER_MS = 5000;

interface TournamentRuntime {
  state: RaceSessionState;
  dbSessionId: string | null;
  dbRoomSessionId: string | null;
  matchId: string | null;
  lastFrameBroadcastAtMs: number;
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
    rt.matchId = matchId;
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

    if (shouldPersist) {
      await this.persistTransition(tournamentId, rt, prevState, nextState, newEvents);
    }

    const nowMs = Date.now();
    const isFrame = event.type === "telemetry" && event.message.type === "frame";
    const statusChanged = prevState.status !== nextState.status || prevState.stale !== nextState.stale;
    const roomChanged =
      prevState.room?.roomId !== nextState.room?.roomId ||
      prevState.room?.updatedAtMs !== nextState.room?.updatedAtMs ||
      prevState.room?.confirmationStatus !== nextState.room?.confirmationStatus ||
      prevState.room?.rosterLocked !== nextState.room?.rosterLocked;
    const hasMeaningfulEvent = newEvents.some(
      (e) => e.kind !== "duplicate_ignored" && e.kind !== "out_of_order_ignored",
    );

    if (roomChanged) {
      realtimeHub.broadcast(tournamentId, "room_state_updated", {
        room: nextState.room,
        events: newEvents,
      });
    }

    if (statusChanged || hasMeaningfulEvent) {
      realtimeHub.broadcast(tournamentId, "race_state_updated", {
        status: nextState.status,
        stale: nextState.stale,
        simulated: nextState.simulated,
        raceKey: nextState.raceKey,
        room: nextState.room,
        standings: liveStandings(nextState),
        events: newEvents,
      });
      rt.lastFrameBroadcastAtMs = nowMs;
    } else if (isFrame && nowMs - rt.lastFrameBroadcastAtMs >= FRAME_BROADCAST_INTERVAL_MS) {
      realtimeHub.broadcast(tournamentId, "race_frame", {
        status: nextState.status,
        courseDistance: nextState.courseDistance,
        standings: liveStandings(nextState),
        runners: Object.values(nextState.runners).map((r) => ({
          gate: r.identity.gate,
          charaName: r.identity.charaName,
          trainerName: r.identity.trainerName ?? null,
          charaId: r.identity.charaId ?? null,
          curOrder: r.frame?.curOrder ?? null,
          distance: r.frame?.distance ?? null,
          phase: r.frame?.phase ?? null,
          finished: r.finished,
          finishOrder: r.finishOrder,
        })),
        lastMessageAtMs: nextState.lastMessageAtMs,
      });
      rt.lastFrameBroadcastAtMs = nowMs;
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
  const standings = liveStandings(state);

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
  if (expectedGates.length === 0) {
    expectedGates = Object.keys(state.runners).map(Number);
  }

  const provisional =
    expectedGates.length > 0 && (state.status === "FINISHING" || state.status === "COMPLETED")
      ? computeProvisionalPlacement(state, expectedGates)
      : null;

  return { state, standings, provisional, mappings };
}
