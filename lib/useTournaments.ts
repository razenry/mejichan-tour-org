"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface UseTournamentsResult<T> {
  tournaments: T[];
  /** false until the FIRST request has finished (success or failure). Use it to show skeletons. */
  loaded: boolean;
  /** true while any request is in flight (including background refresh). */
  refreshing: boolean;
  /** Set when the last request failed. Never confuse this with "no data". */
  error: string | null;
  refresh: () => Promise<void>;
}

/**
 * Shared, performance-friendly loader for /api/tournaments.
 * - de-duplicates concurrent requests
 * - skips parsing + re-render when the payload did not change
 * - polls only while the browser tab is visible
 */
export function useTournaments<T>(
  pollMs = 0,
  options?: { compact?: boolean },
): UseTournamentsResult<T> {
  const router = useRouter();
  const compact = options?.compact ?? false;
  const [tournaments, setTournaments] = useState<T[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastText = useRef("");
  const inflight = useRef<Promise<void> | null>(null);

  const refresh = useCallback((): Promise<void> => {
    if (inflight.current) return inflight.current;
    setRefreshing(true);
    const url = compact ? "/api/tournaments?compact=1" : "/api/tournaments";
    const run = (async () => {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.status === 401) {
          const nextPath =
            typeof window !== "undefined"
              ? `${window.location.pathname}${window.location.search}`
              : "/admin/race-control";
          router.replace(`/login?next=${encodeURIComponent(nextPath)}`);
          return;
        }
        const text = await res.text();
        if (!res.ok) throw new Error(`Server error (${res.status})`);
        if (text !== lastText.current) {
          const json = JSON.parse(text) as { success: boolean; data?: T[]; error?: string };
          if (!json.success) throw new Error(json.error || "Failed to load data");
          lastText.current = text;
          setTournaments(json.data ?? []);
        }
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Network error");
      } finally {
        setLoaded(true);
        setRefreshing(false);
        inflight.current = null;
      }
    })();
    inflight.current = run;
    return run;
  }, [compact, router]);

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
    if (!pollMs) return;

    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const interval = setInterval(tick, pollMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh, pollMs]);

  return { tournaments, loaded, refreshing, error, refresh };
}
