import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  delete (globalThis as { realtimeHub?: unknown }).realtimeHub;
});

describe("realtimeHub", () => {
  it("is shared through globalThis even in production (separate module instances)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const first = await import("@/lib/events");
    vi.resetModules(); // simulates a second route bundle loading its own copy of the module
    const second = await import("@/lib/events");
    expect(second.realtimeHub).toBe(first.realtimeHub);
    vi.unstubAllEnvs();
  });

  it("delivers a broadcast from one module copy to a subscriber on another", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const publisher = await import("@/lib/events");
    vi.resetModules();
    const subscriber = await import("@/lib/events");
    const got: string[] = [];
    subscriber.realtimeHub.subscribe("t1", (e) => got.push(e.type));
    publisher.realtimeHub.broadcast("t1", "overlay_updated");
    expect(got).toEqual(["overlay_updated"]);
    vi.unstubAllEnvs();
  });

  it("only delivers events for the subscribed tournament, plus wildcard events", async () => {
    const { realtimeHub } = await import("@/lib/events");
    const a: string[] = [];
    const off = realtimeHub.subscribe("t1", (e) => a.push(`${e.tournamentId}:${e.type}`));
    realtimeHub.broadcast("t2", "x");
    realtimeHub.broadcast("t1", "y");
    realtimeHub.broadcast("*", "z");
    off();
    realtimeHub.broadcast("t1", "after-unsubscribe");
    expect(a).toEqual(["t1:y", "*:z"]);
  });
});
