import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import {
  getDefaultUserConfig,
  mergeUserConfig,
  UserConfigPatchSchema,
  UserConfigPayloadSchema,
  type UserConfigPayload,
} from "@/lib/security/userConfigDefaults";
import { recordAuditLog } from "@/lib/security/audit";

export const dynamic = "force-dynamic";

async function ensureUserConfig(userId: string) {
  const existing = await prisma.userConfig.findUnique({ where: { userId } });
  if (existing) return existing;
  const defaults = getDefaultUserConfig();
  return prisma.userConfig.create({
    data: {
      userId,
      overlayTheme: defaults.overlayTheme as Prisma.InputJsonValue,
      overlayLayout: defaults.overlayLayout as Prisma.InputJsonValue,
      obsSettings: defaults.obsSettings as Prisma.InputJsonValue,
      tournamentSettings: defaults.tournamentSettings as Prisma.InputJsonValue,
      hachimiConfig: defaults.hachimiConfig as Prisma.InputJsonValue,
      racePreferences: defaults.racePreferences as Prisma.InputJsonValue,
      resultPreferences: defaults.resultPreferences as Prisma.InputJsonValue,
      uiPreferences: defaults.uiPreferences as Prisma.InputJsonValue,
    },
  });
}

function toPayload(row: Awaited<ReturnType<typeof ensureUserConfig>>): UserConfigPayload {
  return UserConfigPayloadSchema.parse({
    overlayTheme: row.overlayTheme,
    overlayLayout: row.overlayLayout,
    obsSettings: row.obsSettings,
    tournamentSettings: row.tournamentSettings,
    hachimiConfig: row.hachimiConfig,
    racePreferences: row.racePreferences,
    resultPreferences: row.resultPreferences,
    uiPreferences: row.uiPreferences,
  });
}

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  const row = await ensureUserConfig(auth.user.id);
  return NextResponse.json({
    success: true,
    data: toPayload(row),
    updatedAt: row.updatedAt,
  });
}

export async function PUT(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = UserConfigPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Invalid config payload" },
      { status: 400 },
    );
  }

  const row = await ensureUserConfig(auth.user.id);
  const merged = mergeUserConfig(toPayload(row), parsed.data);

  const updated = await prisma.userConfig.update({
    where: { userId: auth.user.id },
    data: {
      overlayTheme: merged.overlayTheme as Prisma.InputJsonValue,
      overlayLayout: merged.overlayLayout as Prisma.InputJsonValue,
      obsSettings: merged.obsSettings as Prisma.InputJsonValue,
      tournamentSettings: merged.tournamentSettings as Prisma.InputJsonValue,
      hachimiConfig: merged.hachimiConfig as Prisma.InputJsonValue,
      racePreferences: merged.racePreferences as Prisma.InputJsonValue,
      resultPreferences: merged.resultPreferences as Prisma.InputJsonValue,
      uiPreferences: merged.uiPreferences as Prisma.InputJsonValue,
    },
  });

  return NextResponse.json({
    success: true,
    data: toPayload(updated),
    updatedAt: updated.updatedAt,
  });
}

const ActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("reset") }),
  z.object({ action: z.literal("export") }),
  z.object({ action: z.literal("import"), config: z.unknown() }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Invalid config action" }, { status: 400 });
  }

  if (parsed.data.action === "export") {
    const row = await ensureUserConfig(auth.user.id);
    await recordAuditLog({
      userId: auth.user.id,
      actorLabel: auth.user.username,
      action: "config.exported",
      headers: req.headers,
      success: true,
    });
    return NextResponse.json({
      success: true,
      exportedAt: new Date().toISOString(),
      schemaVersion: 1,
      config: toPayload(row),
    });
  }

  if (parsed.data.action === "reset") {
    const defaults = getDefaultUserConfig();
    const updated = await prisma.userConfig.upsert({
      where: { userId: auth.user.id },
      update: {
        overlayTheme: defaults.overlayTheme as Prisma.InputJsonValue,
        overlayLayout: defaults.overlayLayout as Prisma.InputJsonValue,
        obsSettings: defaults.obsSettings as Prisma.InputJsonValue,
        tournamentSettings: defaults.tournamentSettings as Prisma.InputJsonValue,
        hachimiConfig: defaults.hachimiConfig as Prisma.InputJsonValue,
        racePreferences: defaults.racePreferences as Prisma.InputJsonValue,
        resultPreferences: defaults.resultPreferences as Prisma.InputJsonValue,
        uiPreferences: defaults.uiPreferences as Prisma.InputJsonValue,
      },
      create: {
        userId: auth.user.id,
        overlayTheme: defaults.overlayTheme as Prisma.InputJsonValue,
        overlayLayout: defaults.overlayLayout as Prisma.InputJsonValue,
        obsSettings: defaults.obsSettings as Prisma.InputJsonValue,
        tournamentSettings: defaults.tournamentSettings as Prisma.InputJsonValue,
        hachimiConfig: defaults.hachimiConfig as Prisma.InputJsonValue,
        racePreferences: defaults.racePreferences as Prisma.InputJsonValue,
        resultPreferences: defaults.resultPreferences as Prisma.InputJsonValue,
        uiPreferences: defaults.uiPreferences as Prisma.InputJsonValue,
      },
    });
    await recordAuditLog({
      userId: auth.user.id,
      actorLabel: auth.user.username,
      action: "config.reset_default",
      headers: req.headers,
      success: true,
    });
    return NextResponse.json({ success: true, data: toPayload(updated) });
  }

  // Import validated JSON configuration
  const validatedImport = UserConfigPayloadSchema.safeParse(parsed.data.config);
  if (!validatedImport.success) {
    return NextResponse.json(
      { success: false, error: "Format JSON konfigurasi tidak valid." },
      { status: 400 },
    );
  }
  const imp = validatedImport.data;
  const updated = await prisma.userConfig.upsert({
    where: { userId: auth.user.id },
    update: {
      overlayTheme: imp.overlayTheme as Prisma.InputJsonValue,
      overlayLayout: imp.overlayLayout as Prisma.InputJsonValue,
      obsSettings: imp.obsSettings as Prisma.InputJsonValue,
      tournamentSettings: imp.tournamentSettings as Prisma.InputJsonValue,
      hachimiConfig: imp.hachimiConfig as Prisma.InputJsonValue,
      racePreferences: imp.racePreferences as Prisma.InputJsonValue,
      resultPreferences: imp.resultPreferences as Prisma.InputJsonValue,
      uiPreferences: imp.uiPreferences as Prisma.InputJsonValue,
    },
    create: {
      userId: auth.user.id,
      overlayTheme: imp.overlayTheme as Prisma.InputJsonValue,
      overlayLayout: imp.overlayLayout as Prisma.InputJsonValue,
      obsSettings: imp.obsSettings as Prisma.InputJsonValue,
      tournamentSettings: imp.tournamentSettings as Prisma.InputJsonValue,
      hachimiConfig: imp.hachimiConfig as Prisma.InputJsonValue,
      racePreferences: imp.racePreferences as Prisma.InputJsonValue,
      resultPreferences: imp.resultPreferences as Prisma.InputJsonValue,
      uiPreferences: imp.uiPreferences as Prisma.InputJsonValue,
    },
  });

  await recordAuditLog({
    userId: auth.user.id,
    actorLabel: auth.user.username,
    action: "config.imported",
    headers: req.headers,
    success: true,
  });

  return NextResponse.json({ success: true, data: toPayload(updated) });
}
