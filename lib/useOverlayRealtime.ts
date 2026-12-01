"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import type { CustomThemeColors, ThemePresetId } from "@/lib/themes";
import type {
  LayoutPreset,
  OverlayAlignment,
  ParticipantDisplayMode,
  SizeToken,
  SpacingToken,
} from "@/lib/overlayLayout";

export interface OverlayData {
  id: string;
  tournamentId: string;
  currentMatchId: string | null;
  overlayMode: "lobby" | "live" | "result" | "profile";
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
  const eventSourceRef = useRef<EventSource | null>(null);

  const fetchOverlay = useCallback(async () => {
    if (!tournamentId) return;
    try {
      const res = await fetch(`/api/overlay/${tournamentId}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setData(json.data);
        }
      }
    } catch (err) {
      console.error("Failed to fetch overlay data:", err);
    }
  }, [tournamentId]);

  useEffect(() => {
    if (!tournamentId) return;

    let isMounted = true;

    if (isMounted) {
      queueMicrotask(() => {
        void fetchOverlay();
      });
    }

    let sse: EventSource | null = null;
    try {
      sse = new EventSource(`/api/realtime?tournamentId=${tournamentId}`);
      eventSourceRef.current = sse;

      sse.onopen = () => {
        setConnectionStatus("connected");
      };

      sse.onmessage = (e) => {
        try {
          const event = JSON.parse(e.data);
          if (event && event.type !== "connected" && isMounted) {
            void fetchOverlay();
          }
        } catch {
          // Heartbeat or ping
        }
      };

      sse.onerror = () => {
        if (isMounted) {
          setConnectionStatus("error");
        }
      };
    } catch {
      if (isMounted) {
        queueMicrotask(() => {
          setConnectionStatus("error");
        });
      }
    }

    const interval = setInterval(() => {
      void fetchOverlay();
    }, 3000);

    return () => {
      isMounted = false;
      if (sse) {
        sse.close();
      }
      clearInterval(interval);
    };
  }, [tournamentId, fetchOverlay]);

  return { data, connectionStatus, refresh: fetchOverlay };
}
