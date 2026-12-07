"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { OverlayPreviewFrame } from "@/components/admin/OverlayPreviewFrame";
import { useTournaments } from "@/lib/useTournaments";
import { DashboardSkeleton, ErrorState } from "@/components/ui/Skeleton";
import type { BigThreeSlot, OperatorWorkflowStatus, PresentationMode, PreRaceBigThreeState } from "@/lib/race-engine/presentation";
import type { ScoringRules } from "@/lib/race-engine/results";
import type { DetectedRoomState } from "@/lib/race-engine/state";
import type { RoomParticipant, RunnerFrame } from "@/lib/telemetry/schema";
import { deriveRunnerStatuses, type ActiveRaceSkillEvent } from "@/lib/race-engine/status";
import type { RaceArchiveEntryDTO, RaceResultArchiveDTO } from "@/lib/useOverlayRealtime";
import { formatOrdinal } from "@/components/overlay/RealTimePositionBoard";
import { normalizeRunningStyle } from "@/lib/overlayLayout";
import { getTrainerFallbackColor, resolveUmaImageUrls } from "@/lib/umaImages";
import { UmaArtwork } from "@/components/overlay/UmaArtwork";
import {
  analyzeContenders,
  computeTotalStats,
  normalizeSkillTier,
  resolveUmaRankGrade,
} from "@/lib/umaAnalysis";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Crown,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Link2,
  Lock,
  Monitor,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Settings2,
  ShieldAlert,
  Shuffle,
  Sparkles,
  Trophy,
  User,
  Wifi,
  WifiOff,
} from "lucide-react";

interface MatchParticipantDTO {
  id: string;
  teamId: string;
  playerId: string;
  gateNumber: number | null;
  player: { id: string; name: string };
  team: { id: string; name: string; color: string };
  uma?: {
    runningStyle?: string | null;
    character?: {
      charaId?: number;
      nameEn: string;
      nameJp: string;
      thumbImg?: string | null;
      detailImg?: string | null;
    };
    outfit?: {
      outfitId?: number | null;
      outfitName?: string | null;
      titleEn?: string | null;
      renderImg?: string | null;
      thumbImg?: string | null;
    } | null;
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
  runtimeMatchId?: string | null;
  belongsToRequestedMatch?: boolean;
  presentationMode: PresentationMode;
  preRaceBigThree: PreRaceBigThreeState | null;
  idleAnnouncement: string | null;
  idleShowStandings: boolean;
  scoringRules: ScoringRules;
  focusedUmaKey?: string | null;
  focusedResultRank?: number | null;
  bigThreeRevealStep?: number | null;
  workflow: OperatorWorkflowStatus;
  archives?: RaceResultArchiveDTO[];
  persistedConfirmedRoom?: {
    roomId: string;
    roomName: string | null;
    entryNum: number | null;
    currentEntryNum: number | null;
    raceInstanceId: number | null;
    isLocalSpectator: boolean;
    associatedMatchId: string | null;
    confirmedBy: string | null;
    confirmedAtMs: number | null;
    rosterLocked: boolean;
    participants: RoomParticipant[];
  } | null;
  state: {
    status: string;
    simulated: boolean;
    sessionId: string | null;
    room: DetectedRoomState | null;
    unavailableFields: string[];
    raceKey: string | null;
    courseDistance: number | null;
    mappingConfirmed: boolean;
    lastSeq: number;
    lastMessageAtMs: number | null;
    stale: boolean;
    finishCounter: number;
    reportedFinishOrder?: number[] | null;
    counters: { duplicates: number; outOfOrder: number; gaps: number; rejected: number };
    runners: Record<
      number,
      {
        identity: {
          gate: number;
          charaName: string;
          trainerName?: string;
          charaId?: number;
          cardId?: number;
          trainedCharaId?: number;
          viewerId?: number;
        };
        frame: RunnerFrame | null;
        prevFrame?: RunnerFrame | null;
        lastFrameSeq?: number | null;
        lastFrameAtMs?: number | null;
        rankDelta?: number;
        finished: boolean;
        finishSeq: number | null;
        finishOrder: number | null;
        usedSkillIds: number[];
        activeSkills?: ActiveRaceSkillEvent[];
      }
    >;
    timeline: Array<{ kind: string; atMs: number; gate?: number; detail?: string }>;
  };
  standings: Array<{ gate: number; rank: number; basis: "finishOrder" | "curOrder" | "distance" }>;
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
    appliedScoringSnapshot?: ScoringRules;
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

const SCENE_BUTTONS: Array<{ mode: PresentationMode; label: string; short: string }> = [
  { mode: "idle", label: "Idle", short: "Standby" },
  { mode: "lobby", label: "Lobby", short: "Roster" },
  { mode: "pre_race_spotlight", label: "Pre-Race Big 3", short: "Featured" },
  { mode: "live", label: "Live Race", short: "HUD" },
  { mode: "result", label: "Official Result", short: "Table" },
  { mode: "post_race_spotlight", label: "Post-Race Top 3", short: "Podium" },
  { mode: "profile", label: "Uma Profile", short: "Detail" },
  { mode: "standings", label: "Standings", short: "Points" },
  { mode: "next_match", label: "Next Match", short: "Intro" },
];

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

  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");
  const [selectedMatchId, setSelectedMatchId] = useState<string>("");
  const [roomMatchChoice, setRoomMatchChoice] = useState<string>("");
  const [snapshot, setSnapshot] = useState<RaceSnapshotDTO | null>(null);
  const [gateDraft, setGateDraft] = useState<Record<number, string>>({});
  const [orderDraft, setOrderDraft] = useState<string[]>([]);
  const [bigThreeDraft, setBigThreeDraft] = useState<BigThreeSlot[]>([]);
  const [bigThreeMethod, setBigThreeMethod] = useState<
    "manual" | "random" | "rating" | "stats" | "balanced"
  >("rating");
  const [idleAnnouncementDraft, setIdleAnnouncementDraft] = useState("");
  const [idleShowStandingsDraft, setIdleShowStandingsDraft] = useState(true);

  // Scoring rules editor state
  const [scoringOpen, setScoringOpen] = useState(false);
  const [pointsDraft, setPointsDraft] = useState<number[]>([10, 7, 5, 4, 3, 2, 1]);
  const [defaultPtsDraft, setDefaultPtsDraft] = useState(0);
  const [dnfPtsDraft, setDnfPtsDraft] = useState(0);
  const [dqPtsDraft, setDqPtsDraft] = useState(0);

  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState("");
  const [debugPositionOpen, setDebugPositionOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [quickTourneyName, setQuickTourneyName] = useState("");
  const [quickTourneyErr, setQuickTourneyErr] = useState<string | null>(null);
  const [creatingTourney, setCreatingTourney] = useState(false);

  // Manual Race Result Recording & PDF Documentation state (non-standings archive)
  const [editingArchiveId, setEditingArchiveId] = useState<string | null>(null);
  const [archiveRaceNumber, setArchiveRaceNumber] = useState<number>(1);
  const [archiveRaceTitle, setArchiveRaceTitle] = useState("");
  const [archiveTrackName, setArchiveTrackName] = useState("");
  const [archiveDistance, setArchiveDistance] = useState<string>("");
  const [archiveDate, setArchiveDate] = useState(() =>
    new Date().toISOString().slice(0, 16),
  );
  const [archiveNotes, setArchiveNotes] = useState("");
  const [archiveEntries, setArchiveEntries] = useState<RaceArchiveEntryDTO[]>([]);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  const lastSnapshotTextRef = useRef("");
  const snapshotInflightRef = useRef(false);
  const sseHealthyRef = useRef(false);

  // Operator auth state
  const [authActor, setAuthActor] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginPassword, setLoginPassword] = useState("");
  const [loginActor, setLoginActor] = useState("operator");

  const activeTournament = useMemo(() => {
    return (
      tournaments.find((t) => t.id === selectedTournamentId) ||
      tournaments.find((t) => t.status === "Live") ||
      tournaments[0]
    );
  }, [tournaments, selectedTournamentId]);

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

  useEffect(() => {
    if (activeMatch && !roomMatchChoice) {
      queueMicrotask(() => setRoomMatchChoice(activeMatch.id));
    }
  }, [activeMatch, roomMatchChoice]);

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

  const fetchRaceSnapshot = useCallback(async (force = false) => {
    if (!activeTournament || snapshotInflightRef.current) return;
    if (!force && typeof document !== "undefined" && document.hidden) return;
    snapshotInflightRef.current = true;
    const qs = activeMatch ? `?matchId=${encodeURIComponent(activeMatch.id)}` : "";
    try {
      const res = await fetch(`/api/race/${activeTournament.id}${qs}`, { cache: "no-store" });
      if (!res.ok) return;
      const text = await res.text();
      if (!force && text === lastSnapshotTextRef.current) return;
      const json = JSON.parse(text);
      if (json.success) {
        lastSnapshotTextRef.current = text;
        setSnapshot(json.data);
      }
    } catch {
      // ignore transient error
    } finally {
      snapshotInflightRef.current = false;
    }
  }, [activeTournament, activeMatch]);

  useEffect(() => {
    queueMicrotask(() => {
      void checkAuth();
    });
  }, [checkAuth]);

  // SSE-driven realtime sync with coalesced refresh + low-overhead safety poll
  useEffect(() => {
    if (!activeTournament) return;
    lastSnapshotTextRef.current = "";
    queueMicrotask(() => {
      void fetchRaceSnapshot(true);
    });

    let debounce: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = () => {
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => {
        void fetchRaceSnapshot();
      }, 120);
    };

    const onVisibility = () => {
      if (!document.hidden) scheduleRefresh();
    };
    document.addEventListener("visibilitychange", onVisibility);

    let sse: EventSource | null = null;
    try {
      sse = new EventSource(`/api/realtime?tournamentId=${activeTournament.id}`);
      sse.onopen = () => {
        sseHealthyRef.current = true;
        scheduleRefresh();
      };
      sse.onmessage = (e) => {
        try {
          const parsed = JSON.parse(e.data);
          if (parsed?.type && parsed.type !== "connected") {
            scheduleRefresh();
          }
        } catch {
          // heartbeat ping
        }
      };
      sse.onerror = () => {
        sseHealthyRef.current = false;
      };
    } catch {
      sseHealthyRef.current = false;
    }

    let ticks = 0;
    const safety = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      ticks += 1;
      const intervalSec = sseHealthyRef.current ? 15 : 4;
      if (ticks >= intervalSec) {
        ticks = 0;
        void fetchRaceSnapshot();
      }
    }, 1000);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      if (debounce) clearTimeout(debounce);
      if (sse) sse.close();
      clearInterval(safety);
      sseHealthyRef.current = false;
    };
  }, [activeTournament, fetchRaceSnapshot]);

  // Sync scoring rules & Idle config from server when version changes
  useEffect(() => {
    if (!snapshot) return;
    queueMicrotask(() => {
      setPointsDraft([...snapshot.scoringRules.pointsByRank]);
      setDefaultPtsDraft(snapshot.scoringRules.defaultPoints ?? 0);
      setDnfPtsDraft(snapshot.scoringRules.dnfPoints ?? 0);
      setDqPtsDraft(snapshot.scoringRules.dqPoints ?? 0);
    });
  }, [snapshot, activeTournament?.id]);

  useEffect(() => {
    if (!snapshot) return;
    queueMicrotask(() => {
      setIdleAnnouncementDraft(snapshot.idleAnnouncement ?? "");
      setIdleShowStandingsDraft(snapshot.idleShowStandings ?? true);
    });
  }, [snapshot, activeTournament?.id]);

  useEffect(() => {
    if (snapshot?.preRaceBigThree?.entries) {
      queueMicrotask(() => {
        setBigThreeDraft(snapshot.preRaceBigThree!.entries);
        const m = snapshot.preRaceBigThree!.selectionMethod;
        if (m === "manual" || m === "random" || m === "rating" || m === "stats" || m === "balanced") {
          setBigThreeMethod(m);
        }
      });
    }
  }, [snapshot?.preRaceBigThree]);

  // Reset manual archive recorder & drafts whenever tournament, active match, or raceKey changes
  // so previous match results NEVER stick into the next match!
  useEffect(() => {
    queueMicrotask(() => {
      setEditingArchiveId(null);
      setArchiveEntries([]);
      setArchiveRaceNumber(activeMatch?.matchNumber || 1);
      setArchiveRaceTitle("");
      setArchiveTrackName("");
      setArchiveDistance("");
      setArchiveNotes("");
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      setArchiveDate(
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`,
      );
    });
  }, [activeTournament?.id, activeMatch?.id, snapshot?.state.raceKey]);

  // Seed gate mapping draft
  useEffect(() => {
    if (!snapshot || !activeMatch) return;
    const nextDraft: Record<number, string> = {};
    const existingByGate = new Map(snapshot.mappings.map((m) => [m.gate, m.participantId]));
    const participants = activeMatch.participants ?? [];
    const runnersMatchCurrent = snapshot.belongsToRequestedMatch !== false;

    if (runnersMatchCurrent) {
      for (const runner of Object.values(snapshot.state.runners)) {
        const g = runner.identity.gate;
        if (existingByGate.has(g)) {
          nextDraft[g] = existingByGate.get(g)!;
        } else {
          const byTrainer = runner.identity.trainerName
            ? participants.find(
                (p) =>
                  p.player.name.trim().toLowerCase() ===
                  runner.identity.trainerName!.trim().toLowerCase(),
              )
            : undefined;
          const byGate = participants.find((p) => p.gateNumber === g);
          if (byTrainer) nextDraft[g] = byTrainer.id;
          else if (byGate) nextDraft[g] = byGate.id;
        }
      }
    }
    queueMicrotask(() => setGateDraft(nextDraft));
  }, [snapshot, activeMatch]);

  // Seed placement order draft
  useEffect(() => {
    if (!snapshot || !activeMatch) return;
    queueMicrotask(() => {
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
    });
  }, [snapshot, activeMatch, gateDraft]);

  // Build candidate pool for Pre-Race Big Three (preferring live or persisted confirmed Mejichan room roster!)
  const bigThreeCandidates = useMemo<Omit<BigThreeSlot, "slot">[]>(() => {
    const liveRoom = snapshot?.state.room;
    const savedRoom = snapshot?.persistedConfirmedRoom ?? null;
    const activeRoomParticipants = liveRoom
      ? liveRoom.rosterLocked && liveRoom.lockedRoster
        ? liveRoom.lockedRoster
        : liveRoom.participants
      : savedRoom?.participants ?? [];

    const matchParticipants = activeMatch?.participants ?? [];
    const byPlayerName = new Map(
      matchParticipants.map((p) => [p.player.name.trim().toLowerCase(), p]),
    );

    if (activeRoomParticipants.length > 0) {
      const racers = activeRoomParticipants.filter((p) => !p.isSpectator);
      if (racers.length > 0) {
        return racers.flatMap<Omit<BigThreeSlot, "slot">>((rp, trainerIdx) => {
          const cleanTrainerName = rp.name.trim() || `Trainer ${trainerIdx + 1}`;
          const mp = byPlayerName.get(cleanTrainerName.toLowerCase()) ?? null;
          const teamColor = mp?.team.color ?? getTrainerFallbackColor(trainerIdx);

          if (rp.trainedCharas.length === 0) {
            const art = resolveUmaImageUrls({
              cardId: rp.leaderCharaDressId ?? null,
              charaId: rp.leaderCharaId ?? null,
              dbRenderImg: mp?.uma?.outfit?.renderImg || mp?.uma?.character?.detailImg || null,
              dbThumbImg: mp?.uma?.outfit?.thumbImg || mp?.uma?.character?.thumbImg || null,
            });
            return [
              {
                id: `room-${rp.viewerId}-0`,
                charaName: mp?.uma?.character?.nameEn || "Uma Pending",
                trainerName: cleanTrainerName,
                teamName: mp?.team.name ?? cleanTrainerName,
                teamColor,
                outfitName: mp?.uma?.outfit?.outfitName ?? null,
                portraitUrl: art.standeeUrl ?? art.portraitUrl ?? null,
                runningStyle: mp?.uma?.runningStyle ?? null,
                source: "room_roster" as const,
                viewerId: rp.viewerId,
                charaId: rp.leaderCharaId ?? null,
                cardId: rp.leaderCharaDressId ?? null,
                participantId: mp?.id ?? null,
              },
            ];
          }
          return rp.trainedCharas.map((tc, idx) => {
            const derivedCharaId =
              tc.cardId != null
                ? tc.cardId >= 100000
                  ? Math.floor(tc.cardId / 100)
                  : tc.cardId
                : rp.leaderCharaId ?? null;
            const art = resolveUmaImageUrls({
              cardId: tc.cardId ?? null,
              charaId: derivedCharaId,
              dbRenderImg: mp?.uma?.outfit?.renderImg || mp?.uma?.character?.detailImg || null,
              dbThumbImg: mp?.uma?.outfit?.thumbImg || mp?.uma?.character?.thumbImg || null,
            });
            const styleLabel =
              normalizeRunningStyle(tc.runningStyle)?.label ?? mp?.uma?.runningStyle ?? null;
            const statsObj =
              tc.speed != null ||
              tc.stamina != null ||
              tc.power != null ||
              tc.guts != null ||
              tc.wiz != null
                ? {
                    speed: tc.speed ?? null,
                    stamina: tc.stamina ?? null,
                    power: tc.power ?? null,
                    guts: tc.guts ?? null,
                    wiz: tc.wiz ?? null,
                  }
                : null;
            const totalStats = computeTotalStats(statsObj);

            return {
              id: `room-${rp.viewerId}-${tc.trainedCharaId ?? tc.cardId ?? idx}`,
              charaName:
                tc.name?.trim() ||
                mp?.uma?.character?.nameEn ||
                `Card #${tc.cardId ?? idx + 1}`,
              trainerName: cleanTrainerName,
              teamName: mp?.team.name ?? cleanTrainerName,
              teamColor,
              outfitName: mp?.uma?.outfit?.outfitName ?? null,
              portraitUrl: art.standeeUrl ?? art.portraitUrl ?? null,
              runningStyle: styleLabel,
              source: "room_roster" as const,
              viewerId: rp.viewerId,
              charaId: derivedCharaId,
              cardId: tc.cardId ?? null,
              participantId: mp?.id ?? null,
              rankScore: tc.rankScore ?? null,
              rank: tc.rank ?? null,
              totalStats,
              stats: statsObj,
              aptitudes: tc.aptitudes ?? null,
              skills: tc.skills ?? [],
            };
          });
        });
      }
    }

    return matchParticipants.map((mp) => ({
      id: `match-${mp.id}`,
      charaName: mp.uma?.character?.nameEn || mp.uma?.character?.nameJp || mp.player.name,
      trainerName: mp.player.name,
      teamName: mp.team.name,
      teamColor: mp.team.color,
      outfitName: mp.uma?.outfit?.outfitName || mp.uma?.outfit?.titleEn || null,
      portraitUrl:
        mp.uma?.outfit?.renderImg ||
        mp.uma?.character?.detailImg ||
        mp.uma?.character?.thumbImg ||
        null,
      runningStyle: mp.uma?.runningStyle ?? null,
      source: "match_roster" as const,
      charaId: mp.uma?.character?.charaId ?? null,
      cardId: mp.uma?.outfit?.outfitId ?? null,
      participantId: mp.id,
      rankScore: null,
      rank: null,
      totalStats: null,
      stats: null,
      aptitudes: null,
      skills: [],
    }));
  }, [snapshot?.state.room, snapshot?.persistedConfirmedRoom, activeMatch]);

  // Auto-prune stale Big Three selections whenever room/match roster changes
  useEffect(() => {
    if (bigThreeCandidates.length === 0) return;
    const validIds = new Set(bigThreeCandidates.map((c) => c.id));
    queueMicrotask(() => {
      setBigThreeDraft((prev) => {
        if (prev.length === 0) return prev;
        const filtered = prev.filter((item) => validIds.has(item.id));
        if (filtered.length === prev.length) return prev;
        return filtered.map((item, idx) => ({ ...item, slot: (idx + 1) as 1 | 2 | 3 }));
      });
    });
  }, [bigThreeCandidates]);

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

  const handleLogout = async () => {
    await fetch("/api/auth/session", { method: "DELETE" });
    setAuthActor(null);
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
        await fetchRaceSnapshot(true);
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
        confirmed: true,
      }))
      .filter((m) => m.participantId);

    if (mappings.length !== runners.length) {
      setFeedback({ kind: "err", msg: "Assign every detected gate to a match participant first." });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/race/${activeTournament.id}/mapping`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchId: activeMatch.id, mappings }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ kind: "err", msg: json.error || "Failed to save mappings" });
        return;
      }
      await runAction(
        { action: "confirm_mapping", matchId: activeMatch.id },
        "Gate mappings saved and confirmed (READY).",
      );
    } finally {
      setBusy(false);
    }
  };

  const toggleBigThreeCandidate = (cand: Omit<BigThreeSlot, "slot">) => {
    setBigThreeMethod("manual");
    setBigThreeDraft((prev) => {
      const exists = prev.find((x) => x.id === cand.id);
      if (exists) {
        return prev
          .filter((x) => x.id !== cand.id)
          .map((item, idx) => ({ ...item, slot: (idx + 1) as 1 | 2 | 3 }));
      }
      if (prev.length >= 3) return prev;
      return [...prev, { ...cand, slot: (prev.length + 1) as 1 | 2 | 3 }];
    });
  };

  const autoAnalyzeBigThree = (metric: "rating" | "total_stats" | "balanced") => {
    if (bigThreeCandidates.length === 0) return;
    const ranked = analyzeContenders(bigThreeCandidates, metric).slice(0, 3);
    setBigThreeMethod(metric === "total_stats" ? "stats" : metric);
    setBigThreeDraft(
      ranked.map((res, idx) => ({
        ...res.item,
        slot: (idx + 1) as 1 | 2 | 3,
        rankScore: res.rankScore || res.item.rankScore || null,
        totalStats: res.totalStats || res.item.totalStats || null,
        analysisReason: res.analysisReason,
      })),
    );
  };

  const randomizeBigThree = () => {
    if (bigThreeCandidates.length === 0) return;
    const pool = [...bigThreeCandidates].sort(() => Math.random() - 0.5).slice(0, 3);
    setBigThreeMethod("random");
    setBigThreeDraft(pool.map((c, idx) => ({ ...c, slot: (idx + 1) as 1 | 2 | 3 })));
  };

  const clearBigThree = () => {
    setBigThreeMethod("manual");
    setBigThreeDraft([]);
  };

  const moveOrder = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= orderDraft.length) return;
    const copy = [...orderDraft];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setOrderDraft(copy);
  };

  const buildArchiveBaseline = useCallback((): RaceArchiveEntryDTO[] => {
    const runnersMatchCurrent = snapshot?.belongsToRequestedMatch !== false;
    const standMap = new Map(
      (runnersMatchCurrent ? snapshot?.standings ?? [] : []).map((s) => [s.gate, s.rank]),
    );
    const runnerEntries = runnersMatchCurrent ? Object.values(snapshot?.state.runners ?? {}) : [];
    if (runnerEntries.length > 0) {
      const sorted = [...runnerEntries].sort((a, b) => {
        const ra = a.finishOrder ?? standMap.get(a.identity.gate) ?? a.frame?.curOrder ?? 99;
        const rb = b.finishOrder ?? standMap.get(b.identity.gate) ?? b.frame?.curOrder ?? 99;
        return ra - rb || a.identity.gate - b.identity.gate;
      });
      return sorted.map((r, idx) => {
        const matched = bigThreeCandidates.find(
          (c) =>
            c.charaName.trim().toLowerCase() === r.identity.charaName.trim().toLowerCase() &&
            (!r.identity.trainerName ||
              c.trainerName.trim().toLowerCase() === r.identity.trainerName.trim().toLowerCase()),
        );
        return {
          participantNumber: r.identity.gate,
          gate: r.identity.gate,
          playerName: r.identity.trainerName || matched?.trainerName || `Trainer G${r.identity.gate}`,
          umaName: r.identity.charaName,
          teamName: matched?.teamName ?? null,
          finalPosition: idx + 1,
          telemetryRank: r.finishOrder ?? standMap.get(r.identity.gate) ?? r.frame?.curOrder ?? null,
          note: "",
        };
      });
    }

    if (bigThreeCandidates.length > 0) {
      return bigThreeCandidates.slice(0, 18).map((c, idx) => ({
        participantNumber: idx + 1,
        gate: idx + 1,
        playerName: c.trainerName,
        umaName: c.charaName,
        teamName: c.teamName ?? null,
        finalPosition: idx + 1,
        telemetryRank: null,
        note: "",
      }));
    }
    return [];
  }, [snapshot?.standings, snapshot?.state, bigThreeCandidates]);

  const effectiveArchiveEntries = useMemo(
    () => (archiveEntries.length > 0 || editingArchiveId ? archiveEntries : buildArchiveBaseline()),
    [archiveEntries, editingArchiveId, buildArchiveBaseline],
  );

  const seedArchiveFromTelemetryOrRoster = () => {
    setArchiveEntries(buildArchiveBaseline());
  };

  const moveArchiveEntry = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    const base = effectiveArchiveEntries;
    if (target < 0 || target >= base.length) return;
    const copy = base.map((e) => ({ ...e }));
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setArchiveEntries(copy.map((e, i) => ({ ...e, finalPosition: i + 1 })));
  };

  const loadArchiveIntoEditor = (arch: RaceResultArchiveDTO) => {
    setEditingArchiveId(arch.id);
    setArchiveRaceNumber(arch.raceNumber);
    setArchiveRaceTitle(arch.raceTitle ?? "");
    setArchiveTrackName(arch.trackName ?? "");
    setArchiveDistance(arch.distance ? String(arch.distance) : "");
    setArchiveDate(new Date(arch.raceDate).toISOString().slice(0, 16));
    setArchiveNotes(arch.committeeNotes ?? "");
    setArchiveEntries(
      [...arch.entries]
        .sort((a, b) => a.finalPosition - b.finalPosition)
        .map((e, i) => ({ ...e, finalPosition: i + 1 })),
    );
  };

  const saveArchiveRecord = async () => {
    if (!activeTournament || effectiveArchiveEntries.length === 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      const normalizedEntries = effectiveArchiveEntries.map((e, idx) => ({
        ...e,
        finalPosition: idx + 1,
      }));
      const isEdit = Boolean(editingArchiveId);
      const res = await fetch(`/api/race/${activeTournament.id}/archive`, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { archiveId: editingArchiveId } : {}),
          matchId: activeMatch?.id ?? null,
          raceNumber: archiveRaceNumber || activeMatch?.matchNumber || 1,
          raceTitle: (archiveRaceTitle || activeMatch?.title || "").trim() || null,
          trackName: (archiveTrackName || activeMatch?.trackName || "").trim() || null,
          raceType: activeMatch?.raceType ?? null,
          distance: archiveDistance
            ? Number(archiveDistance)
            : activeMatch?.distance ?? null,
          raceDate: archiveDate ? new Date(archiveDate).toISOString() : undefined,
          committeeNotes: archiveNotes.trim() || null,
          telemetryRef:
            snapshot?.standings && snapshot.standings.length > 0
              ? {
                  raceKey: snapshot.state.raceKey,
                  standings: snapshot.standings,
                  reportedFinishOrder: snapshot.state.reportedFinishOrder,
                }
              : null,
          entries: normalizedEntries,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback({ kind: "err", msg: json.error || "Gagal menyimpan arsip hasil" });
        if (res.status === 401) setAuthActor(null);
      } else {
        setEditingArchiveId(null);
        setArchiveEntries([]);
        setArchiveNotes("");
        setArchiveRaceTitle("");
        if (!isEdit) {
          setArchiveRaceNumber((prev) => prev + 1);
        }
        setFeedback({
          kind: "ok",
          msg: isEdit
            ? "Arsip catatan hasil diperbarui (siap download PDF)."
            : "Catatan hasil tersimpan sebagai arsip dokumentasi (tidak mengubah klasemen)!",
        });
        await fetchRaceSnapshot(true);
      }
    } catch {
      setFeedback({ kind: "err", msg: "Network error saat menyimpan arsip" });
    } finally {
      setBusy(false);
    }
  };

  const previewPointsForRank = (rank: number) =>
    pointsDraft[rank - 1] ?? defaultPtsDraft;

  const handleQuickCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTourneyName.trim();
    if (!trimmed) return;
    setCreatingTourney(true);
    setQuickTourneyErr(null);
    try {
      const res = await fetch("/api/tournaments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          day: "Day 1",
          stage: "Group Stage",
          status: "Upcoming",
          maxPlayersPerMatch: 18,
          maxPlayersPerTeam: 18,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setQuickTourneyErr(json.error || "Gagal membuat turnamen.");
        return;
      }
      setQuickTourneyName("");
      if (json.data?.id) setSelectedTournamentId(json.data.id);
      await refreshTournaments();
    } catch {
      setQuickTourneyErr("Gagal terhubung ke server.");
    } finally {
      setCreatingTourney(false);
    }
  };

  if (!loaded) {
    return (
      <AdminShell loading>
        <DashboardSkeleton />
      </AdminShell>
    );
  }
  if (error) {
    return (
      <AdminShell>
        <ErrorState message={error} onRetry={refreshTournaments} />
      </AdminShell>
    );
  }
  if (!activeTournament) {
    return (
      <AdminShell>
        <div className="max-w-xl mx-auto mt-12 p-8 rounded-2xl bg-[#12101A] border border-[#2A253D] shadow-2xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-[#FACC15]/15 border border-[#FACC15]/40 text-[#FACC15]">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black font-display text-white">
                Belum Ada Turnamen di Workspace Anda
              </h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Buat turnamen pertama Anda langsung di sini untuk mulai memakai Broadcast Control & OBS Overlay.
              </p>
            </div>
          </div>

          {quickTourneyErr && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-medium">
              {quickTourneyErr}
            </div>
          )}

          <form onSubmit={handleQuickCreateTournament} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-300">Nama Turnamen</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={quickTourneyName}
                onChange={(e) => setQuickTourneyName(e.target.value)}
                placeholder="Contoh: OJOL CUP 2026"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#191624] border border-[#2A253D] focus:border-[#FACC15] focus:outline-none text-sm font-semibold text-white placeholder:text-zinc-500"
              />
            </div>
            <button
              type="submit"
              disabled={creatingTourney}
              className="w-full py-2.5 rounded-xl font-extrabold text-sm bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-60 text-[#09080D] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{creatingTourney ? "Membuat Turnamen..." : "Buat Turnamen & Buka Race Control"}</span>
            </button>
          </form>

          <div className="pt-4 border-t border-[#2A253D] flex flex-wrap items-center justify-between gap-2 text-xs">
            <Link
              href="/admin/tournaments"
              className="px-3 py-2 rounded-lg bg-[#191624] hover:bg-white/10 border border-[#2A253D] font-bold text-zinc-200 transition-colors"
            >
              Buka Tournament Setup →
            </Link>
            <Link
              href="/admin/settings"
              className="px-3 py-2 rounded-lg bg-[#191624] hover:bg-white/10 border border-[#2A253D] font-bold text-zinc-300 transition-colors"
            >
              Workspace Settings & Installer
            </Link>
          </div>
        </div>
      </AdminShell>
    );
  }

  const room = snapshot?.state.room ?? null;
  const savedRoom = snapshot?.persistedConfirmedRoom ?? null;
  const displayRoom = room ?? (savedRoom
    ? {
        roomId: savedRoom.roomId,
        roomName: savedRoom.roomName,
        entryNum: savedRoom.entryNum,
        currentEntryNum: savedRoom.currentEntryNum,
        localJoinType: null,
        isAllowWatching: null,
        isLocalSpectator: savedRoom.isLocalSpectator,
        associatedMatchId: savedRoom.associatedMatchId,
        confirmationStatus: "CONFIRMED" as const,
        rosterLocked: savedRoom.rosterLocked,
        lockedRoster: null,
        participants: savedRoom.participants,
        isPersistedFallback: true,
      }
    : null);
  const raceStatus = snapshot?.state.status ?? "WAITING_FOR_GAME";
  const runnersList = Object.values(snapshot?.state.runners ?? {}).sort(
    (a, b) => a.identity.gate - b.identity.gate,
  );
  const currentMode = snapshot?.presentationMode ?? "idle";

  return (
    <AdminShell
      tournament={activeTournament}
      currentMatch={activeMatch}
      overlayMode={currentMode}
    >
      <div className="max-w-7xl mx-auto space-y-5 pb-16">
        {/* Top Operator Bar */}
        <div className="rounded-2xl bg-[#12101A] border border-[#2A253D] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#FACC15]">
                Single-Operator Broadcast Deck
              </div>
              <h1 className="text-2xl font-black font-display text-white">
                Broadcast & Mejichan Control
              </h1>
            </div>

            <select
              value={activeTournament.id}
              onChange={(e) => {
                setSelectedTournamentId(e.target.value);
                setSelectedMatchId("");
                setRoomMatchChoice("");
              }}
              className="px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-sm font-bold text-white"
            >
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              value={activeMatch?.id ?? ""}
              onChange={(e) => {
                setSelectedMatchId(e.target.value);
                setRoomMatchChoice(e.target.value);
              }}
              className="px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-sm font-bold text-white"
            >
              {allMatches.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.groupName} · M{m.matchNumber} {m.title ? `— ${m.title}` : ""} ({m.status})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold border inline-flex items-center gap-1.5 ${
                STATUS_STYLE[raceStatus] ?? STATUS_STYLE.WAITING_FOR_GAME
              }`}
            >
              {raceStatus === "WAITING_FOR_GAME" || raceStatus === "DISCONNECTED" ? (
                <WifiOff className="w-3.5 h-3.5" />
              ) : (
                <Wifi className="w-3.5 h-3.5" />
              )}
              {raceStatus}
            </span>
            {snapshot?.state.simulated && (
              <span className="px-2.5 py-1 rounded-full text-xs font-black bg-amber-500/20 text-amber-300 border border-amber-400/40">
                SIMULATED
              </span>
            )}
            {snapshot?.state.stale && (
              <span className="px-2.5 py-1 rounded-full text-xs font-black bg-red-500/20 text-red-300 border border-red-400/40">
                TELEMETRY STALE
              </span>
            )}
            {authActor ? (
              <button
                onClick={handleLogout}
                className="px-3 py-1 rounded-lg text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25"
              >
                Operator: {authActor} (Sign Out)
              </button>
            ) : null}
          </div>
        </div>

        {/* Operator Login Gate */}
        {authChecked && !authActor && (
          <form
            onSubmit={handleLogin}
            className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-5 flex flex-wrap items-end gap-3"
          >
            <div className="flex-1 min-w-[220px]">
              <div className="text-sm font-black text-amber-300 flex items-center gap-2">
                <Lock className="w-4 h-4" />
                Operator Sign-In Required for Live Controls
              </div>
              <p className="text-xs text-zinc-300 mt-0.5">
                Sign in with your configured operator password to confirm rooms, switch OBS scenes, and confirm official results.
              </p>
            </div>
            <input
              type="text"
              value={loginActor}
              onChange={(e) => setLoginActor(e.target.value)}
              placeholder="Operator name"
              className="px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-sm text-white w-36"
            />
            <input
              type="password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Operator password"
              className="px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-sm text-white w-48"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-amber-400 text-black font-black text-sm hover:bg-amber-300 disabled:opacity-50"
            >
              Sign In
            </button>
          </form>
        )}

        {/* Contextual Workflow Guidance Strip + Inline Live OBS Preview Toggle */}
        {snapshot?.workflow && (
          <div className="rounded-2xl bg-[#12101A] border border-[#2A253D] px-5 py-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded-md text-[11px] font-black uppercase tracking-wider bg-[#FACC15]/15 text-[#FACC15] border border-[#FACC15]/35">
                  {snapshot.workflow.stage.replaceAll("_", " ")}
                </span>
                <div>
                  <div className="text-sm font-bold text-white">{snapshot.workflow.headline}</div>
                  <div className="text-xs text-zinc-400">{snapshot.workflow.nextActionHint}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setPreviewOpen((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                    previewOpen
                      ? "bg-[#FACC15] text-[#09080D] border-[#FACC15]"
                      : "bg-[#191624] hover:bg-white/10 text-white border-[#2A253D]"
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  {previewOpen ? "Hide Live Preview" : "Live Preview"}
                </button>
                <a
                  href={`/overlay/${activeTournament.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-[#191624] hover:bg-white/10 text-white font-semibold inline-flex items-center gap-1.5 border border-[#2A253D]"
                >
                  Open OBS
                  <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
              </div>
            </div>

            {previewOpen && (
              <div className="pt-2 border-t border-[#2A253D]">
                <div className="max-w-3xl mx-auto">
                  <OverlayPreviewFrame
                    src={`/overlay/${activeTournament.id}`}
                    badgeLabel={`LIVE: ${currentMode.toUpperCase()}`}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl text-sm font-semibold flex items-center justify-between ${
              feedback.kind === "ok"
                ? "bg-emerald-500/15 text-emerald-200 border border-emerald-500/30"
                : "bg-red-500/15 text-red-200 border border-red-500/30"
            }`}
          >
            <span>{feedback.msg}</span>
            <button onClick={() => setFeedback(null)} className="text-xs opacity-70 hover:opacity-100">
              Dismiss
            </button>
          </div>
        )}

        {/* HYBRID SPECTATOR / AUTOMATIC ROOM DETECTION PANEL */}
        <section
          className={`rounded-2xl p-5 border ${
            room?.confirmationStatus === "PENDING_CONFIRMATION"
              ? "bg-sky-500/10 border-sky-400/45 shadow-lg shadow-sky-500/10"
              : "bg-[#12101A] border-white/10"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <Eye className="w-5 h-5 text-sky-400" />
              <div>
                <h2 className="text-base font-black text-white">
                  Mejichan Automatic Room & Spectator Detection
                </h2>
                <p className="text-xs text-zinc-400">
                  Hybrid control: Mejichan reads room & roster live, but never publishes an unconfirmed room to OBS.
                </p>
              </div>
            </div>

            {displayRoom && (
              <div className="flex items-center gap-2 flex-wrap">
                {"isPersistedFallback" in displayRoom && displayRoom.isPersistedFallback && (
                  <span className="px-2.5 py-1 rounded-full text-xs font-black bg-indigo-500/20 text-indigo-300 border border-indigo-400/40">
                    SAVED SNAPSHOT (ACTIVE ON OBS)
                  </span>
                )}
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-black ${
                    displayRoom.isLocalSpectator
                      ? "bg-sky-500/20 text-sky-300 border border-sky-400/40"
                      : "bg-amber-500/20 text-amber-300 border border-amber-400/40"
                  }`}
                >
                  {displayRoom.isLocalSpectator ? "SPECTATOR DETECTED" : "ROOM PARTICIPANT"}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-black ${
                    displayRoom.confirmationStatus === "CONFIRMED"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                      : displayRoom.confirmationStatus === "CANCELLED"
                      ? "bg-zinc-700 text-zinc-300"
                      : "bg-amber-500/25 text-amber-200 border border-amber-400/50"
                  }`}
                >
                  {displayRoom.confirmationStatus}
                </span>
                {displayRoom.rosterLocked && (
                  <span className="px-2.5 py-1 rounded-full text-xs font-black bg-purple-500/20 text-purple-200 border border-purple-400/40 inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" /> ROSTER LOCKED
                  </span>
                )}
              </div>
            )}
          </div>

          {!displayRoom ? (
            <div className="rounded-xl bg-black/30 border border-white/[0.06] p-4 flex items-center justify-between text-sm text-zinc-400">
              <span>
                Waiting for Mejichan to detect a Room Match. Open Uma Musume with Mejichan and join a room as Spectator.
              </span>
              <button
                onClick={() => void fetchRaceSnapshot(true)}
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-bold text-white inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-black/35 border border-white/[0.06]">
                  <div className="text-zinc-400">Room ID</div>
                  <div className="font-mono text-base font-black text-white mt-0.5">
                    #{displayRoom.roomId}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-black/35 border border-white/[0.06]">
                  <div className="text-zinc-400">Room Name</div>
                  <div className="font-bold text-white mt-0.5 truncate">
                    {displayRoom.roomName || "Unavailable"}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-black/35 border border-white/[0.06]">
                  <div className="text-zinc-400">Capacity</div>
                  <div className="font-mono font-black text-white mt-0.5">
                    {displayRoom.currentEntryNum ?? displayRoom.participants.length} / {displayRoom.entryNum ?? "?"}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-black/35 border border-white/[0.06]">
                  <div className="text-zinc-400">Spectator Raw join_type</div>
                  <div className="font-mono font-bold text-sky-300 mt-0.5">
                    {displayRoom.localJoinType ?? "n/a"} (watch: {String(displayRoom.isAllowWatching ?? "n/a")})
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-black/35 border border-white/[0.06]">
                  <div className="text-zinc-400">Associated Match</div>
                  <div className="font-bold text-amber-300 mt-0.5 truncate">
                    {displayRoom.associatedMatchId
                      ? allMatches.find((m) => m.id === displayRoom.associatedMatchId)?.title ||
                        `Match #${allMatches.find((m) => m.id === displayRoom.associatedMatchId)?.matchNumber ?? "?"}`
                      : "Not confirmed"}
                  </div>
                </div>
              </div>

              {/* Live Roster Preview from Mejichan with Real Uma Portraits */}
              <div className="rounded-xl bg-black/30 border border-white/[0.06] p-3.5">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2.5">
                  Detected Roster ({(displayRoom.rosterLocked && displayRoom.lockedRoster ? displayRoom.lockedRoster : displayRoom.participants).length} users)
                  {displayRoom.rosterLocked ? " — Race Snapshot Locked" : room ? " — Auto-syncing live" : " — Persisted confirmed snapshot"}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {(displayRoom.rosterLocked && displayRoom.lockedRoster ? displayRoom.lockedRoster : displayRoom.participants).map(
                    (p, pIdx) => (
                      <div
                        key={p.viewerId}
                        className="px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: getTrainerFallbackColor(pIdx) }}
                            />
                            <span className="font-extrabold text-white truncate">{p.name.trim()}</span>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-black shrink-0 ${
                              p.isSpectator
                                ? "bg-sky-500/20 text-sky-300"
                                : "bg-emerald-500/15 text-emerald-300"
                            }`}
                          >
                            {p.isSpectator ? "SPEC" : `${p.trainedCharas.length} UMA`}
                          </span>
                        </div>
                        {p.trainedCharas.length > 0 && (
                          <div className="space-y-1.5">
                            {p.trainedCharas.map((tc, tcIdx) => {
                              const art = resolveUmaImageUrls({
                                cardId: tc.cardId ?? null,
                                charaId: p.leaderCharaId ?? null,
                              });
                              const styleMeta = normalizeRunningStyle(tc.runningStyle);
                              return (
                                <div
                                  key={`${p.viewerId}-${tc.trainedCharaId ?? tc.cardId ?? tcIdx}`}
                                  className="flex items-center gap-2 p-1.5 rounded-lg bg-black/35 border border-white/[0.05]"
                                >
                                  <div className="w-8 h-8 rounded-md overflow-hidden border border-white/15 bg-black/50 shrink-0">
                                    <UmaArtwork
                                      urls={art.portraitCandidates}
                                      alt={tc.name || "Uma"}
                                      className="w-full h-full object-cover object-top"
                                    />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="font-bold text-white truncate">
                                      {tc.name || (tc.cardId ? `Card ${tc.cardId}` : "Uma")}
                                    </div>
                                    <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
                                      {styleMeta && (
                                        <span
                                          className="px-1 py-0.2 rounded font-black uppercase"
                                          style={{
                                            backgroundColor: styleMeta.bg,
                                            color: styleMeta.text,
                                          }}
                                        >
                                          {styleMeta.label}
                                        </span>
                                      )}
                                      {tc.rankScore != null && (
                                        <span className="font-mono text-amber-300">
                                          ★ {tc.rankScore.toLocaleString()}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ),
                  )}
                </div>
              </div>

              {/* Hybrid Confirmation Actions (only when live room is present in memory) */}
              {room && (
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={roomMatchChoice || activeMatch?.id || ""}
                  onChange={(e) => setRoomMatchChoice(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                >
                  {allMatches.map((m) => (
                    <option key={m.id} value={m.id}>
                      Associate with: {m.groupName} · M{m.matchNumber} {m.title ? `(${m.title})` : ""}
                    </option>
                  ))}
                </select>

                <button
                  disabled={busy || !authActor || !(roomMatchChoice || activeMatch?.id)}
                  onClick={() =>
                    void runAction(
                      {
                        action: "confirm_room",
                        matchId: roomMatchChoice || activeMatch!.id,
                        publishLobby: true,
                      },
                      "Room confirmed & Lobby published to OBS.",
                    )
                  }
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm Room & Publish Lobby
                </button>

                <button
                  disabled={busy || !authActor || !(roomMatchChoice || activeMatch?.id)}
                  onClick={() =>
                    void runAction(
                      {
                        action: "reassign_room",
                        matchId: roomMatchChoice || activeMatch!.id,
                      },
                      "Room association updated.",
                    )
                  }
                  className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white font-bold text-xs disabled:opacity-40"
                >
                  Reassign Match
                </button>

                <button
                  disabled={busy || !authActor}
                  onClick={() =>
                    void runAction({ action: "cancel_room" }, "Room detection cancelled.")
                  }
                  className="px-3 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 font-bold text-xs disabled:opacity-40"
                >
                  Cancel
                </button>

                <button
                  disabled={busy || !authActor}
                  onClick={() =>
                    void runAction(
                      { action: "retry_room_detection" },
                      "Cleared cached room; waiting for next Mejichan scan.",
                    )
                  }
                  className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 font-bold text-xs disabled:opacity-40"
                >
                  Retry Detection
                </button>
              </div>
              )}
            </div>
          )}
        </section>

        {/* PRESENTATION SCENE CONTROL (Strictly Manual — Post-Result never auto-advances) */}
        <section className="rounded-2xl bg-[#12101A] border border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Radio className="w-5 h-5 text-amber-400" />
              <div>
                <h2 className="text-base font-black text-white">OBS Broadcast Scene Control</h2>
                <p className="text-xs text-zinc-400">
                  All scene transitions — especially after Result — stay strictly under operator control.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-amber-300">
              LIVE SCENE: {currentMode.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-2">
            {SCENE_BUTTONS.map((btn) => {
              const active = currentMode === btn.mode;
              const disabledPostTop3 = btn.mode === "post_race_spotlight" && !snapshot?.officialResult;
              return (
                <button
                  key={btn.mode}
                  disabled={busy || !authActor || disabledPostTop3}
                  onClick={() =>
                    void runAction(
                      {
                        action: "set_presentation_mode",
                        overlayMode: btn.mode,
                        currentMatchId: activeMatch?.id ?? null,
                      },
                      `OBS switched to ${btn.label}.`,
                    )
                  }
                  className={`p-3 rounded-xl text-left border transition-all disabled:opacity-35 ${
                    active
                      ? "bg-amber-400 text-black border-amber-300 shadow-md shadow-amber-400/20"
                      : "bg-black/35 text-white border-white/10 hover:border-amber-400/40"
                  }`}
                >
                  <div className="text-xs font-black">{btn.label}</div>
                  <div className={`text-[10px] font-bold ${active ? "text-black/70" : "text-zinc-400"}`}>
                    {btn.short}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Idle Customization Row */}
          <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={idleAnnouncementDraft}
              onChange={(e) => setIdleAnnouncementDraft(e.target.value)}
              placeholder="Optional Idle announcement banner (e.g., Next race starts in 5 minutes)"
              className="flex-1 min-w-[260px] px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white"
            />
            <label className="inline-flex items-center gap-1.5 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={idleShowStandingsDraft}
                onChange={(e) => setIdleShowStandingsDraft(e.target.checked)}
              />
              Show Standings on Idle
            </label>
            <button
              disabled={busy || !authActor}
              onClick={() =>
                void runAction(
                  {
                    action: "set_presentation_mode",
                    overlayMode: currentMode,
                    idleAnnouncement: idleAnnouncementDraft.trim() || null,
                    idleShowStandings: idleShowStandingsDraft,
                  },
                  "Idle presentation settings updated.",
                )
              }
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-white disabled:opacity-40"
            >
              Save Idle Info
            </button>
          </div>
        </section>

        {/* PRE-RACE BIG THREE PICKER */}
        <section className="rounded-2xl bg-[#12101A] border border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-300" />
              <div>
                <h2 className="text-base font-black text-white">Pre-Race Big Three Spotlight (#3 → #1)</h2>
                <p className="text-xs text-zinc-400">
                  Analyze top contenders by Rating / Stats / Balanced or pick manually. OBS displays from Top #3 to Top #1 with full stats, aptitudes &amp; skills.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => autoAnalyzeBigThree("rating")}
                disabled={bigThreeCandidates.length === 0}
                className="px-3 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-xs font-black text-amber-200 inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <Crown className="w-3.5 h-3.5" /> Auto Top 3: Rating
              </button>
              <button
                type="button"
                onClick={() => autoAnalyzeBigThree("total_stats")}
                disabled={bigThreeCandidates.length === 0}
                className="px-3 py-1.5 rounded-lg bg-sky-400/15 hover:bg-sky-400/25 border border-sky-400/40 text-xs font-black text-sky-200 inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <Activity className="w-3.5 h-3.5" /> Auto Top 3: Stats
              </button>
              <button
                type="button"
                onClick={() => autoAnalyzeBigThree("balanced")}
                disabled={bigThreeCandidates.length === 0}
                className="px-3 py-1.5 rounded-lg bg-emerald-400/15 hover:bg-emerald-400/25 border border-emerald-400/40 text-xs font-black text-emerald-200 inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                Balanced
              </button>
              <button
                type="button"
                onClick={randomizeBigThree}
                disabled={bigThreeCandidates.length === 0}
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-bold text-white inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <Shuffle className="w-3.5 h-3.5" /> Random 3
              </button>
              <button
                type="button"
                onClick={clearBigThree}
                disabled={bigThreeDraft.length === 0}
                className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-red-500/20 text-xs font-bold text-zinc-300 disabled:opacity-40"
              >
                Clear
              </button>
              <button
                disabled={busy || !authActor || bigThreeDraft.length === 0}
                onClick={() =>
                  void runAction(
                    {
                      action: "set_pre_race_big_three",
                      matchId: activeMatch?.id ?? null,
                      roomId: displayRoom?.roomId ?? null,
                      selectionMethod: bigThreeMethod,
                      entries: bigThreeDraft,
                      revealStep: null,
                      publish: false,
                    },
                    "Pre-Race Big Three saved.",
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-white disabled:opacity-40"
              >
                Save Selection
              </button>
              <button
                disabled={busy || !authActor || bigThreeDraft.length === 0}
                onClick={() =>
                  void runAction(
                    {
                      action: "set_pre_race_big_three",
                      matchId: activeMatch?.id ?? null,
                      roomId: displayRoom?.roomId ?? null,
                      selectionMethod: bigThreeMethod,
                      entries: bigThreeDraft,
                      revealStep: null,
                      publish: true,
                    },
                    "Pre-Race Big Three published to OBS!",
                  )
                }
                className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-black text-xs disabled:opacity-40"
              >
                Confirm & Publish Big Three
              </button>
            </div>
          </div>

          {/* Big Three Reveal Order Stepper (#3 -> #2 -> #1 or All 3) */}
          <div className="p-2.5 rounded-xl bg-black/35 border border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
              Live Reveal Order (Top #3 → #1):
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { step: null as number | null, label: "All 3 (#3 → #2 → #1)" },
                { step: 3, label: "Reveal #3" },
                { step: 2, label: "Reveal #2" },
                { step: 1, label: "Reveal #1 (Favorite)" },
              ].map((item) => {
                const isActiveStep = (snapshot?.bigThreeRevealStep ?? null) === item.step;
                return (
                  <button
                    key={String(item.step)}
                    type="button"
                    disabled={busy || !authActor || !snapshot?.preRaceBigThree}
                    onClick={() =>
                      void runAction(
                        { action: "set_big_three_step", step: item.step, publish: true },
                        item.step === null
                          ? "Showing all 3 Pre-Race Big Three (#3 → #1)."
                          : `Spotlighting Big Three #${item.step} on OBS.`,
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all disabled:opacity-35 ${
                      isActiveStep
                        ? "bg-amber-400 text-black"
                        : "bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {bigThreeCandidates.length === 0 ? (
            <div className="text-xs text-zinc-400 p-3 rounded-xl bg-black/30 border border-white/[0.06]">
              No roster candidates available yet. Confirm a detected room or add match participants first.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
              {bigThreeCandidates.map((cand) => {
                const picked = bigThreeDraft.find((x) => x.id === cand.id);
                const candArt = resolveUmaImageUrls({
                  cardId: cand.cardId ?? null,
                  charaId: cand.charaId ?? null,
                  dbRenderImg: cand.portraitUrl ?? null,
                });
                const rankBadge = resolveUmaRankGrade(cand.rankScore, cand.rank);
                const uniqueCount = (cand.skills ?? []).filter(
                  (s) => normalizeSkillTier(s) === "unique",
                ).length;
                const goldCount = (cand.skills ?? []).filter((s) => {
                  const t = normalizeSkillTier(s);
                  return t === "gold" || t === "evolved";
                }).length;

                return (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => toggleBigThreeCandidate(cand)}
                    className={`p-2.5 rounded-xl text-left border transition-all flex items-center gap-2.5 ${
                      picked
                        ? "bg-amber-400/20 border-amber-400 text-white"
                        : "bg-black/35 border-white/10 text-zinc-300 hover:border-white/30"
                    }`}
                  >
                    <div className="w-11 h-11 rounded-lg overflow-hidden border border-white/15 bg-black/50 shrink-0">
                      <UmaArtwork
                        urls={candArt.portraitCandidates}
                        alt={cand.charaName}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-[10px] font-black gap-1">
                        <span className="text-amber-300">
                          {picked ? `TOP #${picked.slot}` : cand.source === "room_roster" ? "ROOM" : "MATCH"}
                        </span>
                        {cand.runningStyle && (
                          <span className="truncate opacity-75">{cand.runningStyle}</span>
                        )}
                      </div>
                      <div className="text-xs font-extrabold text-white truncate mt-0.5">
                        {cand.charaName}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">{cand.trainerName}</div>
                      {(cand.rankScore != null || cand.totalStats != null || uniqueCount + goldCount > 0) && (
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap text-[10px] font-mono">
                          {rankBadge && (
                            <span
                              className="px-1 rounded font-black"
                              style={{
                                backgroundColor: rankBadge.bg,
                                color: rankBadge.color,
                                border: `1px solid ${rankBadge.border}`,
                              }}
                            >
                              {rankBadge.label}
                            </span>
                          )}
                          {cand.rankScore != null && (
                            <span className="text-amber-300 font-bold">
                              ★{cand.rankScore.toLocaleString()}
                            </span>
                          )}
                          {cand.totalStats != null && cand.totalStats > 0 && (
                            <span className="text-sky-300">T:{cand.totalStats}</span>
                          )}
                          {uniqueCount + goldCount > 0 && (
                            <span className="text-pink-300">
                              {uniqueCount}U/{goldCount}G
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* UMA PROFILE SPOTLIGHT SELECTOR (Live OBS "profile" scene selector) */}
        <section className="rounded-2xl bg-[#12101A] border border-white/10 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <User className="w-5 h-5 text-sky-400" />
              <div>
                <h2 className="text-base font-black text-white">Uma Profile Spotlight Selector</h2>
                <p className="text-xs text-zinc-400">
                  Click any contender to immediately publish their full Stats, Aptitudes &amp; Skills on the Uma Profile OBS scene.
                </p>
              </div>
            </div>
            {snapshot?.focusedUmaKey && (
              <span className="text-xs font-mono text-sky-300">
                FOCUSED: {snapshot.focusedUmaKey}
              </span>
            )}
          </div>

          {bigThreeCandidates.length === 0 ? (
            <div className="text-xs text-zinc-400 p-3 rounded-xl bg-black/30 border border-white/[0.06]">
              Waiting for roster entries to inspect.
            </div>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {bigThreeCandidates.map((cand) => {
                const profileKey = cand.cardId
                  ? `${cand.trainerName}:${cand.cardId}`
                  : `${cand.trainerName}:${cand.charaName}`;
                const isFocused =
                  snapshot?.focusedUmaKey?.trim().toLowerCase() === profileKey.toLowerCase();
                const candArt = resolveUmaImageUrls({
                  cardId: cand.cardId ?? null,
                  charaId: cand.charaId ?? null,
                  dbRenderImg: cand.portraitUrl ?? null,
                });

                return (
                  <button
                    key={`profile-${cand.id}`}
                    type="button"
                    disabled={busy || !authActor}
                    onClick={() =>
                      void runAction(
                        {
                          action: "set_profile_focus",
                          focusedUmaKey: profileKey,
                          publish: true,
                        },
                        `OBS spotlighting ${cand.charaName} (${cand.trainerName}) profile!`,
                      )
                    }
                    className={`px-3 py-2 rounded-xl border text-left shrink-0 flex items-center gap-2.5 transition-all disabled:opacity-40 ${
                      isFocused
                        ? "bg-sky-500/20 border-sky-400 text-white"
                        : "bg-black/35 border-white/10 text-zinc-300 hover:border-sky-400/50"
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full overflow-hidden border border-white/15 bg-black/50 shrink-0">
                      <UmaArtwork
                        urls={candArt.portraitCandidates}
                        alt={cand.charaName}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div>
                      <div className="text-xs font-black text-white">{cand.charaName}</div>
                      <div className="text-[10px] text-zinc-400">
                        {cand.trainerName}
                        {cand.rankScore != null ? ` · ★${cand.rankScore.toLocaleString()}` : ""}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* TWO-COLUMN LIVE RACE + RESULT REVIEW GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT: Live Race Monitor & Gate Mapping */}
          <section className="lg:col-span-6 rounded-2xl bg-[#12101A] border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-rose-400" />
                <h2 className="text-base font-black text-white">Live Race & Gate Mapping</h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={busy || !authActor || raceStatus !== "READY"}
                  onClick={() =>
                    void runAction({ action: "mark_countdown" }, "Marked COUNTDOWN.")
                  }
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 text-xs font-bold disabled:opacity-35"
                >
                  Countdown
                </button>
                <button
                  disabled={busy || !authActor}
                  onClick={() => void runAction({ action: "reset" }, "Live session reset.")}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.06] text-zinc-300 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-35"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>
            </div>

            {runnersList.length === 0 ? (
              <div className="p-6 rounded-xl bg-black/30 border border-white/[0.06] text-xs text-zinc-400 text-center">
                No active race detected yet. Once the Room Match starts, Mejichan streams runners automatically.
              </div>
            ) : (
              <>
                {/* Gate -> Participant Mapping */}
                {raceStatus === "MAPPING_REQUIRED" && (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/35 space-y-2.5">
                    <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                      <Link2 className="w-4 h-4" />
                      Confirm Gate-to-Participant Mapping ({runnersList.length} gates detected)
                    </div>
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                      {runnersList.map((r) => (
                        <div key={r.identity.gate} className="flex items-center gap-2 text-xs">
                          <span className="w-10 font-mono font-black text-amber-300">
                            G{r.identity.gate}
                          </span>
                          <span className="flex-1 truncate text-white font-semibold">
                            {r.identity.charaName}
                            {r.identity.trainerName ? ` (${r.identity.trainerName})` : ""}
                          </span>
                          <select
                            value={gateDraft[r.identity.gate] || ""}
                            onChange={(e) =>
                              setGateDraft((prev) => ({
                                ...prev,
                                [r.identity.gate]: e.target.value,
                              }))
                            }
                            className="px-2 py-1 rounded bg-black/60 border border-white/15 text-xs text-white w-44"
                          >
                            <option value="">-- Select participant --</option>
                            {(activeMatch?.participants ?? []).map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.player.name} ({p.team.name})
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                    <button
                      disabled={busy || !authActor}
                      onClick={() => void saveMappings()}
                      className="w-full py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-black text-xs disabled:opacity-40"
                    >
                      Save & Confirm Gate Mapping
                    </button>
                  </div>
                )}

                {/* Live Standings Table */}
                <div className="space-y-1.5">
                  {runnersList
                    .slice()
                    .sort((a, b) => {
                      const sa = snapshot?.standings.find((s) => s.gate === a.identity.gate)?.rank ?? 99;
                      const sb = snapshot?.standings.find((s) => s.gate === b.identity.gate)?.rank ?? 99;
                      return (a.finishOrder ?? sa) - (b.finishOrder ?? sb) || a.identity.gate - b.identity.gate;
                    })
                    .map((r) => {
                      const matchedCand = bigThreeCandidates.find(
                        (c) =>
                          c.charaName.trim().toLowerCase() === r.identity.charaName.trim().toLowerCase() &&
                          (!r.identity.trainerName ||
                            c.trainerName.trim().toLowerCase() === r.identity.trainerName.trim().toLowerCase()),
                      );
                      const runnerArt = resolveUmaImageUrls({
                        cardId: matchedCand?.cardId ?? null,
                        charaId: matchedCand?.charaId ?? r.identity.charaId ?? null,
                      });
                      const trainerLabel = r.identity.trainerName || matchedCand?.trainerName || null;
                      const liveSt = snapshot?.standings.find((s) => s.gate === r.identity.gate);
                      const displayRank = r.finishOrder ?? liveSt?.rank ?? r.frame?.curOrder ?? null;
                      const statuses = deriveRunnerStatuses({
                        frame: r.frame ?? null,
                        prevFrame: r.prevFrame ?? null,
                        finished: r.finished,
                        activeSkills: r.activeSkills ?? [],
                      });
                      const isAccel = statuses.some((s) => s.kind === "acceleration");
                      const idCode = String(r.identity.gate).padStart(2, "0");

                      return (
                        <div
                          key={r.identity.gate}
                          className={`px-3 py-2 rounded-lg border flex items-center justify-between text-xs ${
                            isAccel
                              ? "bg-amber-400/10 border-amber-400/45"
                              : "bg-black/35 border-white/[0.06]"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-10 font-mono font-black text-amber-300">
                              {displayRank != null ? formatOrdinal(displayRank) : "--"}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-white/10 font-mono font-black text-[10px]">
                              #{idCode}
                            </span>
                            {runnerArt.portraitCandidates.length > 0 && (
                              <div className="w-7 h-7 rounded-full overflow-hidden border border-white/15 bg-black/50 shrink-0">
                                <UmaArtwork
                                  urls={runnerArt.portraitCandidates}
                                  alt={r.identity.charaName}
                                  className="w-full h-full object-cover object-top"
                                />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate">
                                {r.identity.charaName}
                              </div>
                              {trainerLabel && (
                                <div className="text-[10px] text-zinc-400 truncate">
                                  {trainerLabel}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono text-zinc-400">
                            {isAccel && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-amber-300 font-black">
                                !
                              </span>
                            )}
                            {statuses
                              .filter((s) => s.kind !== "acceleration")
                              .slice(0, 2)
                              .map((s) => (
                                <span
                                  key={s.kind}
                                  className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[9px] font-black text-zinc-200"
                                >
                                  {s.shortLabel}
                                </span>
                              ))}
                            {r.frame?.distance != null && <span>{Math.round(r.frame.distance)}m</span>}
                            {r.finished && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-sans font-bold text-[10px]">
                                FIN
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>

                {/* Live Position & Telemetry Debug Log */}
                <div className="pt-2 border-t border-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => setDebugPositionOpen((o) => !o)}
                    className="w-full flex items-center justify-between text-left text-[11px] font-bold text-zinc-400 hover:text-white"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Bug className="w-3.5 h-3.5 text-sky-400" />
                      Position Sync Debug Log (basis={snapshot?.standings[0]?.basis ?? "none"}, seq={snapshot?.state.lastSeq ?? -1})
                    </span>
                    {debugPositionOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                  {debugPositionOpen && (
                    <div className="mt-2 overflow-x-auto rounded-xl bg-black/50 border border-white/[0.08] p-2">
                      <table className="w-full text-[10px] font-mono text-left text-zinc-300">
                        <thead>
                          <tr className="text-zinc-500 border-b border-white/[0.07]">
                            <th className="py-1 pr-2">NO</th>
                            <th className="py-1 pr-2">RUNNER ID</th>
                            <th className="py-1 pr-2">RAW</th>
                            <th className="py-1 pr-2">DISP</th>
                            <th className="py-1 pr-2">DIST</th>
                            <th className="py-1 pr-2">ACCEL</th>
                            <th className="py-1 pr-2">SEQ</th>
                            <th className="py-1">UPDATED</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.04]">
                          {runnersList.map((r) => {
                            const liveSt = snapshot?.standings.find((s) => s.gate === r.identity.gate);
                            const dispRank = r.finishOrder ?? liveSt?.rank ?? null;
                            const runnerIdStr =
                              r.identity.trainedCharaId ??
                              r.identity.viewerId ??
                              r.identity.charaId ??
                              `g${r.identity.gate}`;
                            return (
                              <tr key={r.identity.gate}>
                                <td className="py-1 pr-2 font-black text-amber-300">
                                  {String(r.identity.gate).padStart(2, "0")}
                                </td>
                                <td className="py-1 pr-2">{String(runnerIdStr)}</td>
                                <td className="py-1 pr-2">
                                  {r.frame?.rawCurOrder ?? r.frame?.curOrder ?? "-"}
                                </td>
                                <td className="py-1 pr-2 text-emerald-300 font-bold">
                                  {dispRank != null ? formatOrdinal(dispRank) : "-"}
                                </td>
                                <td className="py-1 pr-2">
                                  {r.frame?.distance != null ? `${r.frame.distance.toFixed(1)}m` : "-"}
                                </td>
                                <td className="py-1 pr-2">
                                  {r.frame?.accel != null ? r.frame.accel.toFixed(2) : "-"}
                                </td>
                                <td className="py-1 pr-2">{r.lastFrameSeq ?? "-"}</td>
                                <td className="py-1">
                                  {r.lastFrameAtMs
                                    ? new Date(r.lastFrameAtMs).toLocaleTimeString()
                                    : "-"}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          {/* RIGHT: Manual Race Result Recording (Documentation Archive + PDF Export) */}
          <section className="lg:col-span-6 rounded-2xl bg-[#12101A] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="text-base font-black text-white">
                    Catatan Hasil Pertandingan &amp; Arsip PDF
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Dokumentasi manual panitia — hasil Hachimi/REA hanya sebagai referensi dan tidak mengubah klasemen otomatis.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={seedArchiveFromTelemetryOrRoster}
                  className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 text-xs font-bold inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" /> Salin Referensi Telemetry
                </button>
                {editingArchiveId && (
                  <button
                    type="button"
                    onClick={() => setEditingArchiveId(null)}
                    className="px-2 py-1 rounded-lg bg-white/10 text-zinc-300 text-xs font-bold"
                  >
                    Batal Edit
                  </button>
                )}
              </div>
            </div>

            {/* Read-Only Telemetry Reference Strip */}
            {snapshot?.standings && snapshot.standings.length > 0 && (
              <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-400/25 text-xs space-y-1">
                <div className="font-black text-sky-300 text-[11px] uppercase tracking-wider">
                  Referensi Pembacaan Hachimi / REA (Read-Only):
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono text-[11px] text-white/90">
                  {snapshot.standings.slice(0, 8).map((s) => {
                    const rn = snapshot.state.runners[s.gate];
                    return (
                      <span
                        key={s.gate}
                        className="px-2 py-0.5 rounded bg-black/40 border border-white/10"
                      >
                        {formatOrdinal(s.rank)} · #{String(s.gate).padStart(2, "0")} {rn?.identity.charaName ?? ""}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Match Metadata Inputs for Archive */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-zinc-400">Race #</span>
                <input
                  type="number"
                  min={1}
                  value={archiveRaceNumber}
                  onChange={(e) => setArchiveRaceNumber(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-black/45 border border-white/15 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-zinc-400">Track</span>
                <input
                  type="text"
                  value={archiveTrackName}
                  onChange={(e) => setArchiveTrackName(e.target.value)}
                  placeholder="Tokyo"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-black/45 border border-white/15 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-zinc-400">Jarak (m)</span>
                <input
                  type="number"
                  value={archiveDistance}
                  onChange={(e) => setArchiveDistance(e.target.value)}
                  placeholder="2400"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-black/45 border border-white/15 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-zinc-400">Tanggal/Waktu</span>
                <input
                  type="datetime-local"
                  value={archiveDate}
                  onChange={(e) => setArchiveDate(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-black/45 border border-white/15 text-white text-[11px]"
                />
              </label>
            </div>

            {/* Editable Manual Finishers (1..18) */}
            {effectiveArchiveEntries.length === 0 ? (
              <div className="p-4 rounded-xl bg-black/30 border border-white/[0.06] text-xs text-zinc-400 text-center">
                Belum ada daftar peserta. Klik &quot;Salin Referensi Telemetry&quot; setelah room atau race terdeteksi.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                {effectiveArchiveEntries.map((ent, idx) => (
                  <div
                    key={`${ent.participantNumber}-${ent.playerName}-${idx}`}
                    className="px-2.5 py-1.5 rounded-lg bg-black/35 border border-white/[0.08] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="w-9 font-mono font-black text-amber-300 shrink-0">
                        {formatOrdinal(idx + 1)}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] font-black shrink-0">
                        #{String(ent.participantNumber).padStart(2, "0")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-white truncate">{ent.umaName}</div>
                        <div className="text-[10px] text-zinc-400 truncate">
                          {ent.playerName}
                          {ent.telemetryRank ? ` · Ref: ${formatOrdinal(ent.telemetryRank)}` : ""}
                        </div>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={ent.note ?? ""}
                      onChange={(e) => {
                        const copy = [...effectiveArchiveEntries];
                        copy[idx] = { ...copy[idx], note: e.target.value };
                        setArchiveEntries(copy);
                      }}
                      placeholder="Catatan..."
                      className="w-28 px-2 py-1 rounded bg-black/50 border border-white/10 text-[11px] text-white"
                    />

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveArchiveEntry(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveArchiveEntry(idx, 1)}
                        disabled={idx === effectiveArchiveEntries.length - 1}
                        className="p-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <textarea
              value={archiveNotes}
              onChange={(e) => setArchiveNotes(e.target.value)}
              rows={2}
              placeholder="Catatan tambahan panitia (opsional, tampil di PDF dokumentasi)..."
              className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-xs text-white"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || !authActor || effectiveArchiveEntries.length === 0}
                onClick={() => void saveArchiveRecord()}
                className="flex-1 py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs inline-flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <CheckCircle2 className="w-4 h-4" />
                {editingArchiveId ? "Simpan Perubahan Arsip" : "Simpan Catatan Hasil (Arsip)"}
              </button>
              <button
                type="button"
                disabled={busy || !authActor}
                onClick={() =>
                  void runAction(
                    { action: "set_presentation_mode", overlayMode: "result", currentMatchId: activeMatch?.id ?? null },
                    "Menampilkan Catatan Hasil pada scene Result OBS.",
                  )
                }
                className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs disabled:opacity-40"
              >
                Tampilkan di OBS
              </button>
            </div>

            {/* Saved Archives List + PDF Download */}
            {snapshot?.archives && snapshot.archives.length > 0 && (
              <div className="pt-3 border-t border-white/[0.08] space-y-2">
                <div className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
                  Arsip Tersimpan ({snapshot.archives.length})
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {snapshot.archives.map((arch) => (
                    <div
                      key={arch.id}
                      className="px-3 py-2 rounded-xl bg-black/40 border border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          Race #{arch.raceNumber} {arch.raceTitle ? `— ${arch.raceTitle}` : ""}{" "}
                          <span className="text-amber-300 font-mono">({arch.entries.length} Uma)</span>
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          {arch.trackName || "Track -"} · {new Date(arch.raceDate).toLocaleString()} · oleh {arch.recordedBy}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => loadArchiveIntoEditor(arch)}
                          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </button>
                        <a
                          href={`/api/race/${activeTournament.id}/archive/${arch.id}/pdf`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-200 font-black text-[11px] inline-flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" /> PDF
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Legacy Standings Confirmation preserved safely inside collapsible section */}
            <details className="pt-2 border-t border-white/[0.06] text-xs">
              <summary className="cursor-pointer font-bold text-zinc-400 hover:text-zinc-200">
                Lanjutan: Konfirmasi Poin Klasemen Turnamen (Opsional)
              </summary>
              <div className="mt-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  {displayRoom && activeMatch && (
                    <button
                      type="button"
                      disabled={busy || !authActor}
                      onClick={() =>
                        void runAction(
                          { action: "sync_room_participants", matchId: activeMatch.id },
                          "Synced Mejichan room roster to match participants!",
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      <RefreshCw className="w-3 h-3" /> Sync Room Roster
                    </button>
                  )}
                  {snapshot?.officialResult && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                      OFFICIAL v{snapshot.officialResult.version}
                    </span>
                  )}
                </div>

                {orderDraft.length > 0 && (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {orderDraft.map((pid, idx) => {
                      const mp = participantsById.get(pid);
                      const officialPlacement = snapshot?.officialResult?.placements.find(
                        (p) => p.participantId === pid,
                      );
                      const pts = officialPlacement
                        ? officialPlacement.points
                        : previewPointsForRank(idx + 1);
                      return (
                        <div
                          key={pid}
                          className="px-2.5 py-1.5 rounded-lg bg-black/35 border border-white/[0.07] flex items-center justify-between gap-2"
                        >
                          <div className="truncate">
                            <span className="font-mono font-black text-amber-300 mr-2">#{idx + 1}</span>
                            <span className="font-bold text-white">{mp?.player.name ?? pid}</span>
                            <span className="text-zinc-400 ml-1.5">({mp?.uma?.character?.nameEn || "—"})</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono font-black text-amber-300">+{pts} pts</span>
                            {(!snapshot?.officialResult || correctionOpen) && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => moveOrder(idx, -1)}
                                  disabled={idx === 0}
                                  className="p-1 rounded bg-white/10 disabled:opacity-30"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveOrder(idx, 1)}
                                  disabled={idx === orderDraft.length - 1}
                                  className="p-1 rounded bg-white/10 disabled:opacity-30"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {!snapshot?.officialResult ? (
                  <button
                    disabled={busy || !authActor || !activeMatch || orderDraft.length === 0}
                    onClick={() =>
                      void runAction(
                        {
                          action: "confirm_result",
                          matchId: activeMatch!.id,
                          order: orderDraft,
                          origin: snapshot?.provisional ? "telemetry_confirmed" : "manual",
                        },
                        "Official Result confirmed!",
                      )
                    }
                    className="w-full py-2 rounded-xl bg-emerald-500/80 hover:bg-emerald-400 text-black font-black text-xs disabled:opacity-40"
                  >
                    Confirm Legacy Points Result (Rules v{snapshot?.scoringRules.version ?? 1})
                  </button>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button
                      disabled={busy || !authActor}
                      onClick={() =>
                        void runAction(
                          { action: "set_presentation_mode", overlayMode: "post_race_spotlight", currentMatchId: activeMatch?.id },
                          "Showing Official Top 3 Podium on OBS.",
                        )
                      }
                      className="py-1.5 px-3 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 font-black text-xs"
                    >
                      Show Top 3 Podium
                    </button>
                    <button
                      type="button"
                      onClick={() => setCorrectionOpen((o) => !o)}
                      className="py-1.5 px-3 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-200 font-bold text-xs"
                    >
                      Correct Points
                    </button>
                  </div>
                )}
                {correctionOpen && snapshot?.officialResult && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={correctionReason}
                      onChange={(e) => setCorrectionReason(e.target.value)}
                      placeholder="Correction reason (min 3 chars)"
                      className="flex-1 px-2.5 py-1 rounded bg-black/50 border border-white/15 text-xs text-white"
                    />
                    <button
                      disabled={busy || !authActor || correctionReason.trim().length < 3 || !activeMatch}
                      onClick={async () => {
                        await runAction(
                          {
                            action: "correct_result",
                            matchId: activeMatch!.id,
                            newOrder: orderDraft,
                            reason: correctionReason.trim(),
                          },
                          "Correction saved.",
                        );
                        setCorrectionReason("");
                        setCorrectionOpen(false);
                      }}
                      className="px-3 py-1 rounded bg-rose-500 text-white font-bold text-xs disabled:opacity-40"
                    >
                      Save v{snapshot.officialResult.version + 1}
                    </button>
                  </div>
                )}
              </div>
            </details>
          </section>
        </div>

        {/* CONFIGURABLE POINT RULES (Editable without altering past official results) */}
        <section className="rounded-2xl bg-[#12101A] border border-white/10 p-5">
          <button
            type="button"
            onClick={() => setScoringOpen((o) => !o)}
            className="w-full flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-amber-400" />
              <span className="text-sm font-black text-white">
                Tournament Point Rules (v{snapshot?.scoringRules.version ?? 1})
              </span>
              <span className="text-xs text-zinc-400">
                — Top ranks: {pointsDraft.slice(0, 7).join(", ")} (default: {defaultPtsDraft})
              </span>
            </div>
            {scoringOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          {scoringOpen && (
            <div className="mt-4 pt-4 border-t border-white/[0.08] space-y-4">
              <p className="text-xs text-zinc-400">
                Customize points for ranks 1–18 (supports 0 points, DNF, DQ). Updating rules creates a new rule version and <strong>never mutates previously confirmed official match results</strong>.
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPointsDraft([10, 7, 5, 4, 3, 2, 1])}
                  className="px-2.5 py-1 rounded bg-white/10 text-xs font-bold"
                >
                  Preset: Standard (10-7-5-4-3-2-1)
                </button>
                <button
                  type="button"
                  onClick={() => setPointsDraft([5, 3, 1])}
                  className="px-2.5 py-1 rounded bg-white/10 text-xs font-bold"
                >
                  Preset: Podium Only (5-3-1)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPointsDraft([18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1])
                  }
                  className="px-2.5 py-1 rounded bg-white/10 text-xs font-bold"
                >
                  Preset: 18-Runner Linear
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (pointsDraft.length < 18) setPointsDraft([...pointsDraft, 0]);
                  }}
                  className="px-2.5 py-1 rounded bg-amber-400/20 text-amber-200 text-xs font-bold"
                >
                  + Add Rank Slot
                </button>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-9 gap-2">
                {pointsDraft.map((pts, i) => (
                  <label
                    key={i}
                    className="p-2 rounded-lg bg-black/40 border border-white/10 text-xs flex flex-col gap-1"
                  >
                    <span className="text-[10px] font-bold text-zinc-400">Rank #{i + 1}</span>
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      value={pts}
                      onChange={(e) => {
                        const copy = [...pointsDraft];
                        copy[i] = Math.max(0, Number(e.target.value) || 0);
                        setPointsDraft(copy);
                      }}
                      className="w-full bg-transparent text-white font-mono font-black focus:outline-none"
                    />
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-2">
                  <span className="text-zinc-400">Default Beyond Table:</span>
                  <input
                    type="number"
                    min={0}
                    value={defaultPtsDraft}
                    onChange={(e) => setDefaultPtsDraft(Math.max(0, Number(e.target.value) || 0))}
                    className="w-16 px-2 py-1 rounded bg-black/50 border border-white/15 font-mono text-white"
                  />
                </label>
                <label className="flex items-center gap-2">
                  <span className="text-zinc-400">DNF Points:</span>
                  <input
                    type="number"
                    min={0}
                    value={dnfPtsDraft}
                    onChange={(e) => setDnfPtsDraft(Math.max(0, Number(e.target.value) || 0))}
                    className="w-16 px-2 py-1 rounded bg-black/50 border border-white/15 font-mono text-white"
                  />
                </label>
                <label className="flex items-center gap-2">
                  <span className="text-zinc-400">DQ Points:</span>
                  <input
                    type="number"
                    min={0}
                    value={dqPtsDraft}
                    onChange={(e) => setDqPtsDraft(Math.max(0, Number(e.target.value) || 0))}
                    className="w-16 px-2 py-1 rounded bg-black/50 border border-white/15 font-mono text-white"
                  />
                </label>
                <button
                  disabled={busy || !authActor}
                  onClick={() =>
                    void runAction(
                      {
                        action: "update_scoring_rules",
                        scoringRules: {
                          pointsByRank: pointsDraft,
                          defaultPoints: defaultPtsDraft,
                          dnfPoints: dnfPtsDraft,
                          dqPoints: dqPtsDraft,
                        },
                      },
                      "Tournament point rules updated (future matches only).",
                    )
                  }
                  className="ml-auto px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-black text-xs disabled:opacity-40"
                >
                  Save Point Rules
                </button>
              </div>
            </div>
          )}
        </section>

        {/* DIAGNOSTICS (Collapsed by default) */}
        <section className="rounded-2xl bg-[#12101A] border border-white/10 p-5">
          <button
            type="button"
            onClick={() => setDiagnosticsOpen((o) => !o)}
            className="w-full flex items-center justify-between text-left text-xs font-bold text-zinc-400"
          >
            <span className="inline-flex items-center gap-2">
              <ShieldAlert className="w-4 h-4" />
              Telemetry Diagnostics & Event Timeline (seq={snapshot?.state.lastSeq ?? -1}, unavailable=
              {snapshot?.state.unavailableFields?.length ?? 0})
            </span>
            {diagnosticsOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          {diagnosticsOpen && snapshot && (
            <div className="mt-4 pt-4 border-t border-white/[0.08] space-y-3 text-xs">
              <div className="flex flex-wrap gap-4 font-mono text-zinc-300">
                <span>Session: {snapshot.state.sessionId ?? "none"}</span>
                <span>Dups: {snapshot.state.counters.duplicates}</span>
                <span>OutOfOrder: {snapshot.state.counters.outOfOrder}</span>
                <span>Gaps: {snapshot.state.counters.gaps}</span>
              </div>
              {snapshot.state.unavailableFields.length > 0 && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200">
                  Unavailable IL2CPP symbols: {snapshot.state.unavailableFields.join(", ")}
                </div>
              )}
              <div className="max-h-44 overflow-y-auto space-y-1 font-mono text-[11px] text-zinc-400">
                {snapshot.state.timeline
                  .slice(-25)
                  .reverse()
                  .map((ev, i) => (
                    <div key={i}>
                      [{new Date(ev.atMs).toLocaleTimeString()}] {ev.kind}
                      {ev.gate ? ` G${ev.gate}` : ""}
                      {ev.detail ? ` — ${ev.detail}` : ""}
                    </div>
                  ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
