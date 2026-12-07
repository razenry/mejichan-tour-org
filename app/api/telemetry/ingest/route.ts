import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyTenantBridgeToken } from "@/lib/auth";
import { parseTelemetry } from "@/lib/telemetry/schema";
import { raceSessionStore } from "@/lib/race-engine/sessionStore";

const IngestEnvelopeSchema = z.object({
  tournamentId: z.string().min(1).max(64),
  matchId: z.string().min(1).max(64).optional().nullable(),
  message: z.unknown(),
});

/**
 * Supports TWO ingest modes seamlessly:
 *  1. Direct Mejichan Mode (zero Local Bridge required):
 *     POST /api/telemetry/ingest[?tournamentId=<id>&matchId=<id>]
 *     Header: Authorization: Bearer <personal-bridge-token>
 *     Body: Raw TelemetryMessage JSON directly from Hachimi-Edge (winhttp.dll)
 *     If `tournamentId` is omitted, automatically routes to the token owner's active tournament.
 *
 *  2. Local Race Bridge Envelope Mode (backward-compatible):
 *     POST /api/telemetry/ingest
 *     Header: Authorization: Bearer <bridge-token>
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
  let rawMessage: unknown = body;

  const envParsed = IngestEnvelopeSchema.safeParse(body);
  if (envParsed.success) {
    requestedTournamentId = envParsed.data.tournamentId;
    matchId = envParsed.data.matchId ?? queryMatchId;
    rawMessage = envParsed.data.message;
  }

  const auth = await verifyTenantBridgeToken(req, requestedTournamentId);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const tel = parseTelemetry(rawMessage);
  if (!tel.ok) {
    return NextResponse.json({ success: false, error: tel.error }, { status: 400 });
  }

  const result = await raceSessionStore.ingestTelemetry(auth.tournamentId, tel.message, {
    matchId,
  });

  return NextResponse.json({
    success: true,
    data: {
      tournamentId: auth.tournamentId,
      status: result.state.status,
      simulated: result.state.simulated,
      lastSeq: result.state.lastSeq,
      dbSessionId: result.dbSessionId,
      counters: result.state.counters,
    },
  });
}
