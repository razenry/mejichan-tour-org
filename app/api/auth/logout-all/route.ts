import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clearAllAuthCookies, requireUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/security/audit";

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  const updated = await prisma.userSession.updateMany({
    where: { userId: auth.user.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  await recordAuditLog({
    userId: auth.user.id,
    actorLabel: auth.user.username,
    action: "auth.logout_all",
    headers: req.headers,
    success: true,
    detail: `Revoked ${updated.count} active sessions`,
  });

  const res = NextResponse.json({ success: true, revokedCount: updated.count });
  clearAllAuthCookies(res);
  return res;
}
