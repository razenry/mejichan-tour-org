import { NextRequest, NextResponse } from "next/server";
import { realtimeHub } from "@/lib/events";
import { assertOverlayOrUserAccess, requireSuperAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const tournamentId = searchParams.get("tournamentId")?.trim() || "";

  if (!tournamentId || tournamentId === "*") {
    // Wildcard SSE subscription across all tenants is strictly SUPER_ADMIN only
    const adminAuth = await requireSuperAdmin(req);
    if (!adminAuth.ok) {
      return NextResponse.json(
        { success: false, error: "tournamentId and valid authorization required" },
        { status: adminAuth.response.status },
      );
    }
  } else {
    const access = await assertOverlayOrUserAccess(req, tournamentId);
    if (!access.ok) return access.response;
  }

  const scopedId = tournamentId || "*";
  const encoder = new TextEncoder();

  let unsubscribe: (() => void) | null = null;
  let heartbeatInterval: NodeJS.Timeout | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const initialPayload = `data: ${JSON.stringify({ type: "connected", tournamentId: scopedId, timestamp: Date.now() })}\n\n`;
      controller.enqueue(encoder.encode(initialPayload));

      unsubscribe = realtimeHub.subscribe(scopedId, (event) => {
        try {
          const payload = `data: ${JSON.stringify(event)}\n\n`;
          controller.enqueue(encoder.encode(payload));
        } catch (err) {
          console.error("Error enqueuing realtime event:", err);
        }
      });

      // Heartbeat comment ping every 15s to maintain persistent HTTP connection in OBS Browser CEF
      heartbeatInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": heartbeat\n\n"));
        } catch {
          if (heartbeatInterval) clearInterval(heartbeatInterval);
        }
      }, 15000);
    },
    cancel() {
      if (unsubscribe) unsubscribe();
      if (heartbeatInterval) clearInterval(heartbeatInterval);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
