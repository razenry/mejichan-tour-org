import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clearAllAuthCookies, getAuthenticatedUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/security/audit";

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (user?.sessionId) {
    await prisma.userSession
      .update({
        where: { id: user.sessionId },
        data: { revokedAt: new Date() },
      })
      .catch(() => {});

    await recordAuditLog({
      userId: user.id,
      actorLabel: user.username,
      action: "auth.logout",
      headers: req.headers,
      success: true,
    });
  }

  const res = NextResponse.json({ success: true });
  clearAllAuthCookies(res);
  return res;
}
