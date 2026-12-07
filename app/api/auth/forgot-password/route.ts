import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateOpaqueToken, hashOpaqueToken } from "@/lib/security/password";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";
import { recordAuditLog } from "@/lib/security/audit";
import { sendTransactionalMail } from "@/lib/security/mailer";

const ForgotSchema = z.object({
  email: z.string().trim().email("Format email tidak valid").max(160),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = await checkRateLimit(`auth:forgot:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: `Terlalu banyak permintaan reset password. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ForgotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Email tidak valid" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  // Uniform response to prevent email enumeration
  if (user && user.status !== "SUSPENDED") {
    const rawToken = generateOpaqueToken(24);
    await prisma.verificationToken.create({
      data: {
        userId: user.id,
        purpose: "PASSWORD_RESET",
        tokenHash: hashOpaqueToken(rawToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      },
    });

    const baseUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
    await sendTransactionalMail({
      to: user.email,
      subject: "Reset Password — Uma Musume League",
      text: `Gunakan token berikut untuk mereset password Anda (berlaku 1 jam): ${rawToken}`,
      actionUrl: `${baseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`,
    });

    await recordAuditLog({
      userId: user.id,
      actorLabel: user.username,
      action: "auth.forgot_password_requested",
      headers: req.headers,
      success: true,
    });
  }

  return NextResponse.json({
    success: true,
    message: "Jika email terdaftar, tautan reset password telah dikirim.",
  });
}
