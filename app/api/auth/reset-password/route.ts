import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  hashOpaqueToken,
  hashPassword,
  validatePasswordStrength,
} from "@/lib/security/password";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";
import { recordAuditLog } from "@/lib/security/audit";

const ResetSchema = z.object({
  token: z.string().trim().min(10).max(200),
  newPassword: z.string().min(10).max(128),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = await checkRateLimit(`auth:reset:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: `Terlalu banyak percobaan. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ResetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Token atau password baru tidak valid" }, { status: 400 });
  }

  const pwCheck = validatePasswordStrength(parsed.data.newPassword);
  if (!pwCheck.ok) {
    return NextResponse.json({ success: false, error: pwCheck.error }, { status: 400 });
  }

  const tokenHash = hashOpaqueToken(parsed.data.token);
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (
    !record ||
    record.purpose !== "PASSWORD_RESET" ||
    record.usedAt ||
    record.expiresAt.getTime() < Date.now()
  ) {
    return NextResponse.json(
      { success: false, error: "Token reset password tidak valid atau sudah kadaluarsa." },
      { status: 400 },
    );
  }

  const nextHash = await hashPassword(parsed.data.newPassword);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash: nextHash },
    }),
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.userSession.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    userId: record.userId,
    actorLabel: record.user.username,
    action: "auth.password_reset_completed",
    headers: req.headers,
    success: true,
    detail: "Password reset via token; all sessions revoked",
  });

  return NextResponse.json({ success: true, message: "Password berhasil direset. Silakan login kembali." });
}
