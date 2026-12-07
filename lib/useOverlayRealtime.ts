"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import type { CustomThemeColors, ThemePresetId } from "@/lib/themes";
import type {
  AnimationIntensity,
  AnimationPreset,
  PerOverlayAnimationsMap,
  TransitionStyle,
} from "@/lib/animations";
import type { RoomParticipant } from "@/lib/telemetry/schema";
import type { PresentationMode, PreRaceBigThreeState } from "@/lib/race-engine/presentation";
import type { OfficialResult } from "@/lib/race-engine/results";
import type { RunnerStatusEffect } from "@/lib/race-engine/status";

export interface SpotlightSkillDTO {
  id: string;
  nameEn: string;
  nameJp?: string | null;
  localizedName?: string | null;
  description?: string | null;
  activationCondition?: string | null;
  effectDescription?: string | null;
  duration?: string | null;
  cooldown?: string | null;
  category?: string | null;
  skillType?: string | null;
  source: string;
  provenance: string;
  verificationStatus: string;
}

export interface UmaAptitudesDTO {
  surface?: string | null;
  distance?: string | null;
  style?: string | null;
}

export interface UmaStatsDTO {
  rank?: string | null;
  score?: number | null;
  popularity?: number | null;
  speed?: number | null;
  stamina?: number | null;
  power?: number | null;
  guts?: number | null;
  wisdom?: number | null;
}

export interface SpotlightEntryDTO {
  id: string;
  configurationId: string;
  characterId: string;
  outfitId: string;
  playerId?: string | null;
  customTrainerName?: string | null;
  customTrainerSubtitle?: string | null;
  customTrainerAvatar?: string | null;
  customDescription?: string | null;
  runningStyle?: string | null;
  umaAptitudes?: UmaAptitudesDTO | null;
  umaStats?: UmaStatsDTO | null;
  status: "draft" | "published";
  displayOrder: number;
  character: {
    id: string;
    charaId: number;
    nameEn: string;
    nameJp: string;
    thumbImg: string;
    detailImg?: string | null;
    iconImg?: string | null;
    colorMain?: string | null;
    colorSub?: string | null;
    slogan?: string | null;
    profile?: string | null;
    height?: number | null;
    weight?: string | null;
  };
  outfit: {
    id: string;
    outfitId: number | null;
    titleEn?: string | null;
    titleJp?: string | null;
    outfitName?: string | null;
    thumbImg?: string | null;
    renderImg?: string | null;
    rarity?: number | null;
    runningStyle?: string | null;
    description?: string | null;
    trainerPlayerId?: string | null;
    trainerSubtitle?: string | null;
    umaAptitudes?: UmaAptitudesDTO | null;
    umaStats?: UmaStatsDTO | null;
    trainerPlayer?: {
      id: string;
      name: string;
      playerKey?: string | null;
      avatarUrl?: string | null;
      teamMembers?: Array<{
        team: {
          id: string;
          name: string;
          shortName?: string | null;
          color: string;
          logoUrl?: string | null;
        };
      }>;
    } | null;
    outfitSkills?: Array<{
      id: string;
      skillId: string;
      customDescription?: string | null;
      displayOrder: number;
      isHighlighted: boolean;
      skill: SpotlightSkillDTO;
    }>;
  };
  player?: {
    id: string;
    name: string;
    playerKey?: string | null;
    avatarUrl?: string | null;
    teamMembers?: Array<{
      team: {
        id: string;
        name: string;
        shortName?: string | null;
        color: string;
        logoUrl?: string | null;
      };
    }>;
  } | null;
  skills: Array<{
    id: string;
    skillId: string;
    customDescription?: string | null;
    displayOrder: number;
    isHighlighted: boolean;
    skill: SpotlightSkillDTO;
  }>;
}

export interface SpotlightConfigDTO {
  id: string;
  tournamentId: string;
  name: string;
  description?: string | null;
  presentationMode: "single" | "sequential" | "multi";
  status: "draft" | "published";
  isActive: boolean;
  autoAdvance: boolean;
  displayDurationSec: number;
  loop: boolean;
  activeEntryIndex: number;
  isPaused: boolean;
  showTeam: boolean;
  showRunningStyle: boolean;
  showSkills: boolean;
  showTrainerSubtitle: boolean;
  showDescription: boolean;
  updatedAt: string;
  entries: SpotlightEntryDTO[];
}

import type {
  LayoutPreset,
  OverlayAlignment,
  ParticipantDisplayMode,
  SizeToken,
  SpacingToken,
} from "@/lib/overlayLayout";

export interface ConfirmedRoomOverlayDTO {
  roomId: string;
  roomName: string | null;
  entryNum: number | null;
  currentEntryNum: number | null;
  raceInstanceId?: number | null;
  season?: number | null;
  weather?: number | null;
  groundCondition?: number | null;
  isLocalSpectator: boolean;
  associatedMatchId: string | null;
  rosterLocked: boolean;
  liveConnected?: boolean;
  participants: RoomParticipant[];
}

export interface LiveRaceOverlayDTO {
  status: string;
  simulated: boolean;
  stale: boolean;
  raceKey: string | null;
  courseDistance: number | null;
  lastSeq?: number;
  lastMessageAtMs?: number | null;
  lastMessageSentAtMs?: number | null;
  sourceKind?: string | null;
  standings: Array<{
    gate: number;
    rank: number;
    basis: "finishOrder" | "curOrder" | "distance";
  }>;
  runners: Array<{
    gate: number;
    charaName: string;
    trainerName: string | null;
    charaId: number | null;
    cardId?: number | null;
    trainedCharaId?: number | null;
    viewerId?: number | null;
    curOrder: number | null;
    rawCurOrder?: number | null;
    distance: number | null;
    speed?: number | null;
    accel?: number | null;
    hp?: number | null;
    maxHp?: number | null;
    phase: string | null;
    finished: boolean;
    finishOrder: number | null;
    isAccelerating?: boolean;
    statuses?: RunnerStatusEffect[];
    recentSkill?: { skillId: number; skillName?: string; effectCategory?: string } | null;
    rankDelta?: number;
    rankChangedAtMs?: number | null;
    lastFrameSeq?: number | null;
    lastFrameAtMs?: number | null;
  }>;
}

export interface RaceArchiveEntryDTO {
  participantNumber: number;
  gate?: number | null;
  playerName: string;
  umaName: string;
  teamName?: string | null;
  finalPosition: number;
  telemetryRank?: number | null;
  note?: string | null;
}

export interface RaceResultArchiveDTO {
  id: string;
  tournamentId: string;
  matchId: string | null;
  raceNumber: number;
  raceTitle: string | null;
  trackName: string | null;
  raceType: string | null;
  distance: number | null;
  weather: string | null;
  trackCondition: string | null;
  raceDate: string;
  recordedBy: string;
  committeeNotes: string | null;
  entries: RaceArchiveEntryDTO[];
  createdAt: string;
}

export interface StandingsPreviewItemDTO {
  rank: number;
  teamId: string;
  teamName: string;
  shortName: string | null;
  color: string;
  totalPoints: number;
  firsts: number;
}

export interface NextMatchSummaryDTO {
  id: string;
  matchNumber: number;
  title: string | null;
  status: string;
  raceType: string;
  trackName: string;
  distance: number;
  surface?: string | null;
  weather: string;
  trackCondition: string;
  group: { id: string; name: string };
  matchTeams: Array<{
    id: string;
    team: { id: string; name: string; shortName?: string | null; color: string };
  }>;
}

export interface OverlayData {
  id: string;
  tournamentId: string;
  currentMatchId: string | null;
  overlayMode: PresentationMode;
  preRaceBigThree?: PreRaceBigThreeState | null;
  idleAnnouncement?: string | null;
  idleShowStandings?: boolean;
  confirmedRoom?: ConfirmedRoomOverlayDTO | null;
  liveRace?: LiveRaceOverlayDTO | null;
  gateMappings?: Array<{
    gate: number;
    participantId: string;
    detectedCharaName: string;
    detectedTrainerName: string | null;
    confirmed: boolean;
  }>;
  latestArchive?: RaceResultArchiveDTO | null;
  officialResult?: OfficialResult | null;
  nextMatch?: NextMatchSummaryDTO | null;
  standingsPreview?: StandingsPreviewItemDTO[];
  scoringRules?: {
    version?: number;
    pointsByRank: number[];
    defaultPoints: number;
    dnfPoints?: number;
    dqPoints?: number;
  };
  focusedUmaKey?: string | null;
  focusedResultRank?: number | null;
  bigThreeRevealStep?: number | null;
  focusedCharacterId: string | null;
  focusedPlayerId: string | null;
  showRosterPanel: boolean;
  showEventHeader: boolean;
  showTournamentHeader?: boolean;
  showTrackInfo?: boolean;
  showGateNumbers: boolean;
  canvasPreset?: "1080p" | "720p" | "vertical";
  umaVisibility?: "portrait_only" | "name_only" | "portrait_name" | "portrait_name_outfit" | "full";
  umaImageStyle?: "portrait" | "square" | "circle" | "render";
  displayDensity?: "compact" | "balanced" | "spacious";
  showUmaName?: boolean;
  showOutfitName?: boolean;
  showPlayerName?: boolean;
  showTeamName?: boolean;
  showSkills?: boolean;
  // Dynamic Individual / Team Display & Content-Driven Layout Settings
  participantDisplayMode?: ParticipantDisplayMode;
  enableIndividualMode?: boolean;
  enableTeamMode?: boolean;
  showRunningStyle?: boolean;
  showTeamLogo?: boolean;
  showTeamColor?: boolean;
  showPortrait?: boolean;
  layoutPreset?: LayoutPreset;
  autoFit?: boolean;
  gridColumns?: number | null;
  portraitSize?: SizeToken;
  cardSpacing?: SpacingToken;
  textSize?: SizeToken;
  overlayAlign?: OverlayAlignment;
  maxOverlayWidth?: number | null;
  maxOverlayHeight?: number | null;
  opaqueBackground?: boolean;
  overlayThemePreset?: ThemePresetId;
  overlayCustomTheme?: Partial<CustomThemeColors> | null;
  activeSpotlightConfigId?: string | null;
  animationsEnabled?: boolean;
  idleAnimationsEnabled?: boolean;
  floatingAnimationsEnabled?: boolean;
  animationPreset?: AnimationPreset;
  transitionStyle?: TransitionStyle;
  transitionDurationMs?: number;
  animationIntensity?: AnimationIntensity;
  reducedMotion?: boolean;
  perOverlayAnimations?: PerOverlayAnimationsMap | null;
  activeSpotlightConfig?: SpotlightConfigDTO | null;
  updatedAt: string;
  tournament: {
    id: string;
    name: string;
    day: string | null;
    stage?: string | null;
    status: string;
    maxPlayersPerTeam?: number;
    maxPlayersPerMatch?: number;
    teams?: Array<{
      id: string;
      name: string;
      shortName?: string | null;
      color: string;
      logoUrl?: string | null;
      order: number;
      members: Array<{
        id: string;
        order: number;
        player: {
          id: string;
          name: string;
        };
      }>;
    }>;
  };
  currentMatch: {
    id: string;
    matchNumber: number;
    title: string | null;
    status: string;
    raceType: string;
    trackName: string;
    distance: number;
    surface?: string | null;
    weather: string;
    trackCondition: string;
    group: {
      id: string;
      name: string;
    };
    participants?: Array<{
      id: string;
      matchId: string;
      teamId: string;
      playerId: string;
      order: number;
      gateNumber: number | null;
      status: string;
      player: {
        id: string;
        name: string;
        avatarUrl?: string | null;
      };
      team: {
        id: string;
        name: string;
        shortName?: string | null;
        color: string;
        logoUrl?: string | null;
      };
      uma?: {
        id: string;
        characterId: string;
        outfitId?: string | null;
        gateNumber?: number | null;
        runningStyle?: string | null;
        character: {
          id: string;
          charaId: number;
          nameEn: string;
          nameJp: string;
          thumbImg: string;
          detailImg?: string | null;
          iconImg?: string | null;
          colorMain?: string | null;
        };
        outfit?: {
          id: string;
          outfitId: number | null;
          titleEn?: string | null;
          titleJp?: string | null;
          outfitName?: string | null;
          thumbImg?: string | null;
          renderImg?: string | null;
          runningStyle?: string | null;
        } | null;
      } | null;
    }>;
    matchTeams: Array<{
      id: string;
      order: number;
      team: {
        id: string;
        name: string;
        shortName?: string | null;
        color: string;
        logoUrl?: string | null;
        members: Array<{
          id: string;
          order: number;
          player: {
            id: string;
            name: string;
          };
        }>;
      };
    }>;
    memberUmas: Array<{
      id: string;
      participantId?: string;
      playerId: string;
      selectionOrder: number;
      gateNumber: number | null;
      runningStyle?: string | null;
      character: {
        id: string;
        charaId: number;
        nameEn: string;
        nameJp: string;
        thumbImg: string;
        detailImg: string | null;
        iconImg: string | null;
        colorMain: string | null;
        colorSub: string | null;
        slogan?: string | null;
        profile?: string | null;
      };
      outfit?: {
        id: string;
        outfitId: number | null;
        titleEn?: string | null;
        titleJp?: string | null;
        outfitName?: string | null;
        thumbImg?: string | null;
        renderImg?: string | null;
        rarity?: number | null;
        runningStyle?: string | null;
      } | null;
      player: {
        id: string;
        name: string;
      };
    }>;
    matchResults: Array<{
      id: string;
      playerId: string;
      characterId: string | null;
      rank: number;
      points: number;
      time: string | null;
      categoryStats: string | null;
      player: {
        id: string;
        name: string;
      };
      character: {
        id: string;
        nameEn: string;
        nameJp: string;
        thumbImg: string;
      } | null;
    }>;
  } | null;
  focusedCharacter: {
    id: string;
    charaId: number;
    nameEn: string;
    nameJp: string;
    thumbImg: string;
    detailImg: string | null;
    iconImg: string | null;
    colorMain: string | null;
    colorSub: string | null;
    profile: string | null;
    slogan: string | null;
    height: number | null;
    weight: string | null;
    strengths: string | null;
    weaknesses: string | null;
  } | null;
  focusedPlayer: {
    id: string;
    name: string;
    teamMembers: Array<{
      team: {
        name: string;
        color: string;
      };
    }>;
  } | null;
}

export function useOverlayRealtime(tournamentId: string) {
  const [data, setData] = useState<OverlayData | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<"connected" | "connecting" | "error">("connecting");
  const lastText = useRef("");
  const inflight = useRef(false);
  const connectedRef = useRef(false);
  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const lastLiveSeqRef = useRef<number>(-1);
  const lastRaceKeyRef = useRef<string | null>(null);
  const lastLiveStatusRef = useRef<string | null>(null);

  const fetchOverlay = useCallback(async () => {
    if (!tournamentId || inflight.current || !mountedRef.current) return;
    if (typeof document !== "undefined" && document.hidden) return;
    inflight.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const overlayKey =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("key")
          : null;
      const keyQuery = overlayKey ? `?key=${encodeURIComponent(overlayKey)}` : "";
      const res = await fetch(`/api/overlay/${tournamentId}${keyQuery}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        if (mountedRef.current) setConnectionStatus("error");
        return;
      }
      const text = await res.text();
      if (!mountedRef.current) return;
      if (!connectedRef.current) setConnectionStatus("connected");
      // Skip JSON.parse + re-render when nothing changed (big payload, frequent polls)
      if (text === lastText.current) return;
      const json = JSON.parse(text);
      if (json.success) {
        lastText.current = text;
        const incoming = json.data as OverlayData;
        const incomingLive = incoming.liveRace;
        if (incomingLive) {
          const sameRace = incomingLive.raceKey === lastRaceKeyRef.current;
          const incSeq = incomingLive.lastSeq ?? -1;
          // Reject stale HTTP snapshot when SSE has already delivered a newer live frame
          if (sameRace && incSeq >= 0 && incSeq < lastLiveSeqRef.current) {
            setData((prev) =>
              prev
                ? {
                    ...incoming,
                    liveRace: prev.liveRace ?? incomingLive,
                  }
                : incoming,
            );
            return;
          }
          if (!sameRace) {
            lastRaceKeyRef.current = incomingLive.raceKey ?? null;
            lastLiveSeqRef.current = incSeq;
          } else if (incSeq > lastLiveSeqRef.current) {
            lastLiveSeqRef.current = incSeq;
          }
        }
        setData(incoming);
      }
    } catch (err) {
      // Ignore expected aborts / transient network hiccups (e.g. HMR reload, iframe refresh, offline)
      if (controller.signal.aborted || !mountedRef.current) return;
      setConnectionStatus("error");
      const isNetworkAbort =
        err instanceof TypeError ||
        (err instanceof DOMException && err.name === "AbortError");
      if (!isNetworkAbort) {
        console.warn("Overlay data parse/fetch warning:", err);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      inflight.current = false;
    }
  }, [tournamentId]);

  useEffect(() => {
    if (!tournamentId) return;

    mountedRef.current = true;
    let debounce: ReturnType<typeof setTimeout> | null = null;
    const scheduleFetch = () => {
      // Coalesce bursts of SSE events into a single request
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => {
        if (mountedRef.current) void fetchOverlay();
      }, 120);
    };

    const onVisibilityChange = () => {
      if (!document.hidden && mountedRef.current) {
        scheduleFetch();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    queueMicrotask(() => {
      void fetchOverlay();
    });

    let sse: EventSource | null = null;
    try {
      const overlayKey =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("key")
          : null;
      const sseKeyParam = overlayKey ? `&key=${encodeURIComponent(overlayKey)}` : "";
      sse = new EventSource(`/api/realtime?tournamentId=${encodeURIComponent(tournamentId)}${sseKeyParam}`);

      sse.onopen = () => {
        connectedRef.current = true;
        if (mountedRef.current) setConnectionStatus("connected");
        scheduleFetch(); // resync anything missed while disconnected
      };

      sse.onmessage = (e) => {
        try {
          const event = JSON.parse(e.data);
          if (!event || !mountedRef.current || event.type === "connected") return;
          if (
            (event.type === "race_frame" || event.type === "race_state_updated") &&
            event.payload &&
            Array.isArray(event.payload.standings)
          ) {
            const p = event.payload as LiveRaceOverlayDTO;
            const sameRace = p.raceKey === lastRaceKeyRef.current;
            const sameStatus = p.status === lastLiveStatusRef.current;
            const seq = typeof p.lastSeq === "number" ? p.lastSeq : -1;
            if (sameRace && seq >= 0 && seq < lastLiveSeqRef.current) {
              return; // Ignore out-of-order / delayed SSE packet
            }
            if (!sameRace) {
              lastRaceKeyRef.current = p.raceKey ?? null;
              lastLiveSeqRef.current = seq;
            } else if (seq >= lastLiveSeqRef.current) {
              lastLiveSeqRef.current = seq;
            }
            if (p.status) {
              lastLiveStatusRef.current = p.status;
            }

            setData((prev) =>
              prev
                ? {
                    ...prev,
                    liveRace: {
                      status: p.status ?? prev.liveRace?.status ?? "WAITING_FOR_GAME",
                      simulated: p.simulated ?? prev.liveRace?.simulated ?? false,
                      stale: p.stale ?? prev.liveRace?.stale ?? false,
                      raceKey: p.raceKey ?? prev.liveRace?.raceKey ?? null,
                      courseDistance:
                        p.courseDistance ?? prev.liveRace?.courseDistance ?? null,
                      lastSeq: p.lastSeq ?? prev.liveRace?.lastSeq,
                      lastMessageAtMs:
                        p.lastMessageAtMs ?? prev.liveRace?.lastMessageAtMs,
                      lastMessageSentAtMs:
                        p.lastMessageSentAtMs ?? prev.liveRace?.lastMessageSentAtMs,
                      sourceKind: p.sourceKind ?? prev.liveRace?.sourceKind,
                      standings: p.standings,
                      runners: Array.isArray(p.runners)
                        ? p.runners
                        : prev.liveRace?.runners ?? [],
                    },
                  }
                : prev,
            );
            if (event.type === "race_frame" || (sameRace && sameStatus)) {
              return;
            }
          }
          scheduleFetch();
        } catch {
          // Heartbeat or ping
        }
      };

      sse.onerror = () => {
        connectedRef.current = false;
        if (mountedRef.current) setConnectionStatus("error");
      };
    } catch {
      if (mountedRef.current) {
        queueMicrotask(() => setConnectionStatus("error"));
      }
    }

    // Safety net only: fast while SSE is down, periodic stale check while connected.
    let ticks = 0;
    const safety = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      ticks += 1;
      const every = connectedRef.current ? 10 : 3;
      if (ticks >= every) {
        ticks = 0;
        void fetchOverlay();
      }
    }, 1000);

    return () => {
      mountedRef.current = false;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
      if (debounce) clearTimeout(debounce);
      if (sse) sse.close();
      clearInterval(safety);
    };
  }, [tournamentId, fetchOverlay]);

  return { data, connectionStatus, refresh: fetchOverlay };
}
