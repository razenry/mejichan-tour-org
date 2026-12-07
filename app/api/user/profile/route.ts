import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { validateSafeImageUrl } from "@/lib/security/uploadValidation";
import { recordAuditLog } from "@/lib/security/audit";

const ProfileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[a-zA-Z0-9_.-]+$/)
    .optional(),
  avatarUrl: z.string().max(600_000).nullable().optional(),
});

export async function PUT(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Data profil tidak valid" },
      { status: 400 },
    );
  }

  let validatedAvatar: string | null | undefined = undefined;
  if (parsed.data.avatarUrl !== undefined) {
    const check = validateSafeImageUrl(parsed.data.avatarUrl);
    if (!check.ok) {
      return NextResponse.json({ success: false, error: check.error }, { status: 400 });
    }
    validatedAvatar = check.value;
  }

  if (parsed.data.username) {
    const conflict = await prisma.user.findFirst({
      where: {
        id: { not: auth.user.id },
        username: { equals: parsed.data.username, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (conflict) {
      return NextResponse.json({ success: false, error: "Username sudah dipakai." }, { status: 409 });
    }
  }

  const updated = await prisma.user.update({
    where: { id: auth.user.id },
    data: {
      ...(parsed.data.username !== undefined ? { username: parsed.data.username } : {}),
      ...(validatedAvatar !== undefined ? { avatarUrl: validatedAvatar } : {}),
    },
    select: {
      id: true,
      username: true,
      email: true,
      avatarUrl: true,
      role: true,
      status: true,
    },
  });

  await recordAuditLog({
    userId: auth.user.id,
    actorLabel: updated.username,
    action: "user.profile_updated",
    headers: req.headers,
    success: true,
  });

  return NextResponse.json({ success: true, user: updated });
}
