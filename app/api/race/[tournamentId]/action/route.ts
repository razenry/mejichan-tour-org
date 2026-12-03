import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyOperatorRequest } from "@/lib/auth";
import { realtimeHub } from "@/lib/events";
import { prisma } from "@/lib/prisma";
import { raceSessionStore } from "@/lib/race-engine/sessionStore";
import {
  confirmOfficialResultInDb,
  correctOfficialResultInDb,
} from "@/lib/race-engine/repository";

const ActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm_mapping"), matchId: z.string().min(1).optional() }),
  z.object({ action: z.literal("mark_countdown") }),
  z.object({ action: z.literal("invalidate"), reason: z.string().trim().min(3).max(200) }),
  z.object({ action: z.literal("reset") }),
  z.object({ action: z.literal("check_stale"), staleAfterMs: z.number().int().min(500).max(60000).optional() }),
  z.object({
    action: z.literal("confirm_result"),
    matchId: z.string().min(1),
    order: z.array(z.string().min(1)).min(1).max(18),
    origin: z.enum(["telemetry_confirmed", "manual"]).default("telemetry_confirmed"),
  }),
  z.object({
    action: z.literal("correct_result"),
    matchId: z.string().min(1),
    newOrder: z.array(z.string().min(1)).min(1).max(18),
    reason: z.string().trim().min(3).max(300),
  }),
]);

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tournamentId: string }> },
) {
  const auth = verifyOperatorRequest(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message ?? "Invalid action" },
      { status: 400 },
    );
  }

  const { tournamentId } = await params;
  const nowMs = Date.now();
  const data = parsed.data;

  switch (data.action) {
    case "confirm_mapping": {
      const res = await raceSessionStore.dispatch(
        tournamentId,
        { type: "operator_confirm_mapping", atMs: nowMs },
        { matchId: data.matchId },
      );
      return NextResponse.json({ success: true, data: res.state });
    }
    case "mark_countdown": {
      const res = await raceSessionStore.dispatch(tournamentId, {
        type: "operator_mark_countdown",
        atMs: nowMs,
      });
      return NextResponse.json({ success: true, data: res.state });
    }
    case "invalidate": {
      const res = await raceSessionStore.dispatch(tournamentId, {
        type: "operator_invalidate",
        atMs: nowMs,
        reason: data.reason,
      });
      return NextResponse.json({ success: true, data: res.state });
    }
    case "reset": {
      const res = await raceSessionStore.dispatch(tournamentId, {
        type: "operator_reset",
        atMs: nowMs,
      });
      return NextResponse.json({ success: true, data: res.state });
    }
    case "check_stale": {
      const res = await raceSessionStore.checkStale(tournamentId, data.staleAfterMs);
      return NextResponse.json({ success: true, data: res.state });
    }
    case "confirm_result": {
      const out = await confirmOfficialResultInDb({
        tournamentId,
        matchId: data.matchId,
        order: data.order,
        origin: data.origin,
        actor: auth.actor,
      });
      if (!out.ok) {
        return NextResponse.json({ success: false, error: out.error }, { status: 400 });
      }
      await prisma.match.update({
        where: { id: data.matchId },
        data: { status: "Completed" },
      });
      realtimeHub.broadcast(tournamentId, "results_updated", {
        matchId: data.matchId,
        version: out.result.version,
      });
      return NextResponse.json({ success: true, data: out.result });
    }
    case "correct_result": {
      const out = await correctOfficialResultInDb({
        tournamentId,
        matchId: data.matchId,
        newOrder: data.newOrder,
        reason: data.reason,
        actor: auth.actor,
      });
      if (!out.ok) {
        return NextResponse.json({ success: false, error: out.error }, { status: 400 });
      }
      realtimeHub.broadcast(tournamentId, "results_updated", {
        matchId: data.matchId,
        version: out.result.version,
      });
      return NextResponse.json({ success: true, data: out.result, correction: out.correction });
    }
  }
}
