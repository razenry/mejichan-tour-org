import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/security/rateLimit";

export interface AuditLogInput {
  userId?: string | null;
  actorLabel: string;
  action: string;
  resourceType?: string | null;
  resourceId?: string | null;
  headers?: Headers;
  success?: boolean;
  detail?: string | null;
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    const ipAddress = input.headers ? getClientIp(input.headers) : null;
    const userAgent = input.headers?.get("user-agent")?.slice(0, 240) ?? null;
    await prisma.securityAuditLog.create({
      data: {
        userId: input.userId ?? null,
        actorLabel: input.actorLabel.slice(0, 120),
        action: input.action.slice(0, 80),
        resourceType: input.resourceType?.slice(0, 60) ?? null,
        resourceId: input.resourceId?.slice(0, 120) ?? null,
        ipAddress,
        userAgent,
        success: input.success ?? true,
        detail: input.detail?.slice(0, 400) ?? null,
      },
    });
  } catch (err) {
    // Audit logging should never crash primary auth flows
    if (process.env.NODE_ENV !== "test") {
      console.error("[audit] failed to write SecurityAuditLog:", err);
    }
  }
}
