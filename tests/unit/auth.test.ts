import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  OPERATOR_COOKIE_NAME,
  createOperatorToken,
  verifyBridgeToken,
  verifyOperatorRequest,
  verifyOperatorToken,
} from "@/lib/auth";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("operator token auth", () => {
  it("creates and verifies a valid token", () => {
    vi.stubEnv("OPERATOR_PASSWORD", "super-secret-123");
    const token = createOperatorToken("alice", 1000);
    expect(token).toBeTruthy();
    expect(verifyOperatorToken(token!, 2000)).toEqual({ ok: true, actor: "alice" });
  });

  it("rejects tampered or expired tokens", () => {
    vi.stubEnv("OPERATOR_PASSWORD", "super-secret-123");
    const token = createOperatorToken("alice", 1000)!;
    const tampered = `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`;
    expect(verifyOperatorToken(tampered, 2000)).toEqual({ ok: false });
    expect(verifyOperatorToken(token, 1000 + 13 * 60 * 60 * 1000)).toEqual({ ok: false });
  });

  it("fails closed in production when unauthenticated", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_DEV_NO_AUTH", "true");
    const req = new NextRequest("http://localhost:3000/api/race/t1/action", { method: "POST" });
    const res = verifyOperatorRequest(req);
    expect(res.ok).toBe(false);
  });

  it("accepts valid cookie on verifyOperatorRequest", () => {
    vi.stubEnv("OPERATOR_PASSWORD", "pw");
    const token = createOperatorToken("op-1", Date.now())!;
    const req = new NextRequest("http://localhost:3000/api/race/t1/action", {
      method: "POST",
      headers: { cookie: `${OPERATOR_COOKIE_NAME}=${token}` },
    });
    expect(verifyOperatorRequest(req)).toEqual({ ok: true, actor: "op-1" });
  });
});

describe("bridge ingest token", () => {
  it("fails closed in production if BRIDGE_INGEST_TOKEN is unset", () => {
    vi.stubEnv("NODE_ENV", "production");
    const req = new NextRequest("http://localhost:3000/api/telemetry/ingest", { method: "POST" });
    const res = verifyBridgeToken(req);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(503);
  });

  it("accepts matching Bearer or x-bridge-token and rejects mismatch", () => {
    vi.stubEnv("BRIDGE_INGEST_TOKEN", "bridge-secret");

    const okBearer = new NextRequest("http://localhost:3000/api/telemetry/ingest", {
      method: "POST",
      headers: { authorization: "Bearer bridge-secret" },
    });
    expect(verifyBridgeToken(okBearer)).toEqual({ ok: true });

    const okHeader = new NextRequest("http://localhost:3000/api/telemetry/ingest", {
      method: "POST",
      headers: { "x-bridge-token": "bridge-secret" },
    });
    expect(verifyBridgeToken(okHeader)).toEqual({ ok: true });

    const bad = new NextRequest("http://localhost:3000/api/telemetry/ingest", {
      method: "POST",
      headers: { authorization: "Bearer wrong" },
    });
    expect(verifyBridgeToken(bad)).toEqual({ ok: false, status: 401, error: "Invalid bridge token" });
  });
});
