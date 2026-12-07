import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { assertTournamentAccess } from "@/lib/auth";
import { realtimeHub } from "@/lib/events";
import { prisma } from "@/lib/prisma";
import { raceSessionStore } from "@/lib/race-engine/sessionStore";

const MappingSchema = z.object({
  matchId: z.string().min(1),
  confirmSession: z.boolean().default(true),
  mappings: z
    .array(
      z.object({
        participantId: z.string().min(1),
        gate: z.number().int().min(1).max(18),
        detectedCharaName: z.string().min(1).max(80),
        detectedTrainerName: z.string().max(80).optional().nullable(),
        detectedCharaId: z.number().int().positive().optional().nullable(),
        confidence: z.enum(["exact", "suggested", "manual", "confirmed"]).default("confirmed"),
      }),
    )
    .min(1)
    .max(18),
});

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

  const parsed = MappingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message ?? "Invalid mapping payload" },
      { status: 400 },
    );
  }

  const { matchId, confirmSession, mappings } = parsed.data;

  const gates = mappings.map((m) => m.gate);
  const pids = mappings.map((m) => m.participantId);
  if (new Set(gates).size !== gates.length || new Set(pids).size !== pids.length) {
    return NextResponse.json(
      { success: false, error: "Duplicate gate or participantId in mapping" },
      { status: 400 },
    );
  }

  const dbSessionId = raceSessionStore.getRuntimeMeta(tournamentId).dbSessionId;

  const saved = await prisma.$transaction(async (tx) => {
    await tx.gameIdentityMapping.deleteMany({ where: { matchId } });
    const rows = [];
    for (const m of mappings) {
      rows.push(
        await tx.gameIdentityMapping.create({
          data: {
            tournamentId,
            matchId,
            raceSessionId: dbSessionId,
            participantId: m.participantId,
            gate: m.gate,
            detectedCharaName: m.detectedCharaName,
            detectedTrainerName: m.detectedTrainerName ?? null,
            detectedCharaId: m.detectedCharaId ?? null,
            confidence: m.confidence,
            confirmed: confirmSession,
            confirmedBy: confirmSession ? auth.actor : null,
            confirmedAt: confirmSession ? new Date() : null,
          },
        }),
      );
    }
    return rows;
  });

  raceSessionStore.setMatchId(tournamentId, matchId);
  if (confirmSession) {
    await raceSessionStore.dispatch(
      tournamentId,
      { type: "operator_confirm_mapping", atMs: Date.now() },
      { matchId },
    );
  }

  realtimeHub.broadcast(tournamentId, "race_mapping_updated", { matchId, count: saved.length });
  return NextResponse.json({ success: true, data: saved });
}
