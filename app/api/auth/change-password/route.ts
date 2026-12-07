import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import {
  hashPassword,
  validatePasswordStrength,
  verifyPassword,
} from "@/lib/security/password";
import { recordAuditLog } from "@/lib/security/audit";

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(10).max(128),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ChangePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Input ubah password tidak valid" }, { status: 400 });
  }

  const pwCheck = validatePasswordStrength(parsed.data.newPassword);
  if (!pwCheck.ok) {
    return NextResponse.json({ success: false, error: pwCheck.error }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: auth.user.id } });
  if (!user) {
    return NextResponse.json({ success: false, error: "Akun tidak ditemukan" }, { status: 404 });
  }

  const valid = await verifyPassword(user.passwordHash, parsed.data.currentPassword);
  if (!valid) {
    await recordAuditLog({
      userId: user.id,
      actorLabel: user.username,
      action: "auth.change_password_failed",
      headers: req.headers,
      success: false,
      detail: "Current password mismatch",
    });
    return NextResponse.json({ success: false, error: "Password saat ini salah." }, { status: 401 });
  }

  const nextHash = await hashPassword(parsed.data.newPassword);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: nextHash },
    }),
    // Revoke all other sessions except the current one
    prisma.userSession.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
        ...(auth.user.sessionId ? { id: { not: auth.user.sessionId } } : {}),
      },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    userId: user.id,
    actorLabel: user.username,
    action: "auth.change_password_success",
    headers: req.headers,
    success: true,
  });

  return NextResponse.json({ success: true, message: "Password berhasil diubah." });
}
