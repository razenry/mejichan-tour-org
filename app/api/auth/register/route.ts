import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createUserSession, setUserSessionCookie } from "@/lib/auth";
import {
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
  validatePasswordStrength,
} from "@/lib/security/password";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";
import { recordAuditLog } from "@/lib/security/audit";
import { getDefaultUserConfig } from "@/lib/security/userConfigDefaults";
import { sendTransactionalMail } from "@/lib/security/mailer";

const RegisterSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username minimal 3 karakter")
    .max(32, "Username maksimal 32 karakter")
    .regex(/^[a-zA-Z0-9_.-]+$/, "Username hanya boleh huruf, angka, titik, garis bawah, atau strip"),
  email: z.string().trim().email("Format email tidak valid").max(160),
  password: z.string().min(10).max(128),
  inviteCode: z.string().trim().max(64).optional().nullable(),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = await checkRateLimit(`auth:register:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: `Terlalu banyak percobaan registrasi. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Data registrasi tidak valid" },
      { status: 400 },
    );
  }

  const pwCheck = validatePasswordStrength(parsed.data.password);
  if (!pwCheck.ok) {
    return NextResponse.json({ success: false, error: pwCheck.error }, { status: 400 });
  }

  const settings = await prisma.systemSetting.upsert({
    where: { id: "global" },
    update: {},
    create: { id: "global", registrationMode: "OPEN", requireEmailVerification: false },
  });

  if (settings.registrationMode === "ADMIN_ONLY") {
    return NextResponse.json(
      { success: false, error: "Registrasi publik sedang ditutup. Hubungi Super Admin untuk pembuatan akun." },
      { status: 403 },
    );
  }

  let inviteRecordId: string | null = null;
  if (settings.registrationMode === "INVITE_ONLY") {
    const code = parsed.data.inviteCode?.trim();
    if (!code) {
      return NextResponse.json(
        { success: false, error: "Kode undangan (invite code) wajib diisi." },
        { status: 403 },
      );
    }
    const invite = await prisma.inviteCode.findUnique({ where: { code } });
    if (
      !invite ||
      invite.revokedAt ||
      (invite.expiresAt && invite.expiresAt.getTime() < Date.now()) ||
      invite.usedCount >= invite.maxUses
    ) {
      return NextResponse.json(
        { success: false, error: "Kode undangan tidak valid, kadaluarsa, atau sudah habis." },
        { status: 403 },
      );
    }
    inviteRecordId = invite.id;
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const normalizedUsername = parsed.data.username;

  const existing = await prisma.user.findFirst({
    where: {
      OR: [
        { email: normalizedEmail },
        { username: { equals: normalizedUsername, mode: "insensitive" } },
      ],
    },
    select: { id: true, email: true, username: true },
  });

  if (existing) {
    return NextResponse.json(
      { success: false, error: "Username atau email sudah terdaftar." },
      { status: 409 },
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const defaults = getDefaultUserConfig();
  const needsEmailVerify = settings.requireEmailVerification;

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        username: normalizedUsername,
        email: normalizedEmail,
        passwordHash,
        role: "USER",
        status: needsEmailVerify ? "PENDING_VERIFICATION" : "ACTIVE",
        emailVerifiedAt: needsEmailVerify ? null : new Date(),
        config: {
          create: {
            overlayTheme: defaults.overlayTheme,
            overlayLayout: defaults.overlayLayout,
            obsSettings: defaults.obsSettings,
            tournamentSettings: defaults.tournamentSettings,
            hachimiConfig: defaults.hachimiConfig,
            racePreferences: defaults.racePreferences,
            resultPreferences: defaults.resultPreferences,
            uiPreferences: defaults.uiPreferences,
          },
        },
      },
    });

    if (inviteRecordId) {
      await tx.inviteCode.update({
        where: { id: inviteRecordId },
        data: { usedCount: { increment: 1 } },
      });
    }

    return user;
  });

  // Always issue an email verification token for verification flow
  const rawVerifyToken = generateOpaqueToken(24);
  await prisma.verificationToken.create({
    data: {
      userId: created.id,
      purpose: "EMAIL_VERIFY",
      tokenHash: hashOpaqueToken(rawVerifyToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  const baseUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
  await sendTransactionalMail({
    to: created.email,
    subject: "Verifikasi Akun Uma Musume League",
    text: `Halo ${created.username}, verifikasi email Anda dengan token: ${rawVerifyToken}`,
    actionUrl: `${baseUrl}/login?verifyToken=${encodeURIComponent(rawVerifyToken)}`,
  });

  await recordAuditLog({
    userId: created.id,
    actorLabel: created.username,
    action: "auth.register",
    headers: req.headers,
    success: true,
    detail: needsEmailVerify ? "Registered (pending email verification)" : "Registered (active)",
  });

  const res = NextResponse.json(
    {
      success: true,
      requiresVerification: needsEmailVerify,
      user: {
        id: created.id,
        username: created.username,
        email: created.email,
        role: created.role,
        status: created.status,
      },
    },
    { status: 201 },
  );

  if (!needsEmailVerify) {
    const session = await createUserSession(created.id, req.headers);
    setUserSessionCookie(res, session.rawToken, req);
  }

  return res;
}
