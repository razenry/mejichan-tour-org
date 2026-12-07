import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/security/audit";

const UpdateUserSchema = z.object({
  role: z.enum(["USER", "SUPER_ADMIN"]).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "PENDING_VERIFICATION"]).optional(),
  revokeSessions: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;

  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = UpdateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Invalid update payload" }, { status: 400 });
  }

  // Prevent Super Admin from demoting or suspending themselves
  if (id === auth.user.id && (parsed.data.role === "USER" || parsed.data.status === "SUSPENDED")) {
    return NextResponse.json(
      { success: false, error: "Tidak dapat menonaktifkan atau menurunkan role akun Anda sendiri." },
      { status: 400 },
    );
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(parsed.data.role ? { role: parsed.data.role } : {}),
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      ...(parsed.data.status === "ACTIVE" && !target.emailVerifiedAt
        ? { emailVerifiedAt: new Date() }
        : {}),
    },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      status: true,
      updatedAt: true,
    },
  });

  if (parsed.data.revokeSessions || parsed.data.status === "SUSPENDED") {
    await prisma.userSession.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  await recordAuditLog({
    userId: auth.user.id,
    actorLabel: auth.user.username,
    action: "admin.user_updated",
    resourceType: "User",
    resourceId: id,
    headers: req.headers,
    success: true,
    detail: `role=${updated.role} status=${updated.status}`,
  });

  return NextResponse.json({ success: true, data: updated });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (id === auth.user.id) {
    return NextResponse.json(
      { success: false, error: "Tidak dapat menghapus akun Super Admin Anda sendiri." },
      { status: 400 },
    );
  }

  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, username: true } });
  if (!target) {
    return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
  }

  await prisma.user.delete({ where: { id } });

  await recordAuditLog({
    userId: auth.user.id,
    actorLabel: auth.user.username,
    action: "admin.user_deleted",
    resourceType: "User",
    resourceId: id,
    headers: req.headers,
    success: true,
    detail: `Deleted user ${target.username}`,
  });

  return NextResponse.json({ success: true });
}
