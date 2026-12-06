import type { RaceSessionState } from "@/lib/race-engine/state";
import type {
  RoomTrainedCharaAptitudes,
  RoomTrainedCharaSkill,
} from "@/lib/telemetry/schema";

/**
 * Presentation & Operator Workflow domain model.
 *
 * Strictly separated from `GameState` (RaceSessionState):
 *  - Game telemetry updates NEVER automatically switch OBS presentation modes without
 *    explicit operator action (hybrid control).
 *  - Post-Result navigation (Result -> Post-Race Big Three -> Standings -> Next Match -> Idle)
 *    is ALWAYS operator-controlled and never auto-advances.
 */

export type PresentationMode =
  | "idle"
  | "lobby"
  | "pre_race_spotlight"
  | "live"
  | "result"
  | "post_race_spotlight"
  | "standings"
  | "next_match"
  // Legacy modes kept for backward compatibility with existing OBS URLs/presets
  | "spotlight"
  | "profile";

export interface BigThreeSlot {
  slot: 1 | 2 | 3;
  id: string;
  charaName: string;
  trainerName: string;
  teamName?: string | null;
  teamColor?: string | null;
  outfitName?: string | null;
  portraitUrl?: string | null;
  runningStyle?: string | null;
  source: "room_roster" | "match_roster";
  viewerId?: number | null;
  charaId?: number | null;
  cardId?: number | null;
  participantId?: string | null;
  rankScore?: number | null;
  rank?: number | null;
  totalStats?: number | null;
  stats?: {
    speed?: number | null;
    stamina?: number | null;
    power?: number | null;
    guts?: number | null;
    wiz?: number | null;
  } | null;
  aptitudes?: RoomTrainedCharaAptitudes | null;
  skills?: RoomTrainedCharaSkill[];
  analysisReason?: string | null;
}

export interface PreRaceBigThreeState {
  matchId: string | null;
  roomId: string | null;
  selectionMethod: "manual" | "random" | "seeded" | "rating" | "stats" | "balanced";
  selectedAt: string;
  confirmedBy: string;
  entries: BigThreeSlot[];
}

export type OperatorWorkflowStage =
  | "IDLE"
  | "SPECTATOR_CONFIRMATION"
  | "LOBBY_READY"
  | "PRE_RACE_SPOTLIGHT"
  | "LIVE_RACE"
  | "RESULT_REVIEW"
  | "POST_RACE_PRESENTATION";

export interface OperatorWorkflowStatus {
  stage: OperatorWorkflowStage;
  headline: string;
  nextActionHint: string;
  spectatorConfirmationRequired: boolean;
  rosterLocked: boolean;
  canPublishLobby: boolean;
  canPublishPreRaceBigThree: boolean;
  canConfirmOfficialResult: boolean;
  canPublishPostRaceBigThree: boolean;
}

export function deriveOperatorWorkflow(input: {
  gameState: RaceSessionState;
  presentationMode: PresentationMode;
  hasOfficialResult: boolean;
  hasPreRaceBigThree: boolean;
}): OperatorWorkflowStatus {
  const { gameState, presentationMode, hasOfficialResult, hasPreRaceBigThree } = input;
  const room = gameState.room;
  const pendingRoom = room !== null && room.confirmationStatus === "PENDING_CONFIRMATION";
  const confirmedRoom = room !== null && room.confirmationStatus === "CONFIRMED";
  const rosterLocked = Boolean(room?.rosterLocked);

  if (hasOfficialResult) {
    return {
      stage: "POST_RACE_PRESENTATION",
      headline: "Official Result Confirmed — Manual Post-Race Control",
      nextActionHint:
        "Choose next scene manually: Official Result, Post-Race Top 3, Standings, Next Match, or Idle.",
      spectatorConfirmationRequired: pendingRoom,
      rosterLocked,
      canPublishLobby: confirmedRoom,
      canPublishPreRaceBigThree: hasPreRaceBigThree,
      canConfirmOfficialResult: false,
      canPublishPostRaceBigThree: true,
    };
  }

  if (gameState.status === "FINISHING" || gameState.status === "COMPLETED") {
    return {
      stage: "RESULT_REVIEW",
      headline: "Race Completed — Review Provisional Order & Confirm Official Result",
      nextActionHint:
        "Verify finish placements (override if needed), confirm official result, then manually choose post-race scene.",
      spectatorConfirmationRequired: false,
      rosterLocked: true,
      canPublishLobby: false,
      canPublishPreRaceBigThree: false,
      canConfirmOfficialResult: true,
      canPublishPostRaceBigThree: false,
    };
  }

  if (
    gameState.status === "RACE_DETECTED" ||
    gameState.status === "MAPPING_REQUIRED" ||
    gameState.status === "READY" ||
    gameState.status === "COUNTDOWN" ||
    gameState.status === "RUNNING"
  ) {
    return {
      stage: "LIVE_RACE",
      headline:
        gameState.status === "MAPPING_REQUIRED"
          ? "Race Detected — Confirm Gate-to-Participant Mapping"
          : `Live Race Active (${gameState.status})`,
      nextActionHint:
        gameState.status === "MAPPING_REQUIRED"
          ? "Confirm gate mapping so telemetry tracks the right participants and switch OBS to Live Race."
          : "Monitor live positions; roster snapshot is locked for this race.",
      spectatorConfirmationRequired: false,
      rosterLocked: true,
      canPublishLobby: confirmedRoom,
      canPublishPreRaceBigThree: hasPreRaceBigThree,
      canConfirmOfficialResult: false,
      canPublishPostRaceBigThree: false,
    };
  }

  if (pendingRoom) {
    return {
      stage: "SPECTATOR_CONFIRMATION",
      headline: room.isLocalSpectator
        ? `Spectator Room Detected (#${room.roomId})`
        : `Room Detected (#${room.roomId})`,
      nextActionHint:
        "Review detected participants, pick the tournament match, and confirm to publish Lobby overlay.",
      spectatorConfirmationRequired: true,
      rosterLocked: false,
      canPublishLobby: false,
      canPublishPreRaceBigThree: false,
      canConfirmOfficialResult: false,
      canPublishPostRaceBigThree: false,
    };
  }

  if (confirmedRoom && presentationMode === "pre_race_spotlight" && hasPreRaceBigThree) {
    return {
      stage: "PRE_RACE_SPOTLIGHT",
      headline: "Pre-Race Big Three Live on Broadcast",
      nextActionHint: "Return to Lobby or switch to Live Race when the room match starts.",
      spectatorConfirmationRequired: false,
      rosterLocked,
      canPublishLobby: true,
      canPublishPreRaceBigThree: true,
      canConfirmOfficialResult: false,
      canPublishPostRaceBigThree: false,
    };
  }

  if (confirmedRoom) {
    return {
      stage: "LOBBY_READY",
      headline: `Room #${room.roomId} Confirmed — Roster Syncing Live`,
      nextActionHint:
        "Show Lobby overlay, optionally pick & publish Pre-Race Big Three, then wait for race start.",
      spectatorConfirmationRequired: false,
      rosterLocked,
      canPublishLobby: true,
      canPublishPreRaceBigThree: true,
      canConfirmOfficialResult: false,
      canPublishPostRaceBigThree: false,
    };
  }

  return {
    stage: "IDLE",
    headline: "Idle Presentation — Waiting for Mejichan Room Detection",
    nextActionHint:
      "Open Uma Musume with Mejichan and enter a Room Match as Spectator, or manually select a match.",
    spectatorConfirmationRequired: false,
    rosterLocked: false,
    canPublishLobby: true,
    canPublishPreRaceBigThree: hasPreRaceBigThree,
    canConfirmOfficialResult: false,
    canPublishPostRaceBigThree: false,
  };
}

/** Validate whether every Pre-Race Big Three slot still matches the active roster. */
export function checkBigThreeRosterMismatch(
  bigThree: PreRaceBigThreeState | null | undefined,
  activeViewerIds: number[],
  activeCharaNames: string[],
): string[] {
  if (!bigThree || bigThree.entries.length === 0) return [];
  if (activeViewerIds.length === 0 && activeCharaNames.length === 0) return [];
  const viewerSet = new Set(activeViewerIds);
  const nameSet = new Set(activeCharaNames.map((n) => n.trim().toLowerCase()));
  const mismatches: string[] = [];
  for (const entry of bigThree.entries) {
    const byViewer = entry.viewerId != null && viewerSet.has(entry.viewerId);
    const byName = nameSet.has(entry.charaName.trim().toLowerCase());
    if (!byViewer && !byName) {
      mismatches.push(`Slot ${entry.slot}: ${entry.charaName} (${entry.trainerName}) is not in the detected roster`);
    }
  }
  return mismatches;
}
