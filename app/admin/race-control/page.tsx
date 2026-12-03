"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useTournaments } from "@/lib/useTournaments";
import { DashboardSkeleton, ErrorState } from "@/components/ui/Skeleton";
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit3,
  Link2,
  Lock,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";

interface MatchParticipantDTO {
  id: string;
  teamId: string;
  playerId: string;
  gateNumber: number | null;
  player: { id: string; name: string };
  team: { id: string; name: string; color: string };
  uma?: {
    character?: { nameEn: string; nameJp: string };
  } | null;
}

interface MatchDTO {
  id: string;
  matchNumber: number;
  title: string | null;
  status: string;
  raceType: string;
  trackName: string;
  distance: number;
  participants?: MatchParticipantDTO[];
}

interface TournamentDTO {
  id: string;
  name: string;
  status: string;
  groups: Array<{ id: string; name: string; matches: MatchDTO[] }>;
  overlaySettings?: {
    currentMatchId: string | null;
    overlayMode: string;
  } | null;
}

interface RaceSnapshotDTO {
  tournamentId: string;
  matchId: string | null;
  state: {
    status: string;
    simulated: boolean;
    sessionId: string | null;
    raceKey: string | null;
    courseDistance: number | null;
    mappingConfirmed: boolean;
    lastSeq: number;
    lastMessageAtMs: number | null;
    stale: boolean;
    finishCounter: number;
    counters: { duplicates: number; outOfOrder: number; gaps: number; rejected: number };
    runners: Record<
      number,
      {
        identity: { gate: number; charaName: string; trainerName?: string };
        frame: {
          distance?: number;
          speed?: number;
          hp?: number;
          maxHp?: number;
          phase?: string;
          curOrder?: number;
        } | null;
        finished: boolean;
        finishSeq: number | null;
        usedSkillIds: number[];
      }
    >;
    timeline: Array<{ kind: string; atMs: number; gate?: number; detail?: string }>;
  };
  standings: Array<{ gate: number; rank: number; basis: "curOrder" | "distance" }>;
  provisional: {
    status: "PROVISIONAL";
    source: string;
    placements: Array<{ gate: number; rank: number; source: string }>;
    unplaced: number[];
    issues: Array<{ code: string; severity: string; gate?: number; message: string }>;
    needsReview: boolean;
    blocked: boolean;
  } | null;
  mappings: Array<{
    gate: number;
    participantId: string;
    detectedCharaName: string;
    detectedTrainerName: string | null;
    confidence: string;
    confirmed: boolean;
  }>;
  officialResult: {
    matchId: string;
    version: number;
    status: "OFFICIAL";
    origin: string;
    confirmedBy: string;
    confirmedAtMs: number;
    placements: Array<{ participantId: string; rank: number; points: number }>;
  } | null;
  corrections: Array<{
    id: string;
    fromVersion: number;
    toVersion: number;
    reason: string;
    actor: string;
    createdAt: string;
  }>;
}

const STATUS_STYLE: Record<string, string> = {
  WAITING_FOR_GAME: "bg-zinc-800 text-zinc-300 border-zinc-700",
  GAME_CONNECTED: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  RACE_DETECTED: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  MAPPING_REQUIRED: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  READY: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  COUNTDOWN: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  RUNNING: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  FINISHING: "bg-purple-500/20 text-purple-300 border-purple-500/40",
  COMPLETED: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  INVALID: "bg-red-500/20 text-red-300 border-red-500/40",
  DISCONNECTED: "bg-red-500/20 text-red-300 border-red-500/40",
};

export default function RaceControlPage() {
  const { tournaments, loaded, error, refresh: refreshTournaments } = useTournaments<TournamentDTO>();
  const typedTournaments = tournaments;

  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");
  const [selectedMatchId, setSelectedMatchId] = useState<string>("");
  const [snapshot, setSnapshot] = useState<RaceSnapshotDTO | null>(null);
  const [gateDraft, setGateDraft] = useState<Record<number, string>>({});
  const [orderDraft, setOrderDraft] = useState<string[]>([]);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState("");
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  // Operator auth state
  const [authActor, setAuthActor] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginPassword, setLoginPassword] = useState("");
  const [loginActor, setLoginActor] = useState("operator");

  const activeTournament = useMemo(() => {
    return (
      typedTournaments.find((t) => t.id === selectedTournamentId) ||
      typedTournaments.find((t) => t.status === "Live") ||
      typedTournaments[0]
    );
  }, [typedTournaments, selectedTournamentId]);

  const allMatches = useMemo(() => {
    if (!activeTournament) return [];
    return activeTournament.groups.flatMap((g) =>
      g.matches.map((m) => ({ ...m, groupName: g.name })),
    );
  }, [activeTournament]);

  const activeMatch = useMemo(() => {
    const targetId = selectedMatchId || activeTournament?.overlaySettings?.currentMatchId;
    return allMatches.find((m) => m.id === targetId) || allMatches[0] || null;
  }, [allMatches, selectedMatchId, activeTournament]);

  const participantsById = useMemo(() => {
    const map = new Map<string, MatchParticipantDTO>();
    for (const p of activeMatch?.participants ?? []) {
      map.set(p.id, p);
    }
    return map;
  }, [activeMatch]);

  const checkAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      const json = await res.json();
      setAuthActor(json.authenticated ? json.actor : null);
    } catch {
      setAuthActor(null);
    } finally {
      setAuthChecked(true);
    }
  }, []);

  const fetchRaceSnapshot = useCallback(async () => {
    if (!activeTournament) return;
    const qs = activeMatch ? `?matchId=${encodeURIComponent(activeMatch.id)}` : "";
    try {
      const res = await fetch(`/api/race/${activeTournament.id}${qs}`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setSnapshot(json.data);
      }
    } catch {
      // ignore transient poll error
    }
  }, [activeTournament, activeMatch]);

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    void fetchRaceSnapshot();
    const t = setInterval(() => void fetchRaceSnapshot(), 1000);
    return () => clearInterval(t);
  }, [fetchRaceSnapshot]);

  // Subscribe to SSE updates for instant refresh
  useEffect(() => {
    if (!activeTournament) return;
    const sse = new EventSource(`/api/realtime?tournamentId=${activeTournament.id}`);
    sse.onmessage = (e) => {
      try {
        const parsed = JSON.parse(e.data);
        if (parsed?.type && parsed.type !== "connected") {
          void fetchRaceSnapshot();
        }
      } catch {
        // heartbeat
      }
    };
    return () => sse.close();
  }, [activeTournament, fetchRaceSnapshot]);

  // Seed gate mapping draft from existing DB mappings or gateNumber suggestions
  useEffect(() => {
    if (!snapshot || !activeMatch) return;
    const nextDraft: Record<number, string> = {};
    const existingByGate = new Map(snapshot.mappings.map((m) => [m.gate, m.participantId]));
    const participants = activeMatch.participants ?? [];

    for (const runner of Object.values(snapshot.state.runners)) {
      const g = runner.identity.gate;
      if (existingByGate.has(g)) {
        nextDraft[g] = existingByGate.get(g)!;
      } else {
        const byGate = participants.find((p) => p.gateNumber === g);
        if (byGate) nextDraft[g] = byGate.id;
      }
    }
    setGateDraft(nextDraft);
  }, [snapshot?.state.raceKey, snapshot?.mappings.length, activeMatch?.id]);

  // Seed placement order draft when provisional or official result updates
  useEffect(() => {
    if (!snapshot || !activeMatch) return;
    if (snapshot.officialResult) {
      setOrderDraft(snapshot.officialResult.placements.map((p) => p.participantId));
      return;
    }
    if (snapshot.provisional && snapshot.provisional.placements.length > 0) {
      const byGate = new Map(snapshot.mappings.map((m) => [m.gate, m.participantId]));
      const mappedOrder = snapshot.provisional.placements
        .map((p) => byGate.get(p.gate) || gateDraft[p.gate])
        .filter((id): id is string => Boolean(id));
      const missing = (activeMatch.participants ?? [])
        .map((p) => p.id)
        .filter((id) => !mappedOrder.includes(id));
      setOrderDraft([...mappedOrder, ...missing]);
      return;
    }
    setOrderDraft((activeMatch.participants ?? []).map((p) => p.id));
  }, [
    snapshot?.officialResult?.version,
    snapshot?.provisional?.placements.length,
    snapshot?.mappings.length,
    activeMatch?.id,
  ]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: loginPassword, actor: loginActor }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ kind: "err", msg: json.error || "Login failed" });
      } else {
        setAuthActor(json.actor);
        setLoginPassword("");
        setFeedback({ kind: "ok", msg: `Signed in as ${json.actor}` });
      }
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (payload: Record<string, unknown>, okMsg: string) => {
    if (!activeTournament) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/race/${activeTournament.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ kind: "err", msg: json.error || "Action failed" });
        if (res.status === 401) setAuthActor(null);
      } else {
        setFeedback({ kind: "ok", msg: okMsg });
        await fetchRaceSnapshot();
        await refreshTournaments();
      }
    } catch {
      setFeedback({ kind: "err", msg: "Network error" });
    } finally {
      setBusy(false);
    }
  };

  const saveMappings = async () => {
    if (!activeTournament || !activeMatch || !snapshot) return;
    const runners = Object.values(snapshot.state.runners);
    const mappings = runners
      .map((r) => ({
        participantId: gateDraft[r.identity.gate] || "",
        gate: r.identity.gate,
        detectedCharaName: r.identity.charaName,
        detectedTrainerName: r.identity.trainerName ?? null,
        confidence: "confirmed" as const,
      }))
      .filter((m) => Boolean(m.participantId));

    if (mappings.length === 0) {
      setFeedback({ kind: "err", msg: "Assign at least one gate to a participant first." });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/race/${activeTournament.id}/mapping`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId: activeMatch.id,
          confirmSession: true,
          mappings,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ kind: "err", msg: json.error || "Failed to save mapping" });
      } else {
        setFeedback({ kind: "ok", msg: `Confirmed ${mappings.length} gate mappings` });
        await fetchRaceSnapshot();
      }
    } finally {
      setBusy(false);
    }
  };

  const publishScene = async (mode: "lobby" | "live" | "result" | "spotlight") => {
    if (!activeTournament) return;
    setBusy(true);
    setFeedback(null);
    try {
      await fetch(`/api/overlay/${activeTournament.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          overlayMode: mode,
          currentMatchId: activeMatch?.id ?? null,
        }),
      });
      setFeedback({ kind: "ok", msg: `OBS switched to ${mode.toUpperCase()}` });
      await refreshTournaments();
    } finally {
      setBusy(false);
    }
  };

  const jumpToNextMatch = async () => {
    if (!activeMatch || allMatches.length === 0) return;
    const idx = allMatches.findIndex((m) => m.id === activeMatch.id);
    const next = allMatches[idx + 1] || allMatches.find((m) => m.status !== "Completed");
    if (!next) {
      setFeedback({ kind: "err", msg: "No next match found in this tournament." });
      return;
    }
    setSelectedMatchId(next.id);
    await runAction({ action: "reset" }, `Switched to Match #${next.matchNumber}`);
    if (activeTournament) {
      await fetch(`/api/overlay/${activeTournament.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentMatchId: next.id, overlayMode: "lobby" }),
      });
      await refreshTournaments();
    }
  };

  const moveOrder = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= orderDraft.length) return;
    const copy = [...orderDraft];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setOrderDraft(copy);
  };

  if (!loaded && !activeTournament) {
    return (
      <AdminShell>
        <DashboardSkeleton />
      </AdminShell>
    );
  }
  if (error && !activeTournament) {
    return (
      <AdminShell>
        <ErrorState message={error} onRetry={refreshTournaments} />
      </AdminShell>
    );
  }

  const raceState = snapshot?.state;
  const runnersList = raceState
    ? Object.values(raceState.runners).sort((a, b) => a.identity.gate - b.identity.gate)
    : [];
  const standingByGate = new Map((snapshot?.standings ?? []).map((s) => [s.gate, s]));
  const mappingByGate = new Map((snapshot?.mappings ?? []).map((m) => [m.gate, m]));

  return (
    <AdminShell
      tournament={activeTournament}
      currentMatch={activeMatch}
      overlayMode={activeTournament?.overlaySettings?.overlayMode}
    >
      <div className="space-y-5">
        {/* Top Control Bar: Tournament, Match, Auth, Next Match */}
        <div className="p-4 rounded-xl bg-[#16080f] border border-[#3b1424] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-zinc-400 font-bold mb-1">
                Tournament
              </label>
              <select
                value={activeTournament?.id ?? ""}
                onChange={(e) => {
                  setSelectedTournamentId(e.target.value);
                  setSelectedMatchId("");
                }}
                className="px-3 py-1.5 rounded-lg bg-[#0d0408] border border-[#3b1424] text-sm text-white font-semibold"
              >
                {typedTournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-wider text-zinc-400 font-bold mb-1">
                Active Match
              </label>
              <select
                value={activeMatch?.id ?? ""}
                onChange={(e) => setSelectedMatchId(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#0d0408] border border-[#3b1424] text-sm text-white font-semibold"
              >
                {allMatches.map((m) => (
                  <option key={m.id} value={m.id}>
                    #{m.matchNumber} · {m.groupName} · {m.trackName} {m.distance}m ({m.status})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Simulated Telemetry Warning */}
            {raceState?.simulated && (
              <span className="px-2.5 py-1 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-extrabold tracking-wide">
                SIMULATED TELEMETRY
              </span>
            )}

            {/* Lifecycle Status Badge */}
            <span
              className={`px-3 py-1 rounded-md border text-xs font-extrabold tracking-wider ${
                STATUS_STYLE[raceState?.status ?? "WAITING_FOR_GAME"] ?? STATUS_STYLE.WAITING_FOR_GAME
              }`}
            >
              {raceState?.status ?? "WAITING_FOR_GAME"}
            </span>

            {/* Freshness */}
            {raceState?.stale && (
              <span className="px-2.5 py-1 rounded-md bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-bold flex items-center gap-1">
                <WifiOff className="w-3.5 h-3.5" /> STALE
              </span>
            )}

            <button
              onClick={() => void runAction({ action: "check_stale" }, "Checked telemetry freshness")}
              disabled={busy}
              className="px-2.5 py-1.5 rounded-lg bg-[#1f0b15] hover:bg-[#2b101d] border border-[#3b1424] text-xs text-zinc-200 font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>

            <button
              onClick={() => void jumpToNextMatch()}
              disabled={busy || allMatches.length < 2}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-extrabold cursor-pointer disabled:opacity-40"
            >
              Next Match →
            </button>
          </div>
        </div>

        {/* Operator Auth Bar (shown if unauthenticated) */}
        {authChecked && !authActor && (
          <form
            onSubmit={handleLogin}
            className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 text-xs text-amber-200 font-semibold">
              <Lock className="w-4 h-4 text-amber-400" />
              <span>Operator authentication required for mutations (mapping, confirm, correction).</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={loginActor}
                onChange={(e) => setLoginActor(e.target.value)}
                placeholder="Operator name"
                className="px-2.5 py-1 rounded bg-[#0d0408] border border-[#3b1424] text-xs text-white w-28"
              />
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="OPERATOR_PASSWORD"
                className="px-2.5 py-1 rounded bg-[#0d0408] border border-[#3b1424] text-xs text-white w-44"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-black text-xs font-extrabold cursor-pointer"
              >
                Sign In
              </button>
            </div>
          </form>
        )}

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`px-4 py-2.5 rounded-lg border text-xs font-semibold flex items-center justify-between ${
              feedback.kind === "ok"
                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                : "bg-red-500/15 border-red-500/30 text-red-300"
            }`}
          >
            <span>{feedback.msg}</span>
            <button onClick={() => setFeedback(null)} className="text-zinc-400 hover:text-white cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* OBS Quick Scene Bar */}
        <div className="p-3.5 rounded-xl bg-[#16080f] border border-[#3b1424] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-300">
            <Radio className="w-4 h-4 text-amber-400" />
            <span>OBS Broadcast Scene:</span>
            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 uppercase">
              {activeTournament?.overlaySettings?.overlayMode ?? "lobby"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["lobby", "live", "result", "spotlight"] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => void publishScene(mode)}
                disabled={busy}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase cursor-pointer border transition-colors ${
                  activeTournament?.overlaySettings?.overlayMode === mode
                    ? "bg-amber-500 text-black border-amber-400"
                    : "bg-[#0d0408] text-zinc-300 border-[#3b1424] hover:border-amber-500/40"
                }`}
              >
                {mode}
              </button>
            ))}
            <button
              onClick={() => {
                if (confirm("Reset live race session? Historical official results are preserved.")) {
                  void runAction({ action: "reset" }, "Live session reset");
                }
              }}
              disabled={busy}
              className="px-3 py-1.5 rounded-lg bg-[#1f0b15] hover:bg-red-950/50 border border-[#3b1424] text-xs text-zinc-300 hover:text-red-300 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Session
            </button>
            <button
              onClick={() => {
                const reason = prompt("Reason for marking race invalid:");
                if (reason && reason.trim().length >= 3) {
                  void runAction({ action: "invalidate", reason }, "Race marked INVALID");
                }
              }}
              disabled={busy}
              className="px-3 py-1.5 rounded-lg bg-[#1f0b15] hover:bg-red-950/50 border border-[#3b1424] text-xs text-red-300 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" /> Mark Invalid
            </button>
          </div>
        </div>

        {/* Main 3-Column Operator Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left + Center (8 cols): Mapping + Live Telemetry Standings */}
          <div className="lg:col-span-8 space-y-5">
            {/* Gate -> Participant Mapping Panel */}
            {runnersList.length > 0 && (
              <div className="p-4 rounded-xl bg-[#16080f] border border-[#3b1424] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-amber-400" />
                    <h2 className="text-sm font-black text-white uppercase tracking-wider">
                      Gate → Participant Mapping ({runnersList.length} Runners)
                    </h2>
                  </div>
                  <button
                    onClick={() => void saveMappings()}
                    disabled={busy}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    Confirm Mapping
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {runnersList.map((r) => {
                    const g = r.identity.gate;
                    return (
                      <div
                        key={g}
                        className="p-2.5 rounded-lg bg-[#0d0408] border border-[#2d0f1d] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[11px] font-mono font-bold">
                              G{g}
                            </span>
                            <span className="text-xs font-bold text-white truncate">
                              {r.identity.charaName}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-400 truncate">
                            Trainer: {r.identity.trainerName || "—"}
                          </p>
                        </div>
                        <select
                          value={gateDraft[g] ?? ""}
                          onChange={(e) =>
                            setGateDraft((prev) => ({ ...prev, [g]: e.target.value }))
                          }
                          className="px-2 py-1 rounded bg-[#16080f] border border-[#3b1424] text-xs text-white max-w-[160px]"
                        >
                          <option value="">-- Unmapped --</option>
                          {(activeMatch?.participants ?? []).map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.player.name} ({p.team.name})
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Live Standings & Verified Telemetry */}
            <div className="p-4 rounded-xl bg-[#16080f] border border-[#3b1424] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-amber-400" />
                  <h2 className="text-sm font-black text-white uppercase tracking-wider">
                    Live Race Standings & Telemetry
                  </h2>
                </div>
                <span className="text-[11px] text-zinc-400">
                  Unavailable fields shown as —
                </span>
              </div>

              {runnersList.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-400 space-y-2">
                  <Wifi className="w-6 h-6 mx-auto text-zinc-600" />
                  <p>Waiting for telemetry from Local Race Bridge (/api/telemetry/ingest).</p>
                  <p className="text-[11px] text-zinc-500">
                    You can still enter and confirm manual results on the right panel.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#2d0f1d] text-zinc-400 uppercase text-[10px]">
                        <th className="py-2 pr-2">Pos</th>
                        <th className="py-2 pr-2">Gate</th>
                        <th className="py-2 pr-2">Participant / Uma</th>
                        <th className="py-2 pr-2">Dist</th>
                        <th className="py-2 pr-2">Speed</th>
                        <th className="py-2 pr-2">HP</th>
                        <th className="py-2 pr-2">Phase</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {runnersList
                        .slice()
                        .sort((a, b) => {
                          const ra = standingByGate.get(a.identity.gate)?.rank ?? 99;
                          const rb = standingByGate.get(b.identity.gate)?.rank ?? 99;
                          return ra - rb || a.identity.gate - b.identity.gate;
                        })
                        .map((r) => {
                          const g = r.identity.gate;
                          const st = standingByGate.get(g);
                          const mappedId = mappingByGate.get(g)?.participantId ?? gateDraft[g];
                          const mp = mappedId ? participantsById.get(mappedId) : undefined;
                          return (
                            <tr key={g} className="border-b border-[#240b17] text-zinc-200">
                              <td className="py-2 pr-2 font-mono font-bold text-amber-300">
                                {st ? `#${st.rank}` : "—"}
                              </td>
                              <td className="py-2 pr-2 font-mono">G{g}</td>
                              <td className="py-2 pr-2">
                                <div className="font-bold text-white">
                                  {mp ? mp.player.name : r.identity.charaName}
                                </div>
                                <div className="text-[11px] text-zinc-400">
                                  {r.identity.charaName}
                                  {mp ? ` · ${mp.team.name}` : ""}
                                </div>
                              </td>
                              <td className="py-2 pr-2 font-mono">
                                {r.frame?.distance !== undefined ? `${Math.round(r.frame.distance)}m` : "—"}
                              </td>
                              <td className="py-2 pr-2 font-mono">
                                {r.frame?.speed !== undefined ? r.frame.speed.toFixed(1) : "—"}
                              </td>
                              <td className="py-2 pr-2 font-mono">
                                {r.frame?.hp !== undefined ? Math.round(r.frame.hp) : "—"}
                              </td>
                              <td className="py-2 pr-2 uppercase text-[10px]">
                                {r.frame?.phase ?? "—"}
                              </td>
                              <td className="py-2">
                                {r.finished ? (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                                    FINISHED #{r.finishSeq}
                                  </span>
                                ) : (
                                  <span className="text-zinc-400 text-[10px]">Running</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Right (4 cols): Top 3 & Official Result + Event Timeline */}
          <div className="lg:col-span-4 space-y-5">
            {/* Top 3 & Official Result Confirmation / Correction */}
            <div className="p-4 rounded-xl bg-[#16080f] border border-[#3b1424] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <h2 className="text-sm font-black text-white uppercase tracking-wider">
                    Placement & Top 3
                  </h2>
                </div>
                {snapshot?.officialResult ? (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold">
                    OFFICIAL v{snapshot.officialResult.version}
                  </span>
                ) : snapshot?.provisional ? (
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-extrabold">
                    PROVISIONAL
                  </span>
                ) : null}
              </div>

              {/* Provisional Issues */}
              {snapshot?.provisional && snapshot.provisional.issues.length > 0 && !snapshot.officialResult && (
                <div className="space-y-1.5">
                  {snapshot.provisional.issues.map((issue, i) => (
                    <div
                      key={i}
                      className={`p-2 rounded border text-[11px] flex items-start gap-1.5 ${
                        issue.severity === "block"
                          ? "bg-red-500/10 border-red-500/30 text-red-300"
                          : "bg-amber-500/10 border-amber-500/30 text-amber-200"
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>{issue.message}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Placement Order List (reorderable for confirmation or correction) */}
              {orderDraft.length > 0 ? (
                <div className="space-y-1.5">
                  {orderDraft.map((pid, idx) => {
                    const p = participantsById.get(pid);
                    const editable = !snapshot?.officialResult || correctionOpen;
                    return (
                      <div
                        key={pid}
                        className={`p-2 rounded-lg border flex items-center justify-between gap-2 ${
                          idx < 3
                            ? "bg-amber-500/10 border-amber-500/30"
                            : "bg-[#0d0408] border-[#2d0f1d]"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 text-center font-mono text-xs font-extrabold text-amber-300">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {p?.player.name ?? pid}
                            </div>
                            <div className="text-[10px] text-zinc-400 truncate">
                              {p?.team.name ?? ""}
                              {p?.uma?.character ? ` · ${p.uma.character.nameEn}` : ""}
                            </div>
                          </div>
                        </div>
                        {editable && (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => moveOrder(idx, -1)}
                              disabled={idx === 0}
                              className="p-1 rounded bg-[#16080f] hover:bg-white/10 text-zinc-300 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => moveOrder(idx, 1)}
                              disabled={idx === orderDraft.length - 1}
                              className="p-1 rounded bg-[#16080f] hover:bg-white/10 text-zinc-300 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-zinc-400">No participants in the selected match.</p>
              )}

              {/* Confirm or Correct */}
              {activeMatch && orderDraft.length > 0 && !snapshot?.officialResult && (
                <button
                  onClick={() =>
                    void runAction(
                      {
                        action: "confirm_result",
                        matchId: activeMatch.id,
                        order: orderDraft,
                        origin: snapshot?.provisional ? "telemetry_confirmed" : "manual",
                      },
                      "Official result confirmed and saved!",
                    )
                  }
                  disabled={busy}
                  className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm Official Result
                </button>
              )}

              {snapshot?.officialResult && !correctionOpen && (
                <button
                  onClick={() => setCorrectionOpen(true)}
                  className="w-full py-2 rounded-lg bg-[#1f0b15] hover:bg-[#2a101d] border border-[#3b1424] text-xs text-amber-300 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Correct Official Placement
                </button>
              )}

              {snapshot?.officialResult && correctionOpen && activeMatch && (
                <div className="p-3 rounded-lg bg-[#0d0408] border border-amber-500/30 space-y-2">
                  <label className="block text-[11px] font-bold text-amber-300">
                    Correction Reason (required for audit log)
                  </label>
                  <input
                    type="text"
                    value={correctionReason}
                    onChange={(e) => setCorrectionReason(e.target.value)}
                    placeholder="e.g. Gate 2 & 3 swapped in photo finish"
                    className="w-full px-2.5 py-1.5 rounded bg-[#16080f] border border-[#3b1424] text-xs text-white"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      onClick={async () => {
                        await runAction(
                          {
                            action: "correct_result",
                            matchId: activeMatch.id,
                            newOrder: orderDraft,
                            reason: correctionReason,
                          },
                          "Placement correction saved!",
                        );
                        setCorrectionOpen(false);
                        setCorrectionReason("");
                      }}
                      disabled={busy || correctionReason.trim().length < 3}
                      className="flex-1 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-black text-xs font-extrabold cursor-pointer disabled:opacity-40"
                    >
                      Save Correction
                    </button>
                    <button
                      onClick={() => setCorrectionOpen(false)}
                      className="px-3 py-1.5 rounded bg-zinc-800 text-xs text-zinc-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Audit History */}
              {snapshot && snapshot.corrections.length > 0 && (
                <div className="pt-2 border-t border-[#2d0f1d] space-y-1">
                  <div className="text-[10px] font-bold uppercase text-zinc-400">
                    Correction Audit History
                  </div>
                  {snapshot.corrections.map((c) => (
                    <div key={c.id} className="text-[11px] text-zinc-300 bg-[#0d0408] p-2 rounded">
                      <span className="text-amber-300 font-mono">
                        v{c.fromVersion}→v{c.toVersion}
                      </span>{" "}
                      by <b>{c.actor}</b>: {c.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Event Timeline */}
            <div className="p-4 rounded-xl bg-[#16080f] border border-[#3b1424] space-y-2.5">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-black text-white uppercase tracking-wider">
                  Race Event Timeline
                </h2>
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                {raceState && raceState.timeline.length > 0 ? (
                  raceState.timeline
                    .slice()
                    .reverse()
                    .slice(0, 40)
                    .map((ev, i) => (
                      <div
                        key={i}
                        className="px-2.5 py-1.5 rounded bg-[#0d0408] border border-[#240b17] text-[11px] flex items-center justify-between gap-2"
                      >
                        <span className="font-mono text-amber-300">{ev.kind}</span>
                        <span className="text-zinc-400 truncate">
                          {ev.gate ? `G${ev.gate} ` : ""}
                          {ev.detail ?? ""}
                        </span>
                      </div>
                    ))
                ) : (
                  <p className="text-xs text-zinc-500">No events recorded in this session.</p>
                )}
              </div>
            </div>

            {/* Expandable Diagnostics */}
            <div className="rounded-xl bg-[#16080f] border border-[#3b1424] overflow-hidden">
              <button
                onClick={() => setDiagnosticsOpen((v) => !v)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-bold text-zinc-300 hover:bg-white/5 cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-zinc-400" />
                  Telemetry Diagnostics
                </span>
                {diagnosticsOpen ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
              {diagnosticsOpen && (
                <div className="px-4 pb-3 pt-1 border-t border-[#2d0f1d] text-[11px] font-mono text-zinc-400 space-y-1">
                  <div>sessionId: {raceState?.sessionId ?? "none"}</div>
                  <div>raceKey: {raceState?.raceKey ?? "none"}</div>
                  <div>lastSeq: {raceState?.lastSeq ?? -1}</div>
                  <div>
                    duplicates: {raceState?.counters.duplicates ?? 0} | outOfOrder:{" "}
                    {raceState?.counters.outOfOrder ?? 0} | gaps: {raceState?.counters.gaps ?? 0}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
