import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;

  const limit = Math.min(200, Math.max(10, Number(req.nextUrl.searchParams.get("limit") || 60)));
  const logs = await prisma.securityAuditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      userId: true,
      actorLabel: true,
      action: true,
      resourceType: true,
      resourceId: true,
      ipAddress: true,
      success: true,
      detail: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ success: true, data: logs });
}
