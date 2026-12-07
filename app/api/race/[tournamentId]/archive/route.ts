import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { assertTournamentAccess } from "@/lib/auth";
import { realtimeHub } from "@/lib/events";
import {
  RaceResultArchiveCreateSchema,
  RaceResultArchiveUpdateSchema,
} from "@/lib/validations";

export const dynamic = "force-dynamic";

/**
 * Manual Race Result Recording & Archive API.
 * Strictly archival/documentation: NEVER mutates Match status, OfficialMatchResult, or standings.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tournamentId: string }> },
) {
  try {
    const { tournamentId } = await params;
    const access = await assertTournamentAccess(req, tournamentId);
    if (!access.ok) return access.response;

    const matchId = req.nextUrl.searchParams.get("matchId");

    const archives = await prisma.raceResultArchive.findMany({
      where: {
        tournamentId,
        ...(matchId ? { matchId } : {}),
      },
      orderBy: [{ raceDate: "desc" }, { createdAt: "desc" }],
      take: 50,
    });

    return NextResponse.json({ success: true, data: archives });
  } catch (error) {
    console.error("Failed to fetch race result archives:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load race result archives" },
      { status: 500 },
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tournamentId: string }> },
) {
  const { tournamentId } = await params;
  const access = await assertTournamentAccess(req, tournamentId);
  if (!access.ok) return access.response;
  const auth = { ok: true as const, actor: access.user.username };

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = RaceResultArchiveCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid archive payload",
      },
      { status: 400 },
    );
  }

  const d = parsed.data;
  const created = await prisma.raceResultArchive.create({
    data: {
      tournamentId,
      matchId: d.matchId ?? null,
      raceNumber: d.raceNumber,
      raceTitle: d.raceTitle ?? null,
      trackName: d.trackName ?? null,
      raceType: d.raceType ?? null,
      distance: d.distance ?? null,
      weather: d.weather ?? null,
      trackCondition: d.trackCondition ?? null,
      raceDate: d.raceDate ? new Date(d.raceDate) : new Date(),
      recordedBy: auth.actor,
      committeeNotes: d.committeeNotes ?? null,
      entries: d.entries as unknown as Prisma.InputJsonValue,
      telemetryRef: d.telemetryRef
        ? (d.telemetryRef as unknown as Prisma.InputJsonValue)
        : Prisma.JsonNull,
    },
  });

  realtimeHub.broadcast(tournamentId, "archive_updated", {
    archiveId: created.id,
    matchId: created.matchId,
  });

  return NextResponse.json({ success: true, data: created });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ tournamentId: string }> },
) {
  const { tournamentId } = await params;
  const access = await assertTournamentAccess(req, tournamentId);
  if (!access.ok) return access.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = RaceResultArchiveUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid update payload",
      },
      { status: 400 },
    );
  }

  const { archiveId, ...rest } = parsed.data;
  const existing = await prisma.raceResultArchive.findFirst({
    where: { id: archiveId, tournamentId },
  });
  if (!existing) {
    return NextResponse.json(
      { success: false, error: "Archive record not found" },
      { status: 404 },
    );
  }

  const updated = await prisma.raceResultArchive.update({
    where: { id: existing.id },
    data: {
      ...(rest.matchId !== undefined ? { matchId: rest.matchId } : {}),
      ...(rest.raceNumber !== undefined ? { raceNumber: rest.raceNumber } : {}),
      ...(rest.raceTitle !== undefined ? { raceTitle: rest.raceTitle } : {}),
      ...(rest.trackName !== undefined ? { trackName: rest.trackName } : {}),
      ...(rest.raceType !== undefined ? { raceType: rest.raceType } : {}),
      ...(rest.distance !== undefined ? { distance: rest.distance } : {}),
      ...(rest.weather !== undefined ? { weather: rest.weather } : {}),
      ...(rest.trackCondition !== undefined ? { trackCondition: rest.trackCondition } : {}),
      ...(rest.raceDate ? { raceDate: new Date(rest.raceDate) } : {}),
      ...(rest.committeeNotes !== undefined ? { committeeNotes: rest.committeeNotes } : {}),
      ...(rest.entries !== undefined
        ? { entries: rest.entries as unknown as Prisma.InputJsonValue }
        : {}),
      recordedBy: access.user.username,
    },
  });

  realtimeHub.broadcast(tournamentId, "archive_updated", {
    archiveId: updated.id,
    matchId: updated.matchId,
  });

  return NextResponse.json({ success: true, data: updated });
}
