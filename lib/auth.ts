import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

/**
 * Lightweight authentication helpers for:
 *  1. Local Race Bridge -> Next.js ingest (`/api/telemetry/ingest`) via `BRIDGE_INGEST_TOKEN`.
 *  2. Operator -> mutating tournament/race routes via HMAC-signed session cookie or Bearer token.
 *
 * Security defaults:
 *  - Uses `crypto.timingSafeEqual` on SHA-256 digests so lengths never leak.
 *  - In production (`NODE_ENV === "production"`), missing secrets fail closed (401/503).
 *  - In non-production, if `OPERATOR_PASSWORD` is unset, `ALLOW_DEV_NO_AUTH=true` may be used
 *    explicitly for local development; otherwise auth is enforced.
 */

export const OPERATOR_COOKIE_NAME = "tour_org_operator";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function getSigningSecret(): string | null {
  return process.env.OPERATOR_SESSION_SECRET || process.env.OPERATOR_PASSWORD || null;
}

export function createOperatorToken(actor: string, nowMs = Date.now()): string | null {
  const secret = getSigningSecret();
  if (!secret) return null;
  const payload = Buffer.from(
    JSON.stringify({ actor, exp: nowMs + SESSION_TTL_MS }),
    "utf8",
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyOperatorToken(
  token: string,
  nowMs = Date.now(),
): { ok: true; actor: string } | { ok: false } {
  const secret = getSigningSecret();
  if (!secret) return { ok: false };
  const parts = token.split(".");
  if (parts.length !== 2) return { ok: false };
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  if (!safeEqual(sig, expectedSig)) return { ok: false };
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      actor?: unknown;
      exp?: unknown;
    };
    if (typeof decoded.actor !== "string" || !decoded.actor.trim()) return { ok: false };
    if (typeof decoded.exp !== "number" || decoded.exp < nowMs) return { ok: false };
    return { ok: true, actor: decoded.actor.trim() };
  } catch {
    return { ok: false };
  }
}

export function verifyBridgeToken(req: NextRequest): { ok: true } | { ok: false; status: number; error: string } {
  const expected = process.env.BRIDGE_INGEST_TOKEN;
  if (!expected) {
    if (process.env.NODE_ENV === "production") {
      return { ok: false, status: 503, error: "BRIDGE_INGEST_TOKEN is not configured" };
    }
    return { ok: true };
  }

  const auth = req.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice(7).trim() : null;
  const headerToken = req.headers.get("x-bridge-token")?.trim() ?? null;
  const candidate = bearer || headerToken;
  if (!candidate || !safeEqual(candidate, expected)) {
    return { ok: false, status: 401, error: "Invalid bridge token" };
  }
  return { ok: true };
}

export function verifyOperatorRequest(
  req: NextRequest,
): { ok: true; actor: string } | { ok: false; response: NextResponse } {
  const cookieToken = req.cookies.get(OPERATOR_COOKIE_NAME)?.value;
  const auth = req.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice(7).trim() : null;
  const token = cookieToken || bearer;

  if (token) {
    const verified = verifyOperatorToken(token);
    if (verified.ok) return verified;
  }

  if (process.env.NODE_ENV !== "production" && process.env.ALLOW_DEV_NO_AUTH === "true") {
    return { ok: true, actor: "dev-operator" };
  }

  return {
    ok: false,
    response: NextResponse.json({ success: false, error: "Operator authentication required" }, { status: 401 }),
  };
}
