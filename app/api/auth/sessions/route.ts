import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  const sessions = await prisma.userSession.findMany({
    where: {
      userId: auth.user.id,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { lastSeenAt: "desc" },
    select: {
      id: true,
      ipAddress: true,
      userAgent: true,
      createdAt: true,
      lastSeenAt: true,
      expiresAt: true,
    },
  });

  return NextResponse.json({
    success: true,
    data: sessions.map((s) => ({
      ...s,
      isCurrent: s.id === auth.user.sessionId,
    })),
  });
}

const RevokeSchema = z.object({
  sessionId: z.string().min(1),
});

export async function DELETE(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = RevokeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "sessionId is required" }, { status: 400 });
  }

  const updated = await prisma.userSession.updateMany({
    where: {
      id: parsed.data.sessionId,
      userId: auth.user.id,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });

  if (updated.count === 0) {
    return NextResponse.json({ success: false, error: "Session not found" }, { status: 404 });
  }

  await recordAuditLog({
    userId: auth.user.id,
    actorLabel: auth.user.username,
    action: "auth.session_revoked",
    resourceType: "UserSession",
    resourceId: parsed.data.sessionId,
    headers: req.headers,
    success: true,
  });

  return NextResponse.json({ success: true });
}
