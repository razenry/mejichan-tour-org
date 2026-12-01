import { EventEmitter } from "events";

type EventCallback = (data: { tournamentId: string; type: string; payload?: unknown; timestamp: number }) => void;

class RealtimeHub {
  private emitter: EventEmitter;

  constructor() {
    this.emitter = new EventEmitter();
    this.emitter.setMaxListeners(200);
  }

  subscribe(tournamentId: string, listener: EventCallback) {
    const wrappedListener = (event: { tournamentId: string; type: string; payload?: unknown; timestamp: number }) => {
      if (event.tournamentId === tournamentId || event.tournamentId === "*") {
        listener(event);
      }
    };
    this.emitter.on("update", wrappedListener);
    return () => {
      this.emitter.off("update", wrappedListener);
    };
  }

  broadcast(tournamentId: string, type: string, payload?: unknown) {
    this.emitter.emit("update", {
      tournamentId,
      type,
      payload,
      timestamp: Date.now(),
    });
  }
}

const globalForRealtime = globalThis as unknown as {
  realtimeHub: RealtimeHub | undefined;
};

export const realtimeHub = globalForRealtime.realtimeHub ?? new RealtimeHub();

if (process.env.NODE_ENV !== "production") {
  globalForRealtime.realtimeHub = realtimeHub;
}

