import { describe, expect, it } from "vitest";
import { parseTelemetry, TELEMETRY_SCHEMA_VERSION, type RoomSnapshot } from "@/lib/telemetry/schema";
import { applyEvent, initialState } from "@/lib/race-engine/state";
import {
  checkBigThreeRosterMismatch,
  deriveOperatorWorkflow,
  type PreRaceBigThreeState,
} from "@/lib/race-engine/presentation";
import { confirmResult, normalizeScoringRules, pointsFor } from "@/lib/race-engine/results";
import { extractMatchParticipants } from "@/lib/overlayLayout";
import {
  decodeRoomGroundCondition,
  decodeRoomSeason,
  decodeRoomWeather,
  resolveUmaImageUrls,
} from "@/lib/umaImages";
import { resolveThemeTokens } from "@/lib/themes";
import {
  analyzeContenders,
  buildBigThreeOrder,
  computeTotalStats,
  decodeAptitudeGrade,
  resolveUmaRankGrade,
  sortUmaSkills,
} from "@/lib/umaAnalysis";
import type { OverlayData } from "@/lib/useOverlayRealtime";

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

describe("Unified Broadcast Dark Theme, Uma Artwork & Mejichan Overlay Roster Extraction", () => {
  it("defaults theme tokens to broadcast-dark matching LobbyOverlay", () => {
    const tokens = resolveThemeTokens(null, null);
    expect(tokens.id).toBe("broadcast-dark");
    expect(tokens.isDark).toBe(true);
    expect(tokens.background).toBe("#09080D");
    expect(tokens.surface).toBe("#12101A");
    expect(tokens.primary).toBe("#FACC15");
  });

  it("resolves GameTora standee & 256px portrait URLs with default costume fallback from cardId", () => {
    const xmasOguri = resolveUmaImageUrls({ cardId: 100602 });
    expect(xmasOguri.standeeUrl).toBe(
      "https://gametora.com/images/umamusume/characters/chara_stand_1006_100602.png",
    );
    expect(xmasOguri.portraitUrl).toBe(
      "https://media.gametora.com/umamusume/characters/portrait/trainee/256/100602.png",
    );
    expect(xmasOguri.standeeCandidates).toContain(
      "https://gametora.com/images/umamusume/characters/chara_stand_1006_100601.png",
    );
    expect(xmasOguri.portraitCandidates).toContain(
      "https://media.gametora.com/umamusume/characters/portrait/trainee/256/100601.png",
    );

    expect(decodeRoomSeason(1)).toBe("Spring");
    expect(decodeRoomWeather(2)).toBe("Cloudy");
    expect(decodeRoomGroundCondition(1)).toBe("Firm");
    expect(decodeRoomWeather(99)).toBeNull();
  });

  it("extracts confirmed Mejichan 3x3 room roster into teams, portraits, styles & stats", () => {
    const overlayData = {
      id: "ov-1",
      tournamentId: "t-1",
      currentMatchId: "m-1",
      overlayMode: "lobby",
      showRosterPanel: true,
      showEventHeader: true,
      showGateNumbers: true,
      focusedCharacterId: null,
      focusedPlayerId: null,
      updatedAt: new Date().toISOString(),
      tournament: {
        id: "t-1",
        name: "Live Telemetry Test Cup",
        day: "Day 1",
        status: "Live",
        teams: [],
      },
      currentMatch: {
        id: "m-1",
        matchNumber: 1,
        title: "Match 1",
        status: "Ready",
        raceType: "Medium",
        trackName: "Tokyo",
        distance: 2400,
        weather: "Sunny",
        trackCondition: "Firm",
        group: { id: "g-1", name: "Group A" },
        participants: [],
        matchTeams: [],
        memberUmas: [],
        matchResults: [],
      },
      confirmedRoom: {
        roomId: "17638433",
        roomName: "CM 23 Open",
        entryNum: 9,
        currentEntryNum: 9,
        isLocalSpectator: true,
        associatedMatchId: "m-1",
        rosterLocked: false,
        liveConnected: true,
        participants: [
          {
            viewerId: 1,
            name: "Pet",
            joinType: 1,
            isSpectator: false,
            trainedCharas: [
              {
                trainedCharaId: 101,
                cardId: 100602,
                name: "Oguri Cap",
                runningStyle: 2,
                speed: 1200,
                stamina: 900,
                power: 1100,
                guts: 600,
                wiz: 800,
                rankScore: 14300,
              },
              { trainedCharaId: 102, cardId: 102001, name: "Seiun Sky", runningStyle: 1, rankScore: 14100 },
              { trainedCharaId: 103, cardId: 106001, name: "Nice Nature", runningStyle: 3, rankScore: 13800 },
            ],
          },
          {
            viewerId: 2,
            name: "Tsyki ",
            joinType: 1,
            isSpectator: false,
            trainedCharas: [
              { trainedCharaId: 201, cardId: 106802, name: "Kitasan Black", runningStyle: 1, rankScore: 14500 },
            ],
          },
          {
            viewerId: 99,
            name: "Ojol X Banted",
            joinType: 2,
            isSpectator: true,
            trainedCharas: [],
          },
        ],
      },
      focusedCharacter: null,
      focusedPlayer: null,
    } as unknown as OverlayData;

    const { participants, teams } = extractMatchParticipants(overlayData);
    expect(teams).toHaveLength(2); // Spectator excluded!
    expect(participants).toHaveLength(4);
    expect(teams[0].teamName).toBe("Pet");
    expect(teams[1].teamName).toBe("Tsyki"); // Trailing space trimmed!
    expect(participants[0].uma?.characterName).toBe("Oguri Cap");
    expect(participants[0].uma?.avatarImg).toContain("portrait/trainee/256/100602.png");
    expect(participants[0].uma?.renderImg).toContain("chara_stand_1006_100602.png");
    expect(participants[0].runningStyle?.code).toBe("Pace");
    expect(participants[0].uma?.rankScore).toBe(14300);
    expect(participants[0].uma?.stats?.speed).toBe(1200);

    // Match-isolation guardrail: room bound to m-1 must NOT apply when viewing m-2
    const otherMatchData = {
      ...overlayData,
      currentMatch: { ...overlayData.currentMatch!, id: "m-2" },
    } as unknown as OverlayData;
    const otherResult = extractMatchParticipants(otherMatchData);
    expect(otherResult.participants).toHaveLength(0);
  });

  it("analyzes contenders by Rating/Stats, sorts Unique & Gold skills first, and orders Big Three #3 -> #1", () => {
    expect(decodeAptitudeGrade(8)?.grade).toBe("S");
    expect(decodeAptitudeGrade(7)?.grade).toBe("A");
    expect(decodeAptitudeGrade(1)?.grade).toBe("G");
    expect(resolveUmaRankGrade(24500, null)?.label).toBe("UF1");
    expect(resolveUmaRankGrade(14500, null)?.label).toBe("S");

    const sortedSkills = sortUmaSkills([
      { skillId: 200011, rarity: 1, tier: "normal", name: "Corner Recovery" },
      { skillId: 900011, rarity: 1, tier: "inherited", name: "Inherited Unique" },
      { skillId: 200012, rarity: 2, tier: "gold", name: "Swinging Maestro" },
      { skillId: 100011, rarity: 3, tier: "unique", name: "Shooting Star" },
      { skillId: 106801, rarity: 6, tier: "evolved", name: "Evolved Pace" },
    ]);
    expect(sortedSkills.map((s) => s.tier)).toEqual([
      "unique",
      "evolved",
      "gold",
      "inherited",
      "normal",
    ]);

    const pool = [
      {
        id: "u1",
        rankScore: 18500,
        stats: { speed: 1200, stamina: 900, power: 1000, guts: 500, wiz: 700 },
        skills: [{ skillId: 1, rarity: 1, tier: "normal" as const }],
      },
      {
        id: "u2",
        rankScore: 21200,
        stats: { speed: 1100, stamina: 850, power: 950, guts: 500, wiz: 750 },
        skills: [{ skillId: 2, rarity: 3, tier: "unique" as const }],
      },
      {
        id: "u3",
        rankScore: 19600,
        stats: { speed: 1400, stamina: 1200, power: 1300, guts: 800, wiz: 1000 },
        skills: [{ skillId: 3, rarity: 2, tier: "gold" as const }],
      },
    ];

    const byRating = analyzeContenders(pool, "rating");
    expect(byRating.map((r) => r.item.id)).toEqual(["u2", "u3", "u1"]);
    expect(computeTotalStats(pool[2].stats)).toBe(5700);

    const byStats = analyzeContenders(pool, "total_stats");
    expect(byStats.map((r) => r.item.id)).toEqual(["u3", "u1", "u2"]);

    const bigThreeSlots = byRating.slice(0, 3).map((r, idx) => ({
      slot: (idx + 1) as 1 | 2 | 3,
      id: r.item.id,
    }));
    expect(buildBigThreeOrder(bigThreeSlots).map((s) => s.slot)).toEqual([3, 2, 1]);
  });

  it("parses Mejichan room_detected payloads carrying trainedCharas aptitudes, skills, and rank", () => {
    const parsed = parseTelemetry({
      schemaVersion: TELEMETRY_SCHEMA_VERSION,
      source,
      sessionId: "mejichan-full",
      seq: 5,
      sentAtMs: 5000,
      type: "room_detected",
      room: makeRoom({
        participants: [
          {
            viewerId: 100001,
            name: "Trainer Alpha",
            joinType: 1,
            isSpectator: false,
            trainedCharas: [
              {
                trainedCharaId: 777,
                cardId: 106801,
                name: "Kitasan Black",
                runningStyle: 1,
                rankScore: 22400,
                rank: 24,
                speed: 1450,
                stamina: 1100,
                power: 1200,
                guts: 750,
                wiz: 980,
                aptitudes: {
                  turf: 8,
                  dirt: 2,
                  sprint: 3,
                  mile: 6,
                  medium: 8,
                  long: 7,
                  front: 8,
                  pace: 7,
                  late: 4,
                  end: 2,
                },
                skills: [
                  { skillId: 106801, level: 5, rarity: 3, kind: "unique", name: "Winning Shout" },
                  { skillId: 201601, level: 1, rarity: 2, kind: "gold", name: "Professor of Curvature" },
                ],
              },
            ],
          },
        ],
      }),
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok && parsed.message.type === "room_detected") {
      const tc = parsed.message.room.participants[0].trainedCharas[0];
      expect(tc.rank).toBe(24);
      expect(tc.aptitudes?.turf).toBe(8);
      expect(tc.aptitudes?.front).toBe(8);
      expect(tc.skills).toHaveLength(2);
      expect(tc.skills?.[0].kind).toBe("unique");
    }
  });
});
