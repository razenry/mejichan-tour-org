import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyTenantBridgeToken } from "@/lib/auth";
import { parseTelemetry, type TelemetryMessage } from "@/lib/telemetry/schema";
import { raceSessionStore } from "@/lib/race-engine/sessionStore";

const IngestEnvelopeSchema = z.object({
  tournamentId: z.string().min(1).max(64),
  matchId: z.string().min(1).max(64).optional().nullable(),
  message: z.unknown(),
});

const BatchEnvelopeSchema = z.object({
  tournamentId: z.string().min(1).max(64).optional().nullable(),
  matchId: z.string().min(1).max(64).optional().nullable(),
  batch: z.array(z.unknown()).min(1).max(32),
});

/**
 * Supports THREE ingest modes seamlessly with sub-millisecond hot path:
 *  1. Direct Mejichan Batch Mode (lowest online VPS latency — 1 Keep-Alive POST per burst):
 *     POST /api/telemetry/ingest[?tournamentId=<id>]
 *     Body: { batch: TelemetryMessage[] }
 *
 *  2. Direct Mejichan Single Mode:
 *     POST /api/telemetry/ingest[?tournamentId=<id>&matchId=<id>]
 *     Body: Raw TelemetryMessage JSON directly from Hachimi-Edge (winhttp.dll)
 *
 *  3. Local Race Bridge Envelope Mode (backward-compatible):
 *     POST /api/telemetry/ingest
 *     Body: { tournamentId, matchId?, message: TelemetryMessage }
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const queryTournamentId =
    req.nextUrl.searchParams.get("tournamentId")?.trim() ||
    req.nextUrl.searchParams.get("t")?.trim() ||
    null;
  const queryMatchId = req.nextUrl.searchParams.get("matchId")?.trim() || null;

  let requestedTournamentId: string | null = queryTournamentId;
  let matchId: string | null = queryMatchId;
  let rawMessages: unknown[] = [];

  const batchParsed = BatchEnvelopeSchema.safeParse(body);
  if (batchParsed.success) {
    requestedTournamentId = batchParsed.data.tournamentId ?? queryTournamentId;
    matchId = batchParsed.data.matchId ?? queryMatchId;
    rawMessages = batchParsed.data.batch;
  } else {
    const envParsed = IngestEnvelopeSchema.safeParse(body);
    if (envParsed.success) {
      requestedTournamentId = envParsed.data.tournamentId;
      matchId = envParsed.data.matchId ?? queryMatchId;
      rawMessages = [envParsed.data.message];
    } else {
      rawMessages = [body];
    }
  }

  const auth = await verifyTenantBridgeToken(req, requestedTournamentId);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const validMessages: TelemetryMessage[] = [];
  let firstError: string | null = null;
  for (const raw of rawMessages) {
    const parsed = parseTelemetry(raw);
    if (parsed.ok) {
      validMessages.push(parsed.message);
    } else if (!firstError) {
      firstError = parsed.error;
    }
  }

  if (validMessages.length === 0) {
    return NextResponse.json(
      { success: false, error: firstError || "Invalid telemetry message" },
      { status: 400 },
    );
  }

  let lastResult = null;
  for (const msg of validMessages) {
    lastResult = await raceSessionStore.ingestTelemetry(auth.tournamentId, msg, { matchId });
  }

  return NextResponse.json({
    success: true,
    data: {
      tournamentId: auth.tournamentId,
      accepted: validMessages.length,
      status: lastResult!.state.status,
      simulated: lastResult!.state.simulated,
      lastSeq: lastResult!.state.lastSeq,
      dbSessionId: lastResult!.dbSessionId,
      counters: lastResult!.state.counters,
    },
  });
}
