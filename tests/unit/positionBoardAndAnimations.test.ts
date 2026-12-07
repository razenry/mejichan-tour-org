import { describe, expect, it } from "vitest";
import {
  applyEvent,
  initialState,
  liveStandings,
  type RaceSessionState,
} from "@/lib/race-engine/state";
import {
  deriveRunnerStatuses,
  RANK_DELTA_TTL_MS,
  SKILL_EFFECT_TTL_MS,
  sortRunnerStatusesByPriority,
  STATUS_LEGEND_ITEMS,
  STATUS_PRIORITY_ORDER,
} from "@/lib/race-engine/status";
import { serializeLiveRacePayload } from "@/lib/race-engine/sessionStore";
import {
  computeEntryPosition,
  computePositionBoardLayout,
} from "@/lib/positionBoardLayout";
import { computeOverlayLayout, extractMatchParticipants } from "@/lib/overlayLayout";
import type { OverlayData } from "@/lib/useOverlayRealtime";
import type { TelemetryMessage } from "@/lib/telemetry/schema";
import { gatesUpTo, SimulatedSession } from "../fixtures/simulator";

const feed = (state: RaceSessionState, message: TelemetryMessage, at = 1000) =>
  applyEvent(state, { type: "telemetry", message, receivedAtMs: at });

describe("Live Race Overlay Refinement — 15 QA Scenarios", () => {
  it("QA #1-3: handles single overtake, multi-runner swaps, and rapid consecutive ranking changes without identity drift", () => {
    const s = new SimulatedSession("qa-swap", "race-swap");
    const gates = gatesUpTo(12);
    let st = initialState();
    st = feed(st, s.raceDetected(gates), 1000);
    st = applyEvent(st, { type: "operator_confirm_mapping", atMs: 1050 });

    // Initial order: gate 1..12
    st = feed(
      st,
      s.frame(
        gates.map((g) => ({
          gate: g,
          curOrder: g,
          distance: 500 - g * 5,
        })),
      ),
      1200,
    );

    // Single overtake: Gate 5 overtakes to 1st
    st = feed(
      st,
      s.frame(
        gates.map((g) => ({
          gate: g,
          curOrder: g === 5 ? 1 : g < 5 ? g + 1 : g,
          distance: g === 5 ? 560 : 540 - g * 5,
        })),
      ),
      1400,
    );

    expect(liveStandings(st)[0].gate).toBe(5);
    expect(st.runners[5].rankDelta).toBe(4);
    expect(st.runners[1].rankDelta).toBe(-1);

    // Rapid multi-runner swap sequence: rotate top 6 quickly over 10 ticks
    for (let tick = 1; tick <= 10; tick++) {
      const shifted = gates.map((g, idx) => {
        const rank = ((idx + tick) % gates.length) + 1;
        return { gate: g, curOrder: rank, distance: 600 + tick * 20 - rank * 2 };
      });
      st = feed(st, s.frame(shifted), 1400 + tick * 120);
      const standings = liveStandings(st);
      expect(new Set(standings.map((r) => r.gate)).size).toBe(12);
      expect(standings.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    }
  });

  it("QA #4-8: enforces priority ordering, preserves concurrent statuses, and auto-expires timed states cleanly", () => {
    const startMs = 10_000;
    // Concurrent statuses: skill_activation, acceleration, debuff, stamina_problem, recovery, overtake
    const activeConcurrent = deriveRunnerStatuses(
      {
        frame: {
          gate: 3,
          distance: 1100,
          speed: 23.2,
          accel: 2.5,
          isLastSpurt: true,
          temptationMode: 1,
          hp: 90,
          maxHp: 1000,
          phase: "last",
          curOrder: 1,
        },
        prevFrame: {
          gate: 3,
          distance: 1080,
          speed: 20.5,
          hp: 50,
          maxHp: 1000,
          phase: "last",
          curOrder: 3,
        },
        finished: false,
        activeSkills: [
          {
            skillId: 9001,
            skillName: "Swinging Maestro",
            effectCategory: "recovery",
            activatedAtMs: startMs - 400,
          },
          {
            skillId: 9002,
            skillName: "Mystifying Murmur",
            effectCategory: "debuff",
            activatedAtMs: startMs - 300,
          },
        ],
        rankDelta: 2,
        rankChangedAtMs: startMs - 300,
      },
      startMs,
    );

    const kinds = activeConcurrent.map((s) => s.kind);
    expect(kinds).toContain("skill_activation");
    expect(kinds).toContain("acceleration");
    expect(kinds).toContain("rushed");
    expect(kinds).toContain("debuff");
    expect(kinds).toContain("stamina_problem");
    expect(kinds).toContain("recovery");
    expect(kinds).toContain("overtake");

    // Verify strict priority order without dropping any status
    const expectedOrder = sortRunnerStatusesByPriority(activeConcurrent).map((s) => s.kind);
    expect(kinds).toEqual(expectedOrder);
    expect(kinds.indexOf("skill_activation")).toBeLessThan(kinds.indexOf("acceleration"));
    expect(kinds.indexOf("acceleration")).toBeLessThan(kinds.indexOf("rushed"));
    expect(kinds.indexOf("rushed")).toBeLessThan(kinds.indexOf("debuff"));
    expect(kinds.indexOf("debuff")).toBeLessThan(kinds.indexOf("stamina_problem"));
    expect(kinds.indexOf("stamina_problem")).toBeLessThan(kinds.indexOf("recovery"));
    expect(kinds.indexOf("recovery")).toBeLessThan(kinds.indexOf("overtake"));

    // After RANK_DELTA_TTL_MS & SKILL_EFFECT_TTL_MS elapse and flags settle, statuses return to empty (Normal)
    const afterExpiry = deriveRunnerStatuses(
      {
        frame: {
          gate: 3,
          distance: 1200,
          speed: 21.0,
          accel: 0.0,
          hp: 500,
          maxHp: 1000,
          phase: "last",
          curOrder: 1,
        },
        prevFrame: {
          gate: 3,
          distance: 1190,
          speed: 21.0,
          hp: 500,
          maxHp: 1000,
          phase: "last",
          curOrder: 1,
        },
        finished: false,
        activeSkills: [
          {
            skillId: 9001,
            skillName: "Swinging Maestro",
            effectCategory: "recovery",
            activatedAtMs: startMs - SKILL_EFFECT_TTL_MS - 10,
          },
        ],
        rankDelta: 2,
        rankChangedAtMs: startMs - RANK_DELTA_TTL_MS - 10,
      },
      startMs,
    );
    expect(afterExpiry).toHaveLength(0);

    // Indonesian Legend contains readable entries for all key status categories
    expect(STATUS_LEGEND_ITEMS.length).toBeGreaterThanOrEqual(7);
    expect(STATUS_LEGEND_ITEMS.some((i) => i.kind === "acceleration" && i.label === "Akselerasi")).toBe(true);
    expect(STATUS_LEGEND_ITEMS.some((i) => i.kind === "overtake" && i.label === "Mendahului")).toBe(true);
    expect(STATUS_PRIORITY_ORDER[0]).toBe("skill_activation");
  });

  it("QA #9-11 & #14: enforces 1-column (1-9), balanced 2-column (10-18), zero clipping in 1080p/720p, and dynamic participant updates", () => {
    for (let count = 1; count <= 9; count++) {
      const l1080 = computePositionBoardLayout(count, { is720p: false });
      const l720 = computePositionBoardLayout(count, { is720p: true });
      expect(l1080.columns).toBe(1);
      expect(l1080.rowsPerCol).toBe(count);
      expect(l1080.estimatedTotalHeight).toBeLessThanOrEqual(620);
      expect(l720.estimatedTotalHeight).toBeLessThanOrEqual(520);
    }

    for (let count = 10; count <= 18; count++) {
      const l1080 = computePositionBoardLayout(count, { is720p: false });
      const l720 = computePositionBoardLayout(count, { is720p: true });
      expect(l1080.columns).toBe(2);
      expect(l1080.rowsPerCol).toBe(Math.ceil(count / 2));
      expect(l1080.estimatedTotalHeight).toBeLessThanOrEqual(600);
      expect(l720.estimatedTotalHeight).toBeLessThanOrEqual(500);

      // Every slot 0..count-1 maps to unique (x, y) without overlap or out-of-bounds
      const coords = new Set<string>();
      for (let r = 0; r < count; r++) {
        const pos = computeEntryPosition(r, l1080);
        coords.add(`${pos.x},${pos.y}`);
        expect(pos.x + l1080.colWidth).toBeLessThanOrEqual(l1080.innerWidth);
        expect(pos.y + l1080.rowHeight).toBeLessThanOrEqual(l1080.listHeight);
      }
      expect(coords.size).toBe(count);
    }

    // Dual layout check in 1280x720 & 1920x1080 with maxWidthOverride keeps roster + board non-overlapping
    const board18_1080 = computePositionBoardLayout(18, { is720p: false });
    const roster18_1080 = computeOverlayLayout({
      participantCount: 18,
      teamCount: 0,
      maxTeamSize: 18,
      mode: "individual",
      canvasPreset: "1080p",
      maxOverlayWidth: 1920 - 56 - board18_1080.boardWidth - 20,
    });
    expect(roster18_1080.maxWidth + board18_1080.boardWidth).toBeLessThan(1920);

    const board18_720 = computePositionBoardLayout(18, { is720p: true });
    const roster18_720 = computeOverlayLayout({
      participantCount: 18,
      teamCount: 0,
      maxTeamSize: 18,
      mode: "individual",
      canvasPreset: "720p",
      maxOverlayWidth: 1280 - 40 - board18_720.boardWidth - 20,
    });
    expect(roster18_720.maxWidth + board18_720.boardWidth).toBeLessThan(1280);

    // Dynamic reconfiguration 6 -> 15 -> 4 participants updates extracted roster & board cleanly
    for (const dynamicCount of [6, 15, 4]) {
      const s = new SimulatedSession(`dyn-${dynamicCount}`, `race-${dynamicCount}`);
      const gates = gatesUpTo(dynamicCount);
      let st = initialState();
      st = feed(st, s.raceDetected(gates), 1000);
      st = applyEvent(st, { type: "operator_confirm_mapping", atMs: 1050 });
      st = feed(
        st,
        s.frame(gates.map((g, i) => ({ gate: g, curOrder: i + 1, distance: 100 - i }))),
        1100,
      );
      const ov = {
        id: "ov",
        tournamentId: "t",
        currentMatchId: null,
        overlayMode: "live",
        focusedCharacterId: null,
        focusedPlayerId: null,
        showRosterPanel: true,
        showEventHeader: true,
        showGateNumbers: true,
        updatedAt: new Date().toISOString(),
        tournament: { id: "t", name: "QA", day: "D1", status: "Live", teams: [] },
        currentMatch: null,
        liveRace: serializeLiveRacePayload(st, 1100),
        focusedCharacter: null,
        focusedPlayer: null,
      } as unknown as OverlayData;
      expect(extractMatchParticipants(ov).participants).toHaveLength(dynamicCount);
      expect(computePositionBoardLayout(dynamicCount).columns).toBe(dynamicCount >= 10 ? 2 : 1);
    }
  });

  it("QA #12-13: handles telemetry delay, disconnect/stale flags, and clean reconnect without fake positions", () => {
    const s = new SimulatedSession("qa-disc", "race-disc");
    let st = initialState();
    st = feed(st, s.raceDetected([1, 2, 3, 4]), 1000);
    st = applyEvent(st, { type: "operator_confirm_mapping", atMs: 1100 });
    st = feed(
      st,
      s.frame([
        { gate: 1, curOrder: 2, distance: 200 },
        { gate: 2, curOrder: 1, distance: 220 },
        { gate: 3, curOrder: 3, distance: 180 },
        { gate: 4, curOrder: 4, distance: 160 },
      ]),
      2000,
    );

    // Delayed >5s -> stale flag
    st = applyEvent(st, { type: "tick", nowMs: 7500, staleAfterMs: 5000 });
    expect(st.stale).toBe(true);
    expect(liveStandings(st).map((r) => r.gate)).toEqual([2, 1, 3, 4]);

    // Disconnect -> DISCONNECTED status
    st = applyEvent(st, { type: "bridge_lost", atMs: 8000 });
    expect(st.status).toBe("DISCONNECTED");

    // Reconnect resumes exact real positions without losing identities
    st = feed(
      st,
      {
        ...s.frame([]),
        runners: [
          { gate: 1, curOrder: 1, distance: 550, accel: 1.9 },
          { gate: 2, curOrder: 2, distance: 530 },
          { gate: 3, curOrder: 4, distance: 490 },
          { gate: 4, curOrder: 3, distance: 510 },
        ],
      } as TelemetryMessage,
      9000,
    );
    expect(st.stale).toBe(false);
    expect(liveStandings(st).map((r) => r.gate)).toEqual([1, 2, 4, 3]);
  });

  it("QA #15: processes 200 sequential 18-runner race ticks + status + responsive layouts cleanly within 500ms", () => {
    const s = new SimulatedSession("perf-18", "race-perf");
    const gates = gatesUpTo(18);
    let st = initialState();
    st = feed(st, s.raceDetected(gates), 1000);
    st = applyEvent(st, { type: "operator_confirm_mapping", atMs: 1050 });

    const t0 = performance.now();
    for (let i = 0; i < 200; i++) {
      const t = 1100 + i * 100;
      const frameRunners = gates.map((g, idx) => {
        const rank = ((idx + Math.floor(i / 5)) % 18) + 1;
        return {
          gate: g,
          curOrder: rank,
          distance: 100 + i * 2.5 - rank,
          speed: 20 + (i % 4),
          accel: rank === 1 ? 1.8 : 0.1,
          isLastSpurt: i > 150,
        };
      });
      st = feed(
        st,
        {
          ...s.frame([]),
          runners: frameRunners,
        } as TelemetryMessage,
        t,
      );
      const serialized = serializeLiveRacePayload(st, t);
      const layout = computePositionBoardLayout(serialized.runners.length);
      expect(layout.columns).toBe(2);
    }
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(500);
  });
});
