import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { invalidateBridgeTokenCache, requireUser } from "@/lib/auth";
import { generateOpaqueToken, hashOpaqueToken } from "@/lib/security/password";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  const tokens = await prisma.userBridgeToken.findMany({
    where: { userId: auth.user.id, revokedAt: null },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      label: true,
      tokenPrefix: true,
      lastUsedAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ success: true, data: tokens });
}

const CreateTokenSchema = z.object({
  label: z.string().trim().min(1, "Label token wajib diisi").max(60),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = CreateTokenSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || "Invalid label" }, { status: 400 });
  }

  const activeCount = await prisma.userBridgeToken.count({
    where: { userId: auth.user.id, revokedAt: null },
  });
  if (activeCount >= 10) {
    return NextResponse.json(
      { success: false, error: "Maksimal 10 Bridge Token aktif per akun." },
      { status: 400 },
    );
  }

  const rawToken = `uml_br_${generateOpaqueToken(28)}`;
  const tokenPrefix = rawToken.slice(0, 14);
  const tokenHash = hashOpaqueToken(rawToken);

  const created = await prisma.userBridgeToken.create({
    data: {
      userId: auth.user.id,
      label: parsed.data.label,
      tokenPrefix,
      tokenHash,
    },
    select: {
      id: true,
      label: true,
      tokenPrefix: true,
      createdAt: true,
    },
  });

  await recordAuditLog({
    userId: auth.user.id,
    actorLabel: auth.user.username,
    action: "bridge_token.created",
    resourceType: "UserBridgeToken",
    resourceId: created.id,
    headers: req.headers,
    success: true,
    detail: `Label: ${created.label}`,
  });

  // Plaintext token returned ONCE only
  return NextResponse.json(
    { success: true, data: created, token: rawToken },
    { status: 201 },
  );
}

const DeleteSchema = z.object({ tokenId: z.string().min(1) });

export async function DELETE(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = DeleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "tokenId is required" }, { status: 400 });
  }

  const updated = await prisma.userBridgeToken.updateMany({
    where: {
      id: parsed.data.tokenId,
      userId: auth.user.id,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });

  if (updated.count === 0) {
    return NextResponse.json({ success: false, error: "Token not found" }, { status: 404 });
  }

  invalidateBridgeTokenCache(parsed.data.tokenId);

  await recordAuditLog({
    userId: auth.user.id,
    actorLabel: auth.user.username,
    action: "bridge_token.revoked",
    resourceType: "UserBridgeToken",
    resourceId: parsed.data.tokenId,
    headers: req.headers,
    success: true,
  });

  return NextResponse.json({ success: true });
}
