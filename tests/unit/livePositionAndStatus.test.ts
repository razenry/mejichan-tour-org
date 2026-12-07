import { describe, expect, it } from "vitest";
import { applyEvent, initialState, liveStandings, type RaceSessionState } from "@/lib/race-engine/state";
import { deriveRunnerStatuses, SKILL_EFFECT_TTL_MS } from "@/lib/race-engine/status";
import { serializeLiveRacePayload } from "@/lib/race-engine/sessionStore";
import { extractMatchParticipants } from "@/lib/overlayLayout";
import { generateRaceResultPdf } from "@/lib/pdf/raceResultPdf";
import { parseTelemetry, TELEMETRY_SCHEMA_VERSION, type TelemetryMessage } from "@/lib/telemetry/schema";
import type { OverlayData } from "@/lib/useOverlayRealtime";
import { gatesUpTo, SimulatedSession } from "../fixtures/simulator";

const feed = (state: RaceSessionState, message: TelemetryMessage, at = 1000) =>
  applyEvent(state, { type: "telemetry", message, receivedAtMs: at });

describe("Live Race Position Accuracy, Identity Stability & Status Effects QA", () => {
  it("keeps 1..18 participant identity numbers consistent between Roster and Live Position Board across overtakes", () => {
    const s = new SimulatedSession("sess-18", "race-18");
    const gates = gatesUpTo(18);
    let st = initialState();
    st = feed(st, s.raceDetected(gates), 1000);
    st = applyEvent(st, { type: "operator_confirm_mapping", atMs: 1050 });

    // Initial order: gate 18 leads, gate 1 trails
    st = feed(
      st,
      s.frame(
        gates.map((g, i) => ({
          gate: g,
          curOrder: 18 - i,
          distance: 100 + i * 2,
          speed: 20,
        })),
      ),
      1200,
    );

    const standingsBefore = liveStandings(st);
    expect(standingsBefore).toHaveLength(18);
    expect(standingsBefore[0]).toEqual({ gate: 18, rank: 1, basis: "curOrder" });

    // Gate 3 overtakes to 1st without altering anyone's gate identity
    st = feed(
      st,
      s.frame(
        gates.map((g) => ({
          gate: g,
          curOrder: g === 3 ? 1 : g === 18 ? 2 : g < 3 ? g + 2 : g + 1,
          distance: g === 3 ? 450 : 300 + g,
          speed: g === 3 ? 23.5 : 20.0,
        })),
      ),
      1400,
    );

    const standingsAfter = liveStandings(st);
    expect(standingsAfter[0].gate).toBe(3);
    expect(standingsAfter[0].rank).toBe(1);
    expect(st.runners[3].rankDelta).toBeGreaterThan(0);

    const overlayData = {
      id: "ov-1",
      tournamentId: "t-1",
      currentMatchId: null,
      overlayMode: "live",
      focusedCharacterId: null,
      focusedPlayerId: null,
      showRosterPanel: true,
      showEventHeader: true,
      showGateNumbers: true,
      updatedAt: new Date().toISOString(),
      tournament: { id: "t-1", name: "QA Cup", day: "D1", status: "Live", teams: [] },
      currentMatch: null,
      liveRace: serializeLiveRacePayload(st, 1400),
      focusedCharacter: null,
      focusedPlayer: null,
    } as unknown as OverlayData;

    const { participants } = extractMatchParticipants(overlayData);
    expect(participants).toHaveLength(18);
    const gate3Part = participants.find((p) => p.gateNumber === 3)!;
    expect(gate3Part.identityCode).toBe("03");
    expect(gate3Part.liveRank).toBe(1);
  });

  it("never carries stale curOrder into a replaced frame and handles out-of-order / duplicate frames cleanly", () => {
    const s = new SimulatedSession("sess-ord", "race-ord");
    let st = initialState();
    st = feed(st, s.raceDetected([1, 2, 3]), 1000);
    st = applyEvent(st, { type: "operator_confirm_mapping", atMs: 1100 });

    const frameOld = s.frame([
      { gate: 1, curOrder: 3, distance: 10 },
      { gate: 2, curOrder: 1, distance: 30 },
      { gate: 3, curOrder: 2, distance: 20 },
    ]);
    const frameNew = s.frame([
      { gate: 1, curOrder: 1, distance: 150 },
      { gate: 2, curOrder: 2, distance: 120 },
      { gate: 3, curOrder: 3, distance: 90 },
    ]);

    st = feed(st, frameNew, 2000);
    st = feed(st, frameOld, 2100); // out-of-order must NOT overwrite newer order
    st = feed(st, frameNew, 2200); // duplicate seq must be ignored

    expect(st.counters.outOfOrder).toBe(1);
    expect(st.counters.duplicates).toBe(1);
    expect(liveStandings(st).map((r) => r.gate)).toEqual([1, 2, 3]);

    // Race switch replaces raceKey and resets finished state cleanly
    const s2 = new SimulatedSession("sess-ord", "race-next-2");
    st = feed(st, { ...s2.raceDetected([1, 2]), seq: st.lastSeq + 1 }, 3000);
    expect(st.raceKey).toBe("race-next-2");
    expect(Object.keys(st.runners)).toEqual(["1", "2"]);
    expect(liveStandings(st)).toEqual([]); // never guesses before frames arrive
  });

  it("detects disconnect/stale telemetry and recovers cleanly without corrupting runner positions", () => {
    const s = new SimulatedSession("sess-stale", "race-stale");
    let st = initialState();
    st = feed(st, s.raceDetected([1, 2]), 1000);
    st = applyEvent(st, { type: "operator_confirm_mapping", atMs: 1100 });
    st = feed(
      st,
      s.frame([
        { gate: 1, curOrder: 1, distance: 400 },
        { gate: 2, curOrder: 2, distance: 380 },
      ]),
      2000,
    );

    st = applyEvent(st, { type: "tick", nowMs: 8000, staleAfterMs: 5000 });
    expect(st.stale).toBe(true);

    st = applyEvent(st, { type: "bridge_lost", atMs: 9000 });
    expect(st.status).toBe("DISCONNECTED");

    st = feed(
      st,
      s.frame([
        { gate: 1, curOrder: 2, distance: 600 },
        { gate: 2, curOrder: 1, distance: 620 },
      ]),
      10000,
    );
    expect(st.stale).toBe(false);
    expect(liveStandings(st).map((r) => r.gate)).toEqual([2, 1]);
  });

  it("derives acceleration, debuff, slowdown, stamina_problem, recovery, and skill effects strictly from real telemetry — NEVER from rank changes", () => {
    // 1. Plain rank swap with constant speed MUST produce ZERO acceleration or debuff statuses
    const rankChangeOnly = deriveRunnerStatuses(
      {
        frame: { gate: 1, distance: 500, speed: 20.0, accel: 0.1, hp: 900, maxHp: 1000, phase: "middle", curOrder: 1 },
        prevFrame: { gate: 1, distance: 480, speed: 20.0, accel: 0.0, hp: 920, maxHp: 1000, phase: "middle", curOrder: 4 },
        finished: false,
      },
      5000,
    );
    expect(rankChangeOnly).toHaveLength(0);

    // 2. Acceleration + Skill activation
    const accelStatuses = deriveRunnerStatuses(
      {
        frame: { gate: 2, distance: 700, speed: 22.8, accel: 2.1, isLastSpurt: true, phase: "last", curOrder: 2 },
        prevFrame: null,
        finished: false,
        activeSkills: [
          {
            skillId: 201601,
            skillName: "Red Shift/LP1211-M",
            effectCategory: "acceleration",
            activatedAtMs: 4500,
          },
        ],
      },
      5000,
    );
    expect(accelStatuses.some((s) => s.kind === "acceleration")).toBe(true);
    expect(accelStatuses.some((s) => s.kind === "skill_activation")).toBe(true);

    // Expired skill outside TTL no longer fires
    const expiredStatuses = deriveRunnerStatuses(
      {
        frame: { gate: 2, distance: 700, speed: 21.0, accel: 0.1, phase: "middle", curOrder: 2 },
        prevFrame: null,
        finished: false,
        activeSkills: [
          {
            skillId: 201601,
            skillName: "Red Shift",
            effectCategory: "acceleration",
            activatedAtMs: 1000,
          },
        ],
      },
      1000 + SKILL_EFFECT_TTL_MS + 100,
    );
    expect(expiredStatuses).toHaveLength(0);

    // 3. Rushed (Abnormal) + Debuff Skill + Slowdown (Blocked) + Low Stamina + Recovery
    const multiStatuses = deriveRunnerStatuses(
      {
        frame: {
          gate: 3,
          distance: 1500,
          speed: 17.5,
          accel: -1.4,
          hp: 90,
          maxHp: 1000,
          isClog: true,
          temptationMode: 2,
          phase: "end",
        },
        prevFrame: { gate: 3, distance: 1495, hp: 50, maxHp: 1000 },
        finished: false,
        activeSkills: [
          {
            skillId: 201011,
            skillName: "All-Seeing Eyes",
            effectCategory: "debuff",
            activatedAtMs: 5500,
          },
        ],
      },
      6000,
    );
    const kinds = multiStatuses.map((s) => s.kind);
    expect(kinds).toContain("rushed");
    expect(kinds).toContain("debuff");
    expect(kinds).toContain("slowdown");
    expect(kinds).toContain("stamina_problem");
    expect(kinds).toContain("recovery");
  });

  it("validates enriched RunnerFrame & SkillUsed schema packets from Hachimi", () => {
    const parsed = parseTelemetry({
      schemaVersion: TELEMETRY_SCHEMA_VERSION,
      source: { kind: "hachimi-plugin", version: "mejichan-0.1.0", simulated: false },
      sessionId: "hachimi-real-1",
      seq: 12,
      sentAtMs: 12000,
      type: "frame",
      raceKey: "r-1",
      runners: [
        {
          gate: 5,
          distance: 842.5,
          speed: 21.3,
          accel: 1.6,
          rawCurOrder: 0,
          curOrder: 1,
          isLastSpurt: true,
          isClog: false,
          temptationMode: 0,
        },
      ],
    });
    expect(parsed.ok).toBe(true);
  });

  it("generates a non-empty valid A4 PDF even with 18 participants and special characters", async () => {
    const entries = gatesUpTo(18).map((n) => ({
      participantNumber: n,
      gate: n,
      playerName: `Trainer_${n}`,
      umaName: `Uma Musume ★ ${n} (スペシャル)`,
      teamName: `Team ${((n - 1) % 3) + 1}`,
      finalPosition: n,
      telemetryRank: n,
      note: n === 1 ? "Clear 1st finish" : "",
    }));

    const bytes = await generateRaceResultPdf({
      id: "arch-qa-18",
      tournamentName: "OJOL CUP 2026 — Grand Championship",
      raceNumber: 4,
      raceTitle: "Group A · Match 4",
      trackName: "Tokyo",
      raceType: "Medium",
      distance: 2400,
      weather: "Sunny",
      trackCondition: "Firm",
      raceDate: "2026-12-06T12:00:00Z",
      recordedBy: "operator",
      committeeNotes: "Seluruh hasil dicatat manual berdasarkan verifikasi panitia.",
      entries,
    });

    expect(bytes.byteLength).toBeGreaterThan(1500);
    const header = Buffer.from(bytes.slice(0, 5)).toString("ascii");
    expect(header).toBe("%PDF-");
  });

  it("clears previous completed match runners & finish order when entering a new room for the next match", () => {
    let st = initialState();

    // Room 1 -> Race 1 -> Completed
    st = feed(
      st,
      {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source: { kind: "hachimi-plugin", version: "0.34.2", simulated: false },
        sessionId: "sess-next-match",
        seq: 1,
        sentAtMs: 1000,
        type: "room_detected",
        room: { roomId: "ROOM-101", isLocalSpectator: true, participants: [] },
      },
      1000,
    );
    st = applyEvent(st, {
      type: "operator_confirm_room",
      atMs: 1100,
      matchId: "match-1",
      actor: "op",
    });
    st = feed(
      st,
      {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source: { kind: "hachimi-plugin", version: "0.34.2", simulated: false },
        sessionId: "sess-next-match",
        seq: 2,
        sentAtMs: 1200,
        type: "race_detected",
        raceKey: "race-m1",
        runners: [
          { gate: 1, charaName: "Special Week" },
          { gate: 2, charaName: "Silence Suzuka" },
          { gate: 3, charaName: "Tokai Teio" },
        ],
      },
      1200,
    );
    st = applyEvent(st, { type: "operator_confirm_mapping", atMs: 1250 });
    st = feed(
      st,
      {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source: { kind: "hachimi-plugin", version: "0.34.2", simulated: false },
        sessionId: "sess-next-match",
        seq: 3,
        sentAtMs: 3000,
        type: "race_ended",
        raceKey: "race-m1",
        finishOrder: [2, 1, 3],
      },
      3000,
    );
    expect(st.status).toBe("COMPLETED");
    expect(Object.keys(st.runners)).toHaveLength(3);
    expect(st.reportedFinishOrder).toEqual([2, 1, 3]);

    // Now players enter Room 2 for Match 2 — Match 1 runners & results MUST be wiped cleanly!
    st = feed(
      st,
      {
        schemaVersion: TELEMETRY_SCHEMA_VERSION,
        source: { kind: "hachimi-plugin", version: "0.34.2", simulated: false },
        sessionId: "sess-next-match",
        seq: 4,
        sentAtMs: 5000,
        type: "room_detected",
        room: { roomId: "ROOM-202", isLocalSpectator: true, participants: [] },
      },
      5000,
    );
    expect(st.status).toBe("GAME_CONNECTED");
    expect(st.raceKey).toBeNull();
    expect(Object.keys(st.runners)).toHaveLength(0);
    expect(st.reportedFinishOrder).toBeNull();
    expect(st.room?.roomId).toBe("ROOM-202");
  });
});
