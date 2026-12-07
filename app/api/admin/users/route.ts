import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";
import { hashPassword, validatePasswordStrength } from "@/lib/security/password";
import { getDefaultUserConfig } from "@/lib/security/userConfigDefaults";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      username: true,
      email: true,
      avatarUrl: true,
      role: true,
      status: true,
      emailVerifiedAt: true,
      lastLoginAt: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: {
          tournaments: true,
          sessions: { where: { revokedAt: null, expiresAt: { gt: new Date() } } },
          bridgeTokens: { where: { revokedAt: null } },
        },
      },
    },
  });

  return NextResponse.json({ success: true, data: users });
}

const CreateUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[a-zA-Z0-9_.-]+$/),
  email: z.string().trim().email().max(160),
  password: z.string().min(10).max(128),
  role: z.enum(["USER", "SUPER_ADMIN"]).default("USER"),
  status: z.enum(["ACTIVE", "SUSPENDED", "PENDING_VERIFICATION"]).default("ACTIVE"),
});

export async function POST(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = CreateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Invalid user payload" },
      { status: 400 },
    );
  }

  const pw = validatePasswordStrength(parsed.data.password);
  if (!pw.ok) {
    return NextResponse.json({ success: false, error: pw.error }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const conflict = await prisma.user.findFirst({
    where: {
      OR: [
        { email },
        { username: { equals: parsed.data.username, mode: "insensitive" } },
      ],
    },
    select: { id: true },
  });
  if (conflict) {
    return NextResponse.json({ success: false, error: "Username atau email sudah ada." }, { status: 409 });
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const defaults = getDefaultUserConfig();
  const created = await prisma.user.create({
    data: {
      username: parsed.data.username,
      email,
      passwordHash,
      role: parsed.data.role,
      status: parsed.data.status,
      emailVerifiedAt: parsed.data.status === "ACTIVE" ? new Date() : null,
      config: {
        create: {
          overlayTheme: defaults.overlayTheme as Prisma.InputJsonValue,
          overlayLayout: defaults.overlayLayout as Prisma.InputJsonValue,
          obsSettings: defaults.obsSettings as Prisma.InputJsonValue,
          tournamentSettings: defaults.tournamentSettings as Prisma.InputJsonValue,
          hachimiConfig: defaults.hachimiConfig as Prisma.InputJsonValue,
          racePreferences: defaults.racePreferences as Prisma.InputJsonValue,
          resultPreferences: defaults.resultPreferences as Prisma.InputJsonValue,
          uiPreferences: defaults.uiPreferences as Prisma.InputJsonValue,
        },
      },
    },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      status: true,
      createdAt: true,
    },
  });

  await recordAuditLog({
    userId: auth.user.id,
    actorLabel: auth.user.username,
    action: "admin.user_created",
    resourceType: "User",
    resourceId: created.id,
    headers: req.headers,
    success: true,
    detail: `Created ${created.username} (${created.role})`,
  });

  return NextResponse.json({ success: true, data: created }, { status: 201 });
}
