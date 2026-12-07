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

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const envParsed = IngestEnvelopeSchema.safeParse(body);
  if (!envParsed.success) {
    return NextResponse.json(
      { success: false, error: "Invalid ingest envelope" },
      { status: 400 },
    );
  }

  const auth = await verifyTenantBridgeToken(req, envParsed.data.tournamentId);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  const tel = parseTelemetry(envParsed.data.message);
  if (!tel.ok) {
    return NextResponse.json({ success: false, error: tel.error }, { status: 400 });
  }

  const result = await raceSessionStore.ingestTelemetry(
    envParsed.data.tournamentId,
    tel.message,
    { matchId: envParsed.data.matchId },
  );

  return NextResponse.json({
    success: true,
    data: {
      status: result.state.status,
      simulated: result.state.simulated,
      lastSeq: result.state.lastSeq,
      dbSessionId: result.dbSessionId,
      counters: result.state.counters,
    },
  });
}
