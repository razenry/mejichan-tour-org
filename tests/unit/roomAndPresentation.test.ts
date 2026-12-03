import { describe, expect, it } from "vitest";
import { parseTelemetry, TELEMETRY_SCHEMA_VERSION, type RoomSnapshot } from "@/lib/telemetry/schema";
import { applyEvent, initialState } from "@/lib/race-engine/state";
import {
  checkBigThreeRosterMismatch,
  deriveOperatorWorkflow,
  type PreRaceBigThreeState,
} from "@/lib/race-engine/presentation";
import { confirmResult, normalizeScoringRules, pointsFor } from "@/lib/race-engine/results";

const source = { kind: "hachimi-plugin" as const, version: "mejichan-0.1.0", simulated: false };

function makeRoom(overrides: Partial<RoomSnapshot> = {}): RoomSnapshot {
  return {
    roomId: "884210",
    roomName: "Derby Finals Room",
    hostViewerId: 100001,
    raceInstanceId: 10101,
    season: 1,
    weather: 1,
    groundCondition: 1,
    entryNum: 18,
    currentEntryNum: 2,
    isAllowWatching: true,
    status: 1,
    localViewerId: 999001,
    localJoinType: 2,
    isLocalSpectator: true,
    participants: [
      {
        viewerId: 100001,
        name: "Trainer Alpha",
        leaderCharaId: 1001,
        leaderCharaDressId: 100101,
        joinType: 1,
        isSpectator: false,
        trainedCharas: [
          { trainedCharaId: 501, cardId: 100101, name: "Special Week", rankScore: 18500 },
        ],
      },
      {
        viewerId: 100002,
        name: "Trainer Beta",
        leaderCharaId: 1002,
        leaderCharaDressId: 100201,
        joinType: 1,
        isSpectator: false,
        trainedCharas: [
          { trainedCharaId: 502, cardId: 100201, name: "Silence Suzuka", rankScore: 19100 },
        ],
      },
      {
        viewerId: 999001,
        name: "BroadcastCam",
        joinType: 2,
        isSpectator: true,
        trainedCharas: [],
      },
    ],
    ...overrides,
  };
}

describe("Mejichan Room Detection, Hybrid Spectator & Roster Locking", () => {
  it("parses room_detected, room_updated, room_left and HorseData finishOrder", () => {
    const parsed = parseTelemetry({
      schemaVersion: TELEMETRY_SCHEMA_VERSION,
      source,
      sessionId: "mejichan-1",
      seq: 1,
      sentAtMs: 1000,
      type: "room_detected",
      room: makeRoom(),
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.message.type).toBe("room_detected");
    }

    const fin = parseTelemetry({
      schemaVersion: TELEMETRY_SCHEMA_VERSION,
      source,
      sessionId: "mejichan-1",
      seq: 2,
      sentAtMs: 2000,
      type: "runner_finished",
      raceKey: "r1",
      gate: 3,
      curOrder: 1,
      finishOrder: 1,
    });
    expect(fin.ok).toBe(true);
  });

  it("detects spectator room as PENDING_CONFIRMATION and never auto-associates", () => {
    let st = initialState();
    st = applyEvent(st, {
      type: "telemetry",
      receivedAtMs: 1000,
      message: {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source,
        sessionId: "m-1",
        seq: 1,
        sentAtMs: 1000,
        type: "room_detected",
        room: makeRoom(),
      },
    });

    expect(st.status).toBe("GAME_CONNECTED");
    expect(st.room?.roomId).toBe("884210");
    expect(st.room?.isLocalSpectator).toBe(true);
    expect(st.room?.confirmationStatus).toBe("PENDING_CONFIRMATION");
    expect(st.room?.associatedMatchId).toBeNull();
    expect(st.timeline.some((e) => e.kind === "spectator_detected")).toBe(true);

    const wf = deriveOperatorWorkflow({
      gameState: st,
      presentationMode: "idle",
      hasOfficialResult: false,
      hasPreRaceBigThree: false,
    });
    expect(wf.stage).toBe("SPECTATOR_CONFIRMATION");
    expect(wf.spectatorConfirmationRequired).toBe(true);
    expect(wf.canPublishLobby).toBe(false);
  });

  it("tracks live participant join/leave before race and locks roster snapshot on race start", () => {
    let st = initialState();
    st = applyEvent(st, {
      type: "telemetry",
      receivedAtMs: 1000,
      message: {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source,
        sessionId: "m-1",
        seq: 1,
        sentAtMs: 1000,
        type: "room_detected",
        room: makeRoom(),
      },
    });

    st = applyEvent(st, {
      type: "operator_confirm_room",
      atMs: 1100,
      matchId: "match-1",
      actor: "op",
    });
    expect(st.room?.confirmationStatus).toBe("CONFIRMED");
    expect(st.room?.associatedMatchId).toBe("match-1");

    // Third racer joins before race
    const withThird = makeRoom({
      currentEntryNum: 3,
      participants: [
        ...makeRoom().participants,
        {
          viewerId: 100003,
          name: "Trainer Gamma",
          joinType: 1,
          isSpectator: false,
          trainedCharas: [{ trainedCharaId: 503, cardId: 100301, name: "Tokai Teio" }],
        },
      ],
    });
    st = applyEvent(st, {
      type: "telemetry",
      receivedAtMs: 1500,
      message: {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source,
        sessionId: "m-1",
        seq: 2,
        sentAtMs: 1500,
        type: "room_updated",
        room: withThird,
      },
    });
    expect(st.room?.participants).toHaveLength(4);
    expect(st.timeline.some((e) => e.kind === "room_participant_joined")).toBe(true);

    // Race detected -> roster MUST lock immediately
    st = applyEvent(st, {
      type: "telemetry",
      receivedAtMs: 2000,
      message: {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source,
        sessionId: "m-1",
        seq: 3,
        sentAtMs: 2000,
        type: "race_detected",
        raceKey: "r-1",
        roomId: "884210",
        courseDistance: 2400,
        runners: [
          { gate: 1, charaName: "Special Week", trainerName: "Trainer Alpha", viewerId: 100001 },
          { gate: 2, charaName: "Silence Suzuka", trainerName: "Trainer Beta", viewerId: 100002 },
          { gate: 3, charaName: "Tokai Teio", trainerName: "Trainer Gamma", viewerId: 100003 },
        ],
      },
    });
    expect(st.room?.rosterLocked).toBe(true);
    expect(st.room?.lockedRoster).toHaveLength(4);

    // Subsequent lobby leave MUST NOT overwrite lockedRoster
    const afterLeave = makeRoom({ participants: [makeRoom().participants[0]] });
    st = applyEvent(st, {
      type: "telemetry",
      receivedAtMs: 2500,
      message: {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source,
        sessionId: "m-1",
        seq: 4,
        sentAtMs: 2500,
        type: "room_updated",
        room: afterLeave,
      },
    });
    expect(st.room?.lockedRoster).toHaveLength(4);
    expect(st.room?.participants).toHaveLength(1);
  });

  it("resets confirmation when a different roomId is detected so rooms never bind to the wrong match", () => {
    let st = initialState();
    st = applyEvent(st, {
      type: "telemetry",
      receivedAtMs: 1000,
      message: {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source,
        sessionId: "m-1",
        seq: 1,
        sentAtMs: 1000,
        type: "room_detected",
        room: makeRoom({ roomId: "ROOM-A" }),
      },
    });
    st = applyEvent(st, {
      type: "operator_confirm_room",
      atMs: 1200,
      matchId: "match-1",
      actor: "op",
    });
    expect(st.room?.confirmationStatus).toBe("CONFIRMED");

    st = applyEvent(st, {
      type: "telemetry",
      receivedAtMs: 2000,
      message: {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source,
        sessionId: "m-1",
        seq: 2,
        sentAtMs: 2000,
        type: "room_detected",
        room: makeRoom({ roomId: "ROOM-B" }),
      },
    });
    expect(st.room?.roomId).toBe("ROOM-B");
    expect(st.room?.confirmationStatus).toBe("PENDING_CONFIRMATION");
    expect(st.room?.associatedMatchId).toBeNull();
    expect(st.timeline.some((e) => e.kind === "room_changed")).toBe(true);
  });

  it("derives reportedFinishOrder from HorseData.FinishOrder when race_ended omits explicit array", () => {
    let st = initialState();
    st = applyEvent(st, {
      type: "telemetry",
      receivedAtMs: 100,
      message: {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source,
        sessionId: "m-2",
        seq: 1,
        sentAtMs: 100,
        type: "race_detected",
        raceKey: "r-finish",
        runners: [
          { gate: 1, charaName: "Special Week" },
          { gate: 2, charaName: "Silence Suzuka" },
        ],
      },
    });
    st = applyEvent(st, { type: "operator_confirm_mapping", atMs: 150 });
    st = applyEvent(st, {
      type: "telemetry",
      receivedAtMs: 200,
      message: {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source,
        sessionId: "m-2",
        seq: 2,
        sentAtMs: 200,
        type: "runner_finished",
        raceKey: "r-finish",
        gate: 2,
        curOrder: 1,
        finishOrder: 1,
      },
    });
    st = applyEvent(st, {
      type: "telemetry",
      receivedAtMs: 250,
      message: {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source,
        sessionId: "m-2",
        seq: 3,
        sentAtMs: 250,
        type: "runner_finished",
        raceKey: "r-finish",
        gate: 1,
        curOrder: 2,
        finishOrder: 2,
      },
    });
    st = applyEvent(st, {
      type: "telemetry",
      receivedAtMs: 300,
      message: {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source,
        sessionId: "m-2",
        seq: 4,
        sentAtMs: 300,
        type: "race_ended",
        raceKey: "r-finish",
      },
    });
    expect(st.reportedFinishOrder).toEqual([2, 1]);
  });

  it("detects Pre-Race Big Three roster mismatches and snapshots scoring rules per official result", () => {
    const pre: PreRaceBigThreeState = {
      matchId: "m1",
      roomId: "884210",
      selectionMethod: "manual",
      selectedAt: new Date().toISOString(),
      confirmedBy: "op",
      entries: [
        {
          slot: 1,
          id: "1",
          charaName: "Special Week",
          trainerName: "Trainer Alpha",
          source: "room_roster",
          viewerId: 100001,
        },
        {
          slot: 2,
          id: "2",
          charaName: "Gold Ship",
          trainerName: "Ghost Trainer",
          source: "room_roster",
          viewerId: 555555,
        },
      ],
    };
    const mismatches = checkBigThreeRosterMismatch(pre, [100001, 100002], ["Special Week", "Silence Suzuka"]);
    expect(mismatches).toHaveLength(1);
    expect(mismatches[0]).toContain("Gold Ship");

    // Scoring rules v1 (custom 18-runner support + 0 points + DNF/DQ)
    const rulesV1 = normalizeScoringRules({
      version: 1,
      pointsByRank: [15, 10, 5, 0],
      defaultPoints: 0,
      dnfPoints: 0,
      dqPoints: 0,
    });
    expect(pointsFor(4, rulesV1)).toBe(0);
    expect(pointsFor(1, rulesV1, "dnf")).toBe(0);

    const resM1 = confirmResult({
      matchId: "m1",
      order: ["p1", "p2", "p3"],
      expectedParticipantIds: ["p1", "p2", "p3"],
      origin: "manual",
      actor: "op",
      atMs: 1000,
      rules: rulesV1,
    });
    expect(resM1.ok).toBe(true);
    if (resM1.ok) {
      expect(resM1.value.placements[0].points).toBe(15);
      expect(resM1.value.appliedScoringSnapshot?.version).toBe(1);
    }
  });
});
