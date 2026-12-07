import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyCsrfOrigin } from "@/lib/security/csrf";
import { generateOpaqueToken, hashOpaqueToken, safeEqualStrings } from "@/lib/security/password";
import { getClientIp } from "@/lib/security/rateLimit";
import { recordAuditLog } from "@/lib/security/audit";

/**
 * Multi-user production authentication & tenant isolation helpers.
 *
 * Keeps synchronous legacy helpers (`createOperatorToken`, `verifyOperatorToken`,
 * `verifyOperatorRequest`, `verifyBridgeToken`) intact for backward compatibility,
 * while adding DB-backed `UserSession`, RBAC (`SUPER_ADMIN` | `USER`),
 * per-user `UserBridgeToken`, per-tournament `overlayAccessKey`, and strict
 * server-side ownership guards.
 */

export const OPERATOR_COOKIE_NAME = "tour_org_operator";
export const SESSION_COOKIE_NAME = "tour_org_session";
const OPERATOR_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const USER_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export type UserRole = "SUPER_ADMIN" | "USER";
export type UserStatus = "ACTIVE" | "SUSPENDED" | "PENDING_VERIFICATION";

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  role: UserRole;
  status: UserStatus;
  emailVerifiedAt: Date | null;
  sessionId: string | null;
  isLegacyOperator?: boolean;
}

function getSigningSecret(): string | null {
  return (
    process.env.SESSION_SECRET ||
    process.env.OPERATOR_SESSION_SECRET ||
    process.env.OPERATOR_PASSWORD ||
    null
  );
}

export function createOperatorToken(actor: string, nowMs = Date.now()): string | null {
  const secret = getSigningSecret();
  if (!secret) return null;
  const payload = Buffer.from(
    JSON.stringify({ actor, exp: nowMs + OPERATOR_SESSION_TTL_MS }),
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
  if (!safeEqualStrings(sig, expectedSig)) return { ok: false };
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

export function verifyBridgeToken(
  req: NextRequest,
): { ok: true } | { ok: false; status: number; error: string } {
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
  if (!candidate || !safeEqualStrings(candidate, expected)) {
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
    response: NextResponse.json(
      { success: false, error: "Operator authentication required" },
      { status: 401 },
    ),
  };
}

// =========================================================================
// MULTI-USER SESSION MANAGEMENT & COOKIES
// =========================================================================

export async function createUserSession(
  userId: string,
  headers?: Headers,
): Promise<{ rawToken: string; sessionId: string; expiresAt: Date }> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(Date.now() + USER_SESSION_TTL_MS);

  const session = await prisma.userSession.create({
    data: {
      userId,
      tokenHash,
      ipAddress: headers ? getClientIp(headers) : null,
      userAgent: headers?.get("user-agent")?.slice(0, 240) ?? null,
      expiresAt,
    },
  });

  return { rawToken, sessionId: session.id, expiresAt };
}

export function isRequestHttps(req: NextRequest): boolean {
  return (
    req.nextUrl.protocol === "https:" ||
    req.headers.get("x-forwarded-proto") === "https"
  );
}

export function setUserSessionCookie(
  res: NextResponse,
  rawToken: string,
  req: NextRequest,
): void {
  const secure =
    isRequestHttps(req) ||
    (process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false");
  res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: Math.floor(USER_SESSION_TTL_MS / 1000),
  });
}

export function clearAllAuthCookies(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  res.cookies.set(OPERATOR_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getAuthenticatedUser(
  req: NextRequest,
): Promise<AuthenticatedUser | null> {
  const sessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const authHeader = req.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  const rawSessionToken = sessionCookie || bearer;

  if (rawSessionToken) {
    const tokenHash = hashOpaqueToken(rawSessionToken);
    const session = await prisma.userSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      session &&
      !session.revokedAt &&
      session.expiresAt.getTime() > Date.now() &&
      session.user.status === "ACTIVE"
    ) {
      // Lazily refresh lastSeenAt at most once per 5 minutes
      if (Date.now() - session.lastSeenAt.getTime() > 5 * 60 * 1000) {
        void prisma.userSession
          .update({
            where: { id: session.id },
            data: { lastSeenAt: new Date() },
          })
          .catch(() => {});
      }

      return {
        id: session.user.id,
        username: session.user.username,
        email: session.user.email,
        avatarUrl: session.user.avatarUrl,
        role: session.user.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "USER",
        status: session.user.status as UserStatus,
        emailVerifiedAt: session.user.emailVerifiedAt,
        sessionId: session.id,
      };
    }
  }

  // Backward-compatible legacy operator token support (resolves to bootstrap SUPER_ADMIN)
  const opCookie = req.cookies.get(OPERATOR_COOKIE_NAME)?.value || bearer;
  if (opCookie) {
    const verified = verifyOperatorToken(opCookie);
    if (verified.ok) {
      const admin = await prisma.user.findFirst({
        where: { role: "SUPER_ADMIN", status: "ACTIVE" },
        orderBy: { createdAt: "asc" },
      });
      if (admin) {
        return {
          id: admin.id,
          username: verified.actor || admin.username,
          email: admin.email,
          avatarUrl: admin.avatarUrl,
          role: "SUPER_ADMIN",
          status: "ACTIVE",
          emailVerifiedAt: admin.emailVerifiedAt,
          sessionId: null,
          isLegacyOperator: true,
        };
      }
      return {
        id: "legacy-operator",
        username: verified.actor,
        email: "operator@umamusume-league.local",
        avatarUrl: null,
        role: "SUPER_ADMIN",
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        sessionId: null,
        isLegacyOperator: true,
      };
    }
  }

  if (process.env.NODE_ENV !== "production" && process.env.ALLOW_DEV_NO_AUTH === "true") {
    const admin = await prisma.user.findFirst({
      where: { role: "SUPER_ADMIN", status: "ACTIVE" },
      orderBy: { createdAt: "asc" },
    });
    if (admin) {
      return {
        id: admin.id,
        username: admin.username,
        email: admin.email,
        avatarUrl: admin.avatarUrl,
        role: "SUPER_ADMIN",
        status: "ACTIVE",
        emailVerifiedAt: admin.emailVerifiedAt,
        sessionId: null,
        isLegacyOperator: true,
      };
    }
  }

  return null;
}

export async function requireUser(
  req: NextRequest,
): Promise<{ ok: true; user: AuthenticatedUser } | { ok: false; response: NextResponse }> {
  const csrfErr = verifyCsrfOrigin(req);
  if (csrfErr) return { ok: false, response: csrfErr };

  const user = await getAuthenticatedUser(req);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      ),
    };
  }
  if (user.status !== "ACTIVE") {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Account is not active" },
        { status: 403 },
      ),
    };
  }
  return { ok: true, user };
}

export async function requireSuperAdmin(
  req: NextRequest,
): Promise<{ ok: true; user: AuthenticatedUser } | { ok: false; response: NextResponse }> {
  const auth = await requireUser(req);
  if (!auth.ok) return auth;
  if (auth.user.role !== "SUPER_ADMIN") {
    await recordAuditLog({
      userId: auth.user.id,
      actorLabel: auth.user.username,
      action: "admin.access_denied",
      headers: req.headers,
      success: false,
      detail: `Attempted super-admin access to ${req.nextUrl.pathname}`,
    });
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Super Admin privileges required" },
        { status: 403 },
      ),
    };
  }
  return auth;
}

// =========================================================================
// MULTI-TENANT OWNERSHIP & OVERLAY ACCESS GUARDS (Anti-IDOR)
// =========================================================================

export async function assertTournamentAccess(
  req: NextRequest,
  tournamentId: string,
): Promise<
  | { ok: true; user: AuthenticatedUser; tournament: { id: string; ownerId: string | null; overlayAccessKey: string | null } }
  | { ok: false; response: NextResponse }
> {
  const auth = await requireUser(req);
  if (!auth.ok) return auth;

  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    select: { id: true, ownerId: true, overlayAccessKey: true },
  });

  if (!tournament) {
    return {
      ok: false,
      response: NextResponse.json({ success: false, error: "Tournament not found" }, { status: 404 }),
    };
  }

  if (auth.user.role !== "SUPER_ADMIN" && tournament.ownerId !== auth.user.id) {
    await recordAuditLog({
      userId: auth.user.id,
      actorLabel: auth.user.username,
      action: "tenant.access_denied",
      resourceType: "Tournament",
      resourceId: tournamentId,
      headers: req.headers,
      success: false,
      detail: `Cross-tenant access denied on ${req.method} ${req.nextUrl.pathname}`,
    });
    return {
      ok: false,
      response: NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 }),
    };
  }

  return { ok: true, user: auth.user, tournament };
}

/**
 * Allows read-only OBS Browser Source access via per-tournament `?key=<overlayAccessKey>`
 * (or `x-overlay-key` header) OR authenticated owner / Super Admin session cookie.
 */
export async function assertOverlayOrUserAccess(
  req: NextRequest,
  tournamentId: string,
): Promise<
  | { ok: true; via: "session" | "overlay_key"; user: AuthenticatedUser | null }
  | { ok: false; response: NextResponse }
> {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    select: { id: true, ownerId: true, overlayAccessKey: true },
  });

  if (!tournament) {
    return {
      ok: false,
      response: NextResponse.json({ success: false, error: "Tournament not found" }, { status: 404 }),
    };
  }

  const providedKey =
    req.nextUrl.searchParams.get("key")?.trim() ||
    req.headers.get("x-overlay-key")?.trim() ||
    null;

  if (providedKey && tournament.overlayAccessKey && safeEqualStrings(providedKey, tournament.overlayAccessKey)) {
    return { ok: true, via: "overlay_key", user: null };
  }

  const user = await getAuthenticatedUser(req);
  if (user && (user.role === "SUPER_ADMIN" || tournament.ownerId === user.id)) {
    return { ok: true, via: "session", user };
  }

  if (user) {
    await recordAuditLog({
      userId: user.id,
      actorLabel: user.username,
      action: "overlay.access_denied",
      resourceType: "Tournament",
      resourceId: tournamentId,
      headers: req.headers,
      success: false,
      detail: `Cross-tenant overlay/SSE access denied`,
    });
    return {
      ok: false,
      response: NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 }),
    };
  }

  return {
    ok: false,
    response: NextResponse.json(
      { success: false, error: "Overlay access key or authentication required" },
      { status: 401 },
    ),
  };
}

export async function assertGroupAccess(req: NextRequest, groupId: string) {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { id: true, tournamentId: true },
  });
  if (!group) {
    return {
      ok: false as const,
      response: NextResponse.json({ success: false, error: "Group not found" }, { status: 404 }),
    };
  }
  const access = await assertTournamentAccess(req, group.tournamentId);
  if (!access.ok) return access;
  return { ok: true as const, user: access.user, group };
}

export async function assertMatchAccess(req: NextRequest, matchId: string) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true, groupId: true, group: { select: { tournamentId: true } } },
  });
  if (!match) {
    return {
      ok: false as const,
      response: NextResponse.json({ success: false, error: "Match not found" }, { status: 404 }),
    };
  }
  const access = await assertTournamentAccess(req, match.group.tournamentId);
  if (!access.ok) return access;
  return { ok: true as const, user: access.user, match, tournamentId: match.group.tournamentId };
}

export async function assertTeamAccess(req: NextRequest, teamId: string) {
  const team = await prisma.team.findUnique({
    where: { id: teamId },
    select: { id: true, tournamentId: true },
  });
  if (!team) {
    return {
      ok: false as const,
      response: NextResponse.json({ success: false, error: "Team not found" }, { status: 404 }),
    };
  }
  const access = await assertTournamentAccess(req, team.tournamentId);
  if (!access.ok) return access;
  return { ok: true as const, user: access.user, team };
}

export async function assertPlayerAccess(req: NextRequest, playerId: string) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth;

  const player = await prisma.player.findUnique({
    where: { id: playerId },
    select: { id: true, ownerId: true },
  });
  if (!player) {
    return {
      ok: false as const,
      response: NextResponse.json({ success: false, error: "Player not found" }, { status: 404 }),
    };
  }
  if (auth.user.role !== "SUPER_ADMIN" && player.ownerId !== auth.user.id) {
    return {
      ok: false as const,
      response: NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 }),
    };
  }
  return { ok: true as const, user: auth.user, player };
}

export async function assertSpotlightAccess(req: NextRequest, configId: string) {
  const config = await prisma.spotlightConfiguration.findUnique({
    where: { id: configId },
    select: { id: true, tournamentId: true },
  });
  if (!config) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { success: false, error: "Spotlight configuration not found" },
        { status: 404 },
      ),
    };
  }
  const access = await assertTournamentAccess(req, config.tournamentId);
  if (!access.ok) return access;
  return { ok: true as const, user: access.user, config };
}

interface CachedBridgeAuth {
  tokenId: string;
  actor: string;
  userId: string;
  tournamentId: string;
  expiresAtMs: number;
  lastUsedDbAtMs: number;
}

const BRIDGE_TOKEN_CACHE_TTL_MS = 15_000;
const BRIDGE_LAST_USED_THROTTLE_MS = 60_000;
const BRIDGE_TOKEN_CACHE = new Map<string, CachedBridgeAuth>();

export function invalidateBridgeTokenCache(tokenId?: string) {
  if (!tokenId) {
    BRIDGE_TOKEN_CACHE.clear();
    return;
  }
  for (const [k, v] of BRIDGE_TOKEN_CACHE.entries()) {
    if (v.tokenId === tokenId) BRIDGE_TOKEN_CACHE.delete(k);
  }
}

/**
 * Verifies telemetry ingest authorization for a specific tournament (or auto-resolves
 * the token owner's active tournament when `tournamentId` is omitted in Direct Mejichan mode):
 *  1. Checks per-user `UserBridgeToken` (with 15s in-memory TTL cache to keep live race ingest <1ms).
 *  2. Falls back to global `BRIDGE_INGEST_TOKEN` for Super Admin / legacy single-bridge setups.
 */
export async function verifyTenantBridgeToken(
  req: NextRequest,
  tournamentId?: string | null,
): Promise<
  | { ok: true; actor: string; userId?: string; tournamentId: string }
  | { ok: false; status: number; error: string }
> {
  const authHeader = req.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  const headerToken =
    req.headers.get("x-bridge-token")?.trim() ||
    req.headers.get("x-plugin-token")?.trim() ||
    null;
  const queryToken = req.nextUrl.searchParams.get("token")?.trim() || null;
  const candidate = bearer || headerToken || queryToken;
  const requestedTournamentId = tournamentId?.trim() || null;

  if (candidate) {
    const tokenHash = hashOpaqueToken(candidate);
    const cacheKey = `${tokenHash}:${requestedTournamentId ?? "AUTO"}`;
    const nowMs = Date.now();
    const cached = BRIDGE_TOKEN_CACHE.get(cacheKey);
    if (cached && cached.expiresAtMs > nowMs) {
      if (nowMs - cached.lastUsedDbAtMs >= BRIDGE_LAST_USED_THROTTLE_MS) {
        cached.lastUsedDbAtMs = nowMs;
        void prisma.userBridgeToken
          .update({ where: { id: cached.tokenId }, data: { lastUsedAt: new Date(nowMs) } })
          .catch(() => {});
      }
      return {
        ok: true,
        actor: cached.actor,
        userId: cached.userId,
        tournamentId: cached.tournamentId,
      };
    }

    const userToken = await prisma.userBridgeToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (userToken) {
      if (userToken.revokedAt || userToken.user.status !== "ACTIVE") {
        invalidateBridgeTokenCache(userToken.id);
        return { ok: false, status: 401, error: "Bridge token revoked or account inactive" };
      }

      let resolvedTournamentId = requestedTournamentId;
      if (resolvedTournamentId) {
        const tournament = await prisma.tournament.findUnique({
          where: { id: resolvedTournamentId },
          select: { id: true, ownerId: true },
        });
        if (!tournament) {
          return { ok: false, status: 404, error: "Tournament not found" };
        }
        if (userToken.user.role !== "SUPER_ADMIN" && tournament.ownerId !== userToken.userId) {
          await recordAuditLog({
            userId: userToken.userId,
            actorLabel: userToken.user.username,
            action: "bridge.tenant_denied",
            resourceType: "Tournament",
            resourceId: resolvedTournamentId,
            headers: req.headers,
            success: false,
            detail: "User bridge token attempted telemetry ingest for another user's tournament",
          });
          return { ok: false, status: 403, error: "Bridge token not authorized for this tournament" };
        }
      } else {
        // Direct mode convenience: automatically pick the token owner's active/latest tournament
        const whereOwned =
          userToken.user.role === "SUPER_ADMIN" ? {} : { ownerId: userToken.userId };
        const activeTournament =
          (await prisma.tournament.findFirst({
            where: { ...whereOwned, status: "ACTIVE" },
            orderBy: { updatedAt: "desc" },
            select: { id: true },
          })) ??
          (await prisma.tournament.findFirst({
            where: whereOwned,
            orderBy: { updatedAt: "desc" },
            select: { id: true },
          }));

        if (!activeTournament) {
          return {
            ok: false,
            status: 404,
            error: "No tournament found for this account. Create a tournament first.",
          };
        }
        resolvedTournamentId = activeTournament.id;
      }

      if (BRIDGE_TOKEN_CACHE.size > 500) {
        BRIDGE_TOKEN_CACHE.clear();
      }
      BRIDGE_TOKEN_CACHE.set(cacheKey, {
        tokenId: userToken.id,
        actor: userToken.user.username,
        userId: userToken.userId,
        tournamentId: resolvedTournamentId,
        expiresAtMs: nowMs + BRIDGE_TOKEN_CACHE_TTL_MS,
        lastUsedDbAtMs: nowMs,
      });

      void prisma.userBridgeToken
        .update({ where: { id: userToken.id }, data: { lastUsedAt: new Date(nowMs) } })
        .catch(() => {});

      return {
        ok: true,
        actor: userToken.user.username,
        userId: userToken.userId,
        tournamentId: resolvedTournamentId,
      };
    }
  }

  // Fallback to global BRIDGE_INGEST_TOKEN (legacy / super-admin bridge)
  const legacy = verifyBridgeToken(req);
  if (!legacy.ok) return legacy;
  if (!requestedTournamentId) {
    return {
      ok: false,
      status: 400,
      error: "tournamentId is required when using global bridge token",
    };
  }
  return { ok: true, actor: "global-bridge", tournamentId: requestedTournamentId };
}
