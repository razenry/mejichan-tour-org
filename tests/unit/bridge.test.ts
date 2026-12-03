import { describe, expect, it } from "vitest";
import { RaceBridgeCore } from "../../local-bridge/src/bridge";
import { SimulatedSession } from "../fixtures/simulator";

const baseConfig = {
  listenHost: "127.0.0.1",
  listenPort: 47821,
  targetUrl: "http://127.0.0.1:3000",
  tournamentId: "t1",
  bridgeToken: "secret",
  maxBufferSize: 3,
  flushIntervalMs: 500,
};

describe("RaceBridgeCore", () => {
  it("rejects malformed payloads and tracks rejectedCount", () => {
    const core = new RaceBridgeCore(baseConfig);
    expect(core.acceptRaw("{bad json")).toEqual({ ok: false, error: "invalid JSON" });
    expect(core.getStatus().rejectedCount).toBe(1);
    expect(core.getStatus().bufferedCount).toBe(0);
  });

  it("deduplicates (sessionId, seq) pairs", () => {
    const sim = new SimulatedSession();
    const core = new RaceBridgeCore(baseConfig);
    const msg = sim.heartbeat();
    expect(core.acceptRaw(msg)).toEqual({ ok: true, duplicate: false });
    expect(core.acceptRaw(msg)).toEqual({ ok: true, duplicate: true });
    expect(core.getStatus().duplicateCount).toBe(1);
    expect(core.getStatus().bufferedCount).toBe(1);
  });

  it("enforces bounded buffer size by dropping oldest", () => {
    const sim = new SimulatedSession();
    const core = new RaceBridgeCore(baseConfig);
    for (let i = 0; i < 5; i++) {
      core.acceptRaw(sim.heartbeat());
    }
    const st = core.getStatus();
    expect(st.bufferedCount).toBe(3);
    expect(st.droppedOldestCount).toBe(2);
  });

  it("retains buffered messages when backend is down and flushes in FIFO order on reconnect", async () => {
    const sim = new SimulatedSession();
    let online = false;
    const delivered: number[] = [];

    const core = new RaceBridgeCore(baseConfig, async (_url, body, token) => {
      expect(token).toBe("secret");
      if (!online) throw new Error("ECONNREFUSED");
      const parsed = JSON.parse(body);
      delivered.push(parsed.message.seq);
      return { ok: true, status: 200, text: "{}" };
    });

    core.acceptRaw(sim.heartbeat()); // seq 0
    core.acceptRaw(sim.heartbeat()); // seq 1
    expect(await core.flush()).toBe(0);
    expect(core.getStatus().backendHealthy).toBe(false);
    expect(core.getStatus().bufferedCount).toBe(2);

    online = true;
    expect(await core.flush()).toBe(2);
    expect(delivered).toEqual([0, 1]);
    expect(core.getStatus().backendHealthy).toBe(true);
    expect(core.getStatus().bufferedCount).toBe(0);
  });
});
