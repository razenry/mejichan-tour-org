import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";
import { generateOpaqueToken } from "@/lib/security/password";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;

  const [settings, userCount, activeUsers, tournamentCount, archiveCount, activeSessions, invites] =
    await Promise.all([
      prisma.systemSetting.upsert({
        where: { id: "global" },
        update: {},
        create: { id: "global", registrationMode: "OPEN", requireEmailVerification: false },
      }),
      prisma.user.count(),
      prisma.user.count({ where: { status: "ACTIVE" } }),
      prisma.tournament.count(),
      prisma.raceResultArchive.count(),
      prisma.userSession.count({ where: { revokedAt: null, expiresAt: { gt: new Date() } } }),
      prisma.inviteCode.findMany({
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          code: true,
          maxUses: true,
          usedCount: true,
          expiresAt: true,
          revokedAt: true,
          createdAt: true,
        },
      }),
    ]);

  return NextResponse.json({
    success: true,
    data: {
      settings,
      stats: {
        userCount,
        activeUsers,
        tournamentCount,
        archiveCount,
        activeSessions,
      },
      invites,
    },
  });
}

const UpdateSettingsSchema = z.object({
  registrationMode: z.enum(["OPEN", "INVITE_ONLY", "ADMIN_ONLY"]).optional(),
  requireEmailVerification: z.boolean().optional(),
  installerLatestVersion: z.string().trim().min(1).max(40).optional(),
});

export async function PUT(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = UpdateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Invalid system settings payload" }, { status: 400 });
  }

  const updated = await prisma.systemSetting.upsert({
    where: { id: "global" },
    update: parsed.data,
    create: {
      id: "global",
      registrationMode: parsed.data.registrationMode ?? "OPEN",
      requireEmailVerification: parsed.data.requireEmailVerification ?? false,
      installerLatestVersion: parsed.data.installerLatestVersion ?? "1.0.0",
    },
  });

  await recordAuditLog({
    userId: auth.user.id,
    actorLabel: auth.user.username,
    action: "admin.settings_updated",
    headers: req.headers,
    success: true,
    detail: `registrationMode=${updated.registrationMode} verify=${updated.requireEmailVerification}`,
  });

  return NextResponse.json({ success: true, data: updated });
}

const CreateInviteSchema = z.object({
  maxUses: z.number().int().min(1).max(100).default(5),
  expiresInDays: z.number().int().min(1).max(365).default(30),
});

export async function POST(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const parsed = CreateInviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Invalid invite payload" }, { status: 400 });
  }

  const code = `UML-${generateOpaqueToken(6).toUpperCase()}`;
  const invite = await prisma.inviteCode.create({
    data: {
      code,
      createdById: auth.user.id,
      maxUses: parsed.data.maxUses,
      expiresAt: new Date(Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000),
    },
  });

  await recordAuditLog({
    userId: auth.user.id,
    actorLabel: auth.user.username,
    action: "admin.invite_created",
    resourceType: "InviteCode",
    resourceId: invite.id,
    headers: req.headers,
    success: true,
    detail: `code=${invite.code} maxUses=${invite.maxUses}`,
  });

  return NextResponse.json({ success: true, data: invite }, { status: 201 });
}
