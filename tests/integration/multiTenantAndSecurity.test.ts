import { afterAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE_NAME } from "@/lib/auth";
import { hashPassword, validatePasswordStrength, verifyPassword } from "@/lib/security/password";
import { validateSafeImageUrl } from "@/lib/security/uploadValidation";
import { clearDevMailOutbox, getDevMailOutbox } from "@/lib/security/mailer";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutAllPost } from "@/app/api/auth/logout-all/route";
import { POST as forgotPost } from "@/app/api/auth/forgot-password/route";
import { POST as resetPost } from "@/app/api/auth/reset-password/route";
import { GET as meGet } from "@/app/api/auth/me/route";
import { GET as configGet, PUT as configPut, POST as configPost } from "@/app/api/user/config/route";
import { POST as bridgeTokenPost } from "@/app/api/user/bridge-tokens/route";
import { GET as tournamentsGet, POST as tournamentsPost } from "@/app/api/tournaments/route";
import { GET as tournamentByIdGet, PUT as tournamentByIdPut, DELETE as tournamentByIdDelete } from "@/app/api/tournaments/[id]/route";
import { GET as overlayGet } from "@/app/api/overlay/[tournamentId]/route";
import { GET as realtimeGet } from "@/app/api/realtime/route";
import { POST as ingestPost } from "@/app/api/telemetry/ingest/route";
import { GET as adminUsersGet } from "@/app/api/admin/users/route";
import { GET as manifestGet } from "@/app/api/installer/manifest/route";
import { TELEMETRY_SCHEMA_VERSION } from "@/lib/telemetry/schema";

const suffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
const createdUserIds: string[] = [];
const createdTournamentIds: string[] = [];

function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get("set-cookie") || "";
  const match = setCookie.match(new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`));
  if (!match) throw new Error(`Missing ${SESSION_COOKIE_NAME} cookie in response`);
  return `${SESSION_COOKIE_NAME}=${match[1]}`;
}

function makeJsonReq(url: string, method: string, body?: unknown, cookie?: string, extraHeaders?: Record<string, string>) {
  return new NextRequest(url, {
    method,
    headers: {
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
      ...(extraHeaders ?? {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

afterAll(async () => {
  if (createdTournamentIds.length > 0) {
    await prisma.tournament.deleteMany({ where: { id: { in: createdTournamentIds } } });
  }
  if (createdUserIds.length > 0) {
    await prisma.securityAuditLog.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
});

describe("Multi-Tenant Isolation, Security, Auth & Installer Manifest QA", () => {
  it("hashes passwords with Argon2id/scrypt (never plaintext) and rejects SVG XSS uploads", async () => {
    expect(validatePasswordStrength("weak").ok).toBe(false);
    expect(validatePasswordStrength("StrongPass2026").ok).toBe(true);

    const hash = await hashPassword("StrongPass2026");
    expect(hash).not.toContain("StrongPass2026");
    expect(hash.startsWith("$argon2") || hash.startsWith("$scrypt$")).toBe(true);
    expect(await verifyPassword(hash, "StrongPass2026")).toBe(true);
    expect(await verifyPassword(hash, "WrongPass2026")).toBe(false);

    expect(validateSafeImageUrl("data:image/svg+xml;base64,PHN2Zz4=").ok).toBe(false);
    expect(validateSafeImageUrl("javascript:alert(1)").ok).toBe(false);
    expect(validateSafeImageUrl("data:image/png;base64,iVBORw0KGgo=").ok).toBe(true);
  });

  it("isolates User A & User B workspaces, configs, tournaments, overlays, SSE, bridge tokens, and enforces RBAC", async () => {
    const emailA = `usera_${suffix}@example.test`;
    const emailB = `userb_${suffix}@example.test`;

    // 1. Register User A & User B concurrently
    const [regA, regB] = await Promise.all([
      registerPost(
        makeJsonReq("http://localhost:3000/api/auth/register", "POST", {
          username: `usera_${suffix}`,
          email: emailA,
          password: "UserAPass2026!",
        }),
      ),
      registerPost(
        makeJsonReq("http://localhost:3000/api/auth/register", "POST", {
          username: `userb_${suffix}`,
          email: emailB,
          password: "UserBPass2026!",
        }),
      ),
    ]);
    expect(regA.status).toBe(201);
    expect(regB.status).toBe(201);

    const jsonA = await regA.json();
    const jsonB = await regB.json();
    createdUserIds.push(jsonA.user.id, jsonB.user.id);

    const cookieA = extractSessionCookie(regA);
    const cookieB = extractSessionCookie(regB);

    // 2. Verify isolated UserConfig (User A changes theme -> User B remains default)
    const putCfgA = await configPut(
      makeJsonReq(
        "http://localhost:3000/api/user/config",
        "PUT",
        { overlayTheme: { preset: "ocean" }, hachimiConfig: { bridgePort: 49999 } },
        cookieA,
      ),
    );
    expect(putCfgA.status).toBe(200);

    const getCfgA = await (await configGet(makeJsonReq("http://localhost:3000/api/user/config", "GET", undefined, cookieA))).json();
    const getCfgB = await (await configGet(makeJsonReq("http://localhost:3000/api/user/config", "GET", undefined, cookieB))).json();
    expect(getCfgA.data.overlayTheme.preset).toBe("ocean");
    expect(getCfgA.data.hachimiConfig.bridgePort).toBe(49999);
    expect(getCfgB.data.overlayTheme.preset).toBe("broadcast-dark");
    expect(getCfgB.data.hachimiConfig.bridgePort).toBe(47821);

    // Reset User A config to default
    const resetCfgA = await (
      await configPost(makeJsonReq("http://localhost:3000/api/user/config", "POST", { action: "reset" }, cookieA))
    ).json();
    expect(resetCfgA.data.overlayTheme.preset).toBe("broadcast-dark");

    // 3. User A creates Tournament A -> User B cannot list, read, edit, delete, or view overlay/SSE
    const createTourA = await tournamentsPost(
      makeJsonReq("http://localhost:3000/api/tournaments", "POST", { name: `Cup A ${suffix}` }, cookieA),
    );
    expect(createTourA.status).toBe(201);
    const tourA = (await createTourA.json()).data;
    createdTournamentIds.push(tourA.id);
    expect(tourA.ownerId).toBe(jsonA.user.id);
    expect(typeof tourA.overlayAccessKey).toBe("string");

    // User B lists tournaments -> must NOT see Tournament A
    const listB = await (await tournamentsGet(makeJsonReq("http://localhost:3000/api/tournaments", "GET", undefined, cookieB))).json();
    expect(listB.data.some((t: { id: string }) => t.id === tourA.id)).toBe(false);

    // Anti-IDOR checks: User B blocked with 403 on GET / PUT / DELETE Tournament A
    const idorGet = await tournamentByIdGet(
      makeJsonReq(`http://localhost:3000/api/tournaments/${tourA.id}`, "GET", undefined, cookieB),
      { params: Promise.resolve({ id: tourA.id }) },
    );
    expect(idorGet.status).toBe(403);

    const idorPut = await tournamentByIdPut(
      makeJsonReq(`http://localhost:3000/api/tournaments/${tourA.id}`, "PUT", { name: "Hacked" }, cookieB),
      { params: Promise.resolve({ id: tourA.id }) },
    );
    expect(idorPut.status).toBe(403);

    const idorDel = await tournamentByIdDelete(
      makeJsonReq(`http://localhost:3000/api/tournaments/${tourA.id}`, "DELETE", undefined, cookieB),
      { params: Promise.resolve({ id: tourA.id }) },
    );
    expect(idorDel.status).toBe(403);

    // Overlay access: User B without key -> 403; Unauth without key -> 401; Unauth WITH valid ?key -> 200
    const ovB = await overlayGet(
      makeJsonReq(`http://localhost:3000/api/overlay/${tourA.id}`, "GET", undefined, cookieB),
      { params: Promise.resolve({ tournamentId: tourA.id }) },
    );
    expect(ovB.status).toBe(403);

    const ovAnon = await overlayGet(
      makeJsonReq(`http://localhost:3000/api/overlay/${tourA.id}`, "GET"),
      { params: Promise.resolve({ tournamentId: tourA.id }) },
    );
    expect(ovAnon.status).toBe(401);

    const ovKeyOk = await overlayGet(
      makeJsonReq(`http://localhost:3000/api/overlay/${tourA.id}?key=${tourA.overlayAccessKey}`, "GET"),
      { params: Promise.resolve({ tournamentId: tourA.id }) },
    );
    expect(ovKeyOk.status).toBe(200);

    // SSE Realtime isolation: User B blocked on Tournament A & wildcard *
    const sseCross = await realtimeGet(
      makeJsonReq(`http://localhost:3000/api/realtime?tournamentId=${tourA.id}`, "GET", undefined, cookieB),
    );
    expect(sseCross.status).toBe(403);

    const sseWild = await realtimeGet(
      makeJsonReq("http://localhost:3000/api/realtime?tournamentId=*", "GET", undefined, cookieB),
    );
    expect(sseWild.status).toBe(403);

    // 4. Personal Bridge Token tenant isolation
    const tokARes = await bridgeTokenPost(
      makeJsonReq("http://localhost:3000/api/user/bridge-tokens", "POST", { label: "PC A" }, cookieA),
    );
    const tokBRes = await bridgeTokenPost(
      makeJsonReq("http://localhost:3000/api/user/bridge-tokens", "POST", { label: "PC B" }, cookieB),
    );
    const tokenA = (await tokARes.json()).token as string;
    const tokenB = (await tokBRes.json()).token as string;

    const hbMsg = {
      schemaVersion: TELEMETRY_SCHEMA_VERSION,
      type: "heartbeat",
      source: { kind: "simulator", version: "qa", simulated: true },
      sessionId: `mt-${suffix}`,
      seq: 0,
      sentAtMs: Date.now(),
      unavailableFields: [],
    };

    // User B's bridge token CANNOT ingest telemetry into Tournament A
    const crossIngest = await ingestPost(
      makeJsonReq(
        "http://localhost:3000/api/telemetry/ingest",
        "POST",
        { tournamentId: tourA.id, message: hbMsg },
        undefined,
        { "x-bridge-token": tokenB },
      ),
    );
    expect(crossIngest.status).toBe(403);

    // User A's bridge token CAN ingest telemetry into Tournament A
    const ownIngest = await ingestPost(
      makeJsonReq(
        "http://localhost:3000/api/telemetry/ingest",
        "POST",
        { tournamentId: tourA.id, message: hbMsg },
        undefined,
        { "x-bridge-token": tokenA },
      ),
    );
    expect(ownIngest.status).toBe(200);

    // 5. RBAC: regular user blocked from /api/admin/users (403)
    const nonAdmin = await adminUsersGet(
      makeJsonReq("http://localhost:3000/api/admin/users", "GET", undefined, cookieA),
    );
    expect(nonAdmin.status).toBe(403);

    // 6. Logout-all revokes existing session cookie immediately
    const logoutAll = await logoutAllPost(
      makeJsonReq("http://localhost:3000/api/auth/logout-all", "POST", undefined, cookieA),
    );
    expect(logoutAll.status).toBe(200);
    const meAfterLogout = await (
      await meGet(makeJsonReq("http://localhost:3000/api/auth/me", "GET", undefined, cookieA))
    ).json();
    expect(meAfterLogout.authenticated).toBe(false);

    // 7. Forgot & Reset Password flow
    clearDevMailOutbox();
    const forgotRes = await forgotPost(
      makeJsonReq("http://localhost:3000/api/auth/forgot-password", "POST", { email: emailA }),
    );
    expect(forgotRes.status).toBe(200);
    const mail = getDevMailOutbox().find((m) => m.to === emailA && m.actionUrl?.includes("token="));
    expect(mail).toBeTruthy();
    const resetToken = new URL(mail!.actionUrl!).searchParams.get("token")!;

    const resetRes = await resetPost(
      makeJsonReq("http://localhost:3000/api/auth/reset-password", "POST", {
        token: resetToken,
        newPassword: "NewUserAPass2026!",
      }),
    );
    expect(resetRes.status).toBe(200);

    const loginNew = await loginPost(
      makeJsonReq("http://localhost:3000/api/auth/login", "POST", {
        identifier: emailA,
        password: "NewUserAPass2026!",
      }),
    );
    expect(loginNew.status).toBe(200);
  });

  it("enforces login brute-force rate limiting (429) and serves secret-free installer manifest", async () => {
    const targetEmail = `ratelimit_${suffix}@example.test`;
    const fakeIp = `198.51.100.${Math.floor(Math.random() * 200) + 10}`;
    let lastStatus = 0;

    for (let i = 0; i < 6; i++) {
      const res = await loginPost(
        makeJsonReq(
          "http://localhost:3000/api/auth/login",
          "POST",
          { identifier: targetEmail, password: "WrongPassword123" },
          undefined,
          { "x-forwarded-for": fakeIp },
        ),
      );
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);

    const manRes = await manifestGet();
    expect(manRes.status).toBe(200);
    const manJson = await manRes.json();
    expect(manJson.manifest.securityPolicy.containsSecrets).toBe(false);
    expect(manJson.manifest.components[0].sha256).toHaveLength(64);
  });
});
