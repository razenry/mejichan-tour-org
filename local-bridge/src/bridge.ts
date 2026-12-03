import http from "node:http";
import crypto from "node:crypto";
import { MAX_MESSAGE_BYTES, parseTelemetry, type TelemetryMessage } from "../../lib/telemetry/schema";

export interface BridgeConfig {
  listenHost: string;
  listenPort: number;
  targetUrl: string;
  tournamentId: string;
  matchId?: string;
  bridgeToken?: string;
  localPluginToken?: string;
  maxBufferSize: number;
  flushIntervalMs: number;
}

export interface BridgeStatus {
  startedAtMs: number;
  listenAddress: string;
  targetUrl: string;
  tournamentId: string;
  bufferedCount: number;
  forwardedCount: number;
  droppedOldestCount: number;
  rejectedCount: number;
  duplicateCount: number;
  lastForwardAtMs: number | null;
  lastError: string | null;
  backendHealthy: boolean;
}

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/**
 * Local Race Bridge core:
 *  - Receives raw telemetry from the Hachimi plugin (or simulator) over localhost.
 *  - Validates schema & size, deduplicates `(sessionId, seq)`.
 *  - Buffers up to `maxBufferSize` messages when the Next.js backend is unreachable.
 *  - Flushes in FIFO order with `BRIDGE_INGEST_TOKEN`.
 */
export class RaceBridgeCore {
  private buffer: TelemetryMessage[] = [];
  private seen = new Set<string>();
  private seenOrder: string[] = [];
  private flushing = false;
  private status: BridgeStatus;

  constructor(
    private readonly config: BridgeConfig,
    private readonly postFn: (url: string, body: string, token?: string) => Promise<{ ok: boolean; status: number; text: string }> = defaultPost,
  ) {
    this.status = {
      startedAtMs: Date.now(),
      listenAddress: `${config.listenHost}:${config.listenPort}`,
      targetUrl: config.targetUrl,
      tournamentId: config.tournamentId,
      bufferedCount: 0,
      forwardedCount: 0,
      droppedOldestCount: 0,
      rejectedCount: 0,
      duplicateCount: 0,
      lastForwardAtMs: null,
      lastError: null,
      backendHealthy: false,
    };
  }

  getStatus(): BridgeStatus {
    return { ...this.status, bufferedCount: this.buffer.length };
  }

  acceptRaw(raw: unknown): { ok: true; duplicate: boolean } | { ok: false; error: string } {
    const parsed = parseTelemetry(raw);
    if (!parsed.ok) {
      this.status.rejectedCount += 1;
      return { ok: false, error: parsed.error };
    }

    const msg = parsed.message;
    const key = `${msg.sessionId}:${msg.seq}`;
    if (this.seen.has(key)) {
      this.status.duplicateCount += 1;
      return { ok: true, duplicate: true };
    }

    this.seen.add(key);
    this.seenOrder.push(key);
    if (this.seenOrder.length > 2048) {
      const oldest = this.seenOrder.shift();
      if (oldest) this.seen.delete(oldest);
    }

    if (this.buffer.length >= this.config.maxBufferSize) {
      this.buffer.shift();
      this.status.droppedOldestCount += 1;
    }
    this.buffer.push(msg);
    this.status.bufferedCount = this.buffer.length;
    return { ok: true, duplicate: false };
  }

  async flush(): Promise<number> {
    if (this.flushing || this.buffer.length === 0) return 0;
    this.flushing = true;
    let sent = 0;
    try {
      while (this.buffer.length > 0) {
        const next = this.buffer[0];
        const payload = JSON.stringify({
          tournamentId: this.config.tournamentId,
          matchId: this.config.matchId ?? null,
          message: next,
        });
        try {
          const res = await this.postFn(
            `${this.config.targetUrl.replace(/\/$/, "")}/api/telemetry/ingest`,
            payload,
            this.config.bridgeToken,
          );
          if (!res.ok) {
            this.status.backendHealthy = false;
            this.status.lastError = `HTTP ${res.status}: ${res.text.slice(0, 160)}`;
            break;
          }
          this.buffer.shift();
          this.status.bufferedCount = this.buffer.length;
          this.status.forwardedCount += 1;
          this.status.lastForwardAtMs = Date.now();
          this.status.lastError = null;
          this.status.backendHealthy = true;
          sent += 1;
        } catch (err) {
          this.status.backendHealthy = false;
          this.status.lastError = err instanceof Error ? err.message : "Network error";
          break;
        }
      }
    } finally {
      this.flushing = false;
    }
    return sent;
  }
}

async function defaultPost(url: string, body: string, token?: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, { method: "POST", headers, body });
  return { ok: res.ok, status: res.status, text: await res.text() };
}

export function startBridgeServer(config: BridgeConfig) {
  // Security guardrail: bind strictly to localhost unless explicitly overridden.
  const host = config.listenHost || "127.0.0.1";
  const core = new RaceBridgeCore(config);

  const server = http.createServer((req, res) => {
    const sendJson = (code: number, obj: unknown) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(obj));
    };

    if (req.method === "GET" && (req.url === "/health" || req.url === "/status")) {
      return sendJson(200, { ok: true, status: core.getStatus() });
    }

    if (req.method === "POST" && req.url === "/telemetry") {
      if (config.localPluginToken) {
        const candidate = req.headers["x-plugin-token"];
        if (typeof candidate !== "string" || !safeEqual(candidate, config.localPluginToken)) {
          return sendJson(401, { ok: false, error: "Unauthorized plugin client" });
        }
      }

      const chunks: Buffer[] = [];
      let total = 0;
      let aborted = false;

      req.on("data", (chunk: Buffer) => {
        total += chunk.length;
        if (total > MAX_MESSAGE_BYTES) {
          aborted = true;
          req.destroy();
          return sendJson(413, { ok: false, error: "Payload too large" });
        }
        chunks.push(chunk);
      });

      req.on("end", () => {
        if (aborted) return;
        const raw = Buffer.concat(chunks).toString("utf8");
        const accepted = core.acceptRaw(raw);
        if (!accepted.ok) {
          console.warn(`[race-bridge] rejected payload: ${accepted.error}`);
          return sendJson(400, { ok: false, error: accepted.error });
        }
        if (!accepted.duplicate) {
          try {
            const parsed = JSON.parse(raw) as { type?: string; room?: { roomId?: string; isLocalSpectator?: boolean; localJoinType?: number | null; participants?: unknown[] }; raceKey?: string };
            if (parsed.type && parsed.type !== "frame" && parsed.type !== "heartbeat") {
              const extra =
                parsed.room
                  ? ` room=#${parsed.room.roomId} spec=${parsed.room.isLocalSpectator} jt=${parsed.room.localJoinType} users=${parsed.room.participants?.length ?? 0}`
                  : parsed.raceKey
                  ? ` race=${parsed.raceKey}`
                  : "";
              console.log(`[race-bridge] rx ${parsed.type}${extra}`);
            }
          } catch {
            // already validated by acceptRaw
          }
        }
        void core.flush();
        return sendJson(202, { ok: true, duplicate: accepted.duplicate });
      });
      return;
    }

    return sendJson(404, { ok: false, error: "Not found" });
  });

  const timer = setInterval(() => {
    void core.flush();
  }, config.flushIntervalMs);

  server.listen(config.listenPort, host, () => {
    console.log(`[race-bridge] listening on http://${host}:${config.listenPort}`);
    console.log(`[race-bridge] forwarding to ${config.targetUrl} (tournament=${config.tournamentId})`);
  });

  return {
    core,
    server,
    close: () => {
      clearInterval(timer);
      server.close();
    },
  };
}

// Run directly via `npx tsx local-bridge/src/bridge.ts`
const isMain = process.argv[1]?.replace(/\\/g, "/").endsWith("local-bridge/src/bridge.ts");
if (isMain) {
  const tournamentId = process.env.TOURNAMENT_ID;
  if (!tournamentId) {
    console.error("ERROR: TOURNAMENT_ID env var is required.");
    process.exit(1);
  }
  startBridgeServer({
    listenHost: process.env.BRIDGE_HOST || "127.0.0.1",
    listenPort: Number(process.env.BRIDGE_PORT || 47821),
    targetUrl: process.env.TARGET_APP_URL || "http://127.0.0.1:3000",
    tournamentId,
    matchId: process.env.MATCH_ID || undefined,
    bridgeToken: process.env.BRIDGE_INGEST_TOKEN,
    localPluginToken: process.env.LOCAL_PLUGIN_TOKEN,
    maxBufferSize: 256,
    flushIntervalMs: 500,
  });
}
