import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createUserSession, setUserSessionCookie } from "@/lib/auth";
import { verifyPassword } from "@/lib/security/password";
import { checkRateLimit, getClientIp, resetRateLimit } from "@/lib/security/rateLimit";
import { recordAuditLog } from "@/lib/security/audit";

const LoginSchema = z.object({
  identifier: z.string().trim().min(1, "Username atau email wajib diisi").max(160),
  password: z.string().min(1, "Password wajib diisi").max(128),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Input login tidak valid" },
      { status: 400 },
    );
  }

  const identifier = parsed.data.identifier.toLowerCase();
  const ipRate = await checkRateLimit(`auth:login:ip:${ip}`, 20, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return NextResponse.json(
      { success: false, error: `Terlalu banyak percobaan login. Coba lagi dalam ${ipRate.retryAfterSec} detik.` },
      { status: 429, headers: { "Retry-After": String(ipRate.retryAfterSec) } },
    );
  }

  const acctRate = await checkRateLimit(`auth:login:acct:${ip}:${identifier}`, 5, 15 * 60 * 1000);
  if (!acctRate.allowed) {
    await recordAuditLog({
      actorLabel: identifier,
      action: "auth.login_rate_limited",
      headers: req.headers,
      success: false,
      detail: `Blocked brute-force attempt (retryAfter=${acctRate.retryAfterSec}s)`,
    });
    return NextResponse.json(
      { success: false, error: `Akun dikunci sementara karena gagal login berulang. Coba lagi dalam ${acctRate.retryAfterSec} detik.` },
      { status: 429, headers: { "Retry-After": String(acctRate.retryAfterSec) } },
    );
  }

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: identifier },
        { username: { equals: parsed.data.identifier, mode: "insensitive" } },
      ],
    },
  });

  const valid = user ? await verifyPassword(user.passwordHash, parsed.data.password) : false;
  if (!user || !valid) {
    await recordAuditLog({
      userId: user?.id ?? null,
      actorLabel: identifier,
      action: "auth.login_failed",
      headers: req.headers,
      success: false,
      detail: "Invalid credentials",
    });
    return NextResponse.json(
      { success: false, error: "Username/email atau password salah." },
      { status: 401 },
    );
  }

  if (user.status === "SUSPENDED") {
    await recordAuditLog({
      userId: user.id,
      actorLabel: user.username,
      action: "auth.login_blocked_suspended",
      headers: req.headers,
      success: false,
    });
    return NextResponse.json(
      { success: false, error: "Akun Anda sedang dinonaktifkan. Hubungi Super Admin." },
      { status: 403 },
    );
  }

  if (user.status === "PENDING_VERIFICATION") {
    return NextResponse.json(
      { success: false, error: "Email Anda belum diverifikasi. Periksa tautan verifikasi." },
      { status: 403 },
    );
  }

  await resetRateLimit(`auth:login:acct:${ip}:${identifier}`);
  const session = await createUserSession(user.id, req.headers);
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  await recordAuditLog({
    userId: user.id,
    actorLabel: user.username,
    action: "auth.login_success",
    headers: req.headers,
    success: true,
  });

  const res = NextResponse.json({
    success: true,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      avatarUrl: user.avatarUrl,
      role: user.role,
      status: user.status,
    },
  });
  setUserSessionCookie(res, session.rawToken, req);
  return res;
}
