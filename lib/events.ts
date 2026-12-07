import { EventEmitter } from "events";
import type Redis from "ioredis";

export interface RealtimeBroadcastEvent {
  tournamentId: string;
  type: string;
  payload?: unknown;
  timestamp: number;
}

type EventCallback = (data: RealtimeBroadcastEvent) => void;

const REDIS_CHANNEL = "tour_org:realtime:v1";

class RealtimeHub {
  private emitter: EventEmitter;
  private pub: Redis | null = null;
  private sub: Redis | null = null;
  private redisInit = false;

  constructor() {
    this.emitter = new EventEmitter();
    this.emitter.setMaxListeners(500);
    this.initRedisIfConfigured();
  }

  private initRedisIfConfigured() {
    if (this.redisInit) return;
    this.redisInit = true;
    const url = process.env.REDIS_URL;
    if (!url || process.env.NODE_ENV === "test") return;

    void import("ioredis")
      .then(({ default: IORedis }) => {
        const pub = new IORedis(url, {
          maxRetriesPerRequest: 2,
          lazyConnect: true,
          enableOfflineQueue: false,
        });
        const sub = new IORedis(url, {
          maxRetriesPerRequest: 2,
          lazyConnect: true,
        });
        pub.on("error", () => {});
        sub.on("error", () => {});

        sub.on("message", (_channel, raw) => {
          try {
            const parsed = JSON.parse(raw) as RealtimeBroadcastEvent;
            if (parsed && typeof parsed.tournamentId === "string") {
              this.emitter.emit("update", parsed);
            }
          } catch {
            // ignore malformed pubsub message
          }
        });

        Promise.all([pub.connect(), sub.connect()])
          .then(() => sub.subscribe(REDIS_CHANNEL))
          .then(() => {
            this.pub = pub;
            this.sub = sub;
          })
          .catch(() => {
            // gracefully remain on local EventEmitter
            pub.disconnect();
            sub.disconnect();
          });
      })
      .catch(() => {});
  }

  subscribe(tournamentId: string, listener: EventCallback) {
    const wrappedListener = (event: RealtimeBroadcastEvent) => {
      if (event.tournamentId === tournamentId || tournamentId === "*" || event.tournamentId === "*") {
        listener(event);
      }
    };
    this.emitter.on("update", wrappedListener);
    return () => {
      this.emitter.off("update", wrappedListener);
    };
  }

  broadcast(tournamentId: string, type: string, payload?: unknown) {
    const event: RealtimeBroadcastEvent = {
      tournamentId,
      type,
      payload,
      timestamp: Date.now(),
    };

    if (this.pub && this.pub.status === "ready" && this.sub && this.sub.status === "ready") {
      this.pub.publish(REDIS_CHANNEL, JSON.stringify(event)).catch(() => {
        this.emitter.emit("update", event);
      });
      return;
    }

    this.emitter.emit("update", event);
  }
}

const globalForRealtime = globalThis as unknown as {
  realtimeHub: RealtimeHub | undefined;
};

export const realtimeHub = globalForRealtime.realtimeHub ?? new RealtimeHub();
globalForRealtime.realtimeHub = realtimeHub;
