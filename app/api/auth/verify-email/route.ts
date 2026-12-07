import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashOpaqueToken } from "@/lib/security/password";
import { recordAuditLog } from "@/lib/security/audit";

const VerifySchema = z.object({
  token: z.string().trim().min(10).max(200),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = VerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Token verifikasi tidak valid" }, { status: 400 });
  }

  const tokenHash = hashOpaqueToken(parsed.data.token);
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (
    !record ||
    record.purpose !== "EMAIL_VERIFY" ||
    record.usedAt ||
    record.expiresAt.getTime() < Date.now()
  ) {
    return NextResponse.json(
      { success: false, error: "Token verifikasi tidak valid atau kadaluarsa." },
      { status: 400 },
    );
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: {
        emailVerifiedAt: new Date(),
        ...(record.user.status === "PENDING_VERIFICATION" ? { status: "ACTIVE" } : {}),
      },
    }),
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    userId: record.userId,
    actorLabel: record.user.username,
    action: "auth.email_verified",
    headers: req.headers,
    success: true,
  });

  return NextResponse.json({ success: true, message: "Email berhasil diverifikasi." });
}
