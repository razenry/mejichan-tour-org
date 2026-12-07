import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { OverlaySettingsUpdateSchema } from "@/lib/validations";
import { spotlightConfigInclude } from "@/app/api/spotlight/route";
import { realtimeHub } from "@/lib/events";
import { assertOverlayOrUserAccess, assertTournamentAccess } from "@/lib/auth";
import { raceSessionStore, serializeLiveRacePayload } from "@/lib/race-engine/sessionStore";
import { getLatestOfficialResult } from "@/lib/race-engine/repository";
import { computeStandings, normalizeScoringRules, type OfficialResult } from "@/lib/race-engine/results";
import type { RoomParticipant } from "@/lib/telemetry/schema";

export const dynamic = "force-dynamic";

const overlayInclude = {
  tournament: {
    include: {
      teams: {
        orderBy: { order: "asc" as const },
        include: {
          members: {
            orderBy: { order: "asc" as const },
            include: { player: true },
          },
        },
      },
    },
  },
  currentMatch: {
    include: {
      group: true,
      participants: {
        orderBy: { order: "asc" as const },
        include: {
          player: true,
          team: true,
          uma: {
            include: {
              character: true,
              outfit: true,
            },
          },
        },
      },
      matchTeams: {
        orderBy: { order: "asc" as const },
        include: {
          team: {
            include: {
              members: {
                orderBy: { order: "asc" as const },
                include: { player: true },
              },
            },
          },
        },
      },
      memberUmas: {
        orderBy: { selectionOrder: "asc" as const },
        include: {
          character: true,
          outfit: true,
          player: true,
        },
      },
      matchResults: {
        orderBy: { rank: "asc" as const },
        include: {
          player: true,
          character: true,
        },
      },
    },
  },
};

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tournamentId: string }> }
) {
  try {
    const { tournamentId } = await params;
    const access = await assertOverlayOrUserAccess(req, tournamentId);
    if (!access.ok) return access.response;

    let overlaySettings = await prisma.overlaySettings.findUnique({
      where: { tournamentId },
      include: overlayInclude,
    });

    if (!overlaySettings) {
      overlaySettings = await prisma.overlaySettings.create({
        data: {
          tournamentId,
          overlayMode: "idle",
          overlayThemePreset: "broadcast-dark",
          showRosterPanel: true,
          showEventHeader: true,
          showTournamentHeader: true,
          showTrackInfo: true,
          showGateNumbers: true,
        },
        include: overlayInclude,
      });
    }

    const [focusedCharacter, focusedPlayer, activeSpotlightConfig, officialResult, upcomingMatches, allOfficialRows] =
      await Promise.all([
        overlaySettings.focusedCharacterId
          ? prisma.umaCharacter.findUnique({ where: { id: overlaySettings.focusedCharacterId } })
          : Promise.resolve(null),
        overlaySettings.focusedPlayerId
          ? prisma.player.findUnique({
              where: { id: overlaySettings.focusedPlayerId },
              include: { teamMembers: { include: { team: true } } },
            })
          : Promise.resolve(null),
        overlaySettings.activeSpotlightConfigId
          ? prisma.spotlightConfiguration.findUnique({
              where: { id: overlaySettings.activeSpotlightConfigId },
              include: spotlightConfigInclude,
            })
          : prisma.spotlightConfiguration.findFirst({
              where: { tournamentId, isActive: true },
              include: spotlightConfigInclude,
            }),
        overlaySettings.currentMatchId
          ? getLatestOfficialResult(overlaySettings.currentMatchId)
          : Promise.resolve(null),
        prisma.match.findMany({
          where: {
            group: { tournamentId },
            status: { in: ["Upcoming", "Ready", "Preparing", "Live"] },
          },
          orderBy: [{ group: { order: "asc" } }, { matchNumber: "asc" }],
          take: 3,
          include: {
            group: true,
            matchTeams: {
              orderBy: { order: "asc" },
              include: { team: true },
            },
          },
        }),
        prisma.officialMatchResult.findMany({
          where: { tournamentId },
          include: { placements: true },
        }),
      ]);

    const nextMatch =
      upcomingMatches.find((m) => m.id !== overlaySettings.currentMatchId) ??
      upcomingMatches[0] ??
      null;

    // Build compact team standings preview for Idle overlay from official results only
    let standingsPreview: Array<{
      rank: number;
      teamId: string;
      teamName: string;
      shortName: string | null;
      color: string;
      totalPoints: number;
      firsts: number;
    }> = [];
    if (allOfficialRows.length > 0) {
      const participants = await prisma.matchParticipant.findMany({
        where: { match: { group: { tournamentId } } },
        select: { id: true, teamId: true },
      });
      const teamByParticipant = new Map(participants.map((p) => [p.id, p.teamId]));
      const domainResults: OfficialResult[] = allOfficialRows.map((r) => ({
        matchId: r.matchId,
        version: r.version,
        status: "OFFICIAL",
        origin: r.origin === "telemetry_confirmed" ? "telemetry_confirmed" : "manual",
        confirmedBy: r.confirmedBy,
        confirmedAtMs: r.confirmedAt.getTime(),
        placements: r.placements.map((p) => ({
          participantId: p.participantId,
          rank: p.rank,
          points: p.points,
        })),
      }));
      const teamMap = new Map(overlaySettings.tournament.teams.map((t) => [t.id, t]));
      standingsPreview = computeStandings(
        domainResults,
        (pid) => teamByParticipant.get(pid) ?? "unknown",
      )
        .filter((r) => r.entityId !== "unknown")
        .slice(0, 6)
        .map((row) => {
          const team = teamMap.get(row.entityId);
          return {
            rank: row.rank,
            teamId: row.entityId,
            teamName: team?.name ?? row.entityId,
            shortName: team?.shortName ?? null,
            color: team?.color ?? "#E11D48",
            totalPoints: row.totalPoints,
            firsts: row.firsts,
          };
        });
    }

    // Hybrid Spectator Guardrail: NEVER publish an unconfirmed Mejichan room to the live OBS overlay!
    // If the operator already confirmed a room for this match and later left the lobby screen
    // (or the local server restarted), preserve the confirmed DB RoomSession snapshot so overlays
    // keep displaying the confirmed Mejichan roster smoothly.
    // Evaluate stale status before reading live payload so OBS sees disconnects promptly
    const raceState = raceSessionStore.evaluateStaleInMemory(tournamentId);
    const activeMatchId = overlaySettings.currentMatchId ?? null;
    const liveConfirmedMatchesCurrent =
      raceState.room &&
      raceState.room.confirmationStatus === "CONFIRMED" &&
      (!activeMatchId ||
        !raceState.room.associatedMatchId ||
        raceState.room.associatedMatchId === activeMatchId);

    let confirmedRoom: {
      roomId: string;
      roomName: string | null;
      entryNum: number | null;
      currentEntryNum: number | null;
      raceInstanceId: number | null;
      season: number | null;
      weather: number | null;
      groundCondition: number | null;
      isLocalSpectator: boolean;
      associatedMatchId: string | null;
      rosterLocked: boolean;
      liveConnected: boolean;
      participants: RoomParticipant[];
    } | null = null;

    if (liveConfirmedMatchesCurrent && raceState.room) {
      confirmedRoom = {
        roomId: raceState.room.roomId,
        roomName: raceState.room.roomName,
        entryNum: raceState.room.entryNum,
        currentEntryNum: raceState.room.currentEntryNum,
        raceInstanceId: raceState.room.raceInstanceId,
        season: raceState.room.season,
        weather: raceState.room.weather,
        groundCondition: raceState.room.groundCondition,
        isLocalSpectator: raceState.room.isLocalSpectator,
        associatedMatchId: raceState.room.associatedMatchId,
        rosterLocked: raceState.room.rosterLocked,
        liveConnected: true,
        // Once race starts, serve the frozen lockedRoster so lobby changes never mutate live roster!
        participants:
          raceState.room.rosterLocked && raceState.room.lockedRoster
            ? raceState.room.lockedRoster
            : raceState.room.participants,
      };
    } else if (!raceState.room || raceState.room.confirmationStatus !== "CANCELLED") {
      const persistedRoom = await prisma.roomSession.findFirst({
        where: {
          tournamentId,
          confirmedAt: { not: null },
          confirmationStatus: { not: "CANCELLED" },
          ...(activeMatchId ? { matchId: activeMatchId } : {}),
        },
        orderBy: [{ confirmedAt: "desc" }, { updatedAt: "desc" }],
      });

      if (persistedRoom) {
        const rawRoster = (persistedRoom.lockedRaceRoster ?? persistedRoom.rosterSnapshot) as unknown;
        const participants = Array.isArray(rawRoster) ? (rawRoster as RoomParticipant[]) : [];
        if (participants.length > 0) {
          confirmedRoom = {
            roomId: persistedRoom.roomId,
            roomName: persistedRoom.roomName,
            entryNum: persistedRoom.entryNum,
            currentEntryNum: persistedRoom.currentEntryNum,
            raceInstanceId: persistedRoom.raceInstanceId,
            season: null,
            weather: null,
            groundCondition: null,
            isLocalSpectator: persistedRoom.spectatorDetected,
            associatedMatchId: persistedRoom.matchId,
            rosterLocked: Boolean(persistedRoom.rosterLockedAt),
            liveConnected: false,
            participants,
          };
        }
      }
    }

    const runtimeMeta = raceSessionStore.getRuntimeMeta(tournamentId);
    const liveBelongsToActiveMatch =
      !activeMatchId || !runtimeMeta.matchId || runtimeMeta.matchId === activeMatchId;
    const rawLiveRace = serializeLiveRacePayload(raceState);
    const liveRace = liveBelongsToActiveMatch
      ? rawLiveRace
      : {
          ...rawLiveRace,
          status: rawLiveRace.lastMessageAtMs ? ("GAME_CONNECTED" as const) : ("WAITING_FOR_GAME" as const),
          raceKey: null,
          courseDistance: null,
          standings: [],
          runners: [],
        };

    const [gateMappings, latestArchive] = await Promise.all([
      activeMatchId
        ? prisma.gameIdentityMapping.findMany({
            where: { matchId: activeMatchId },
            orderBy: { gate: "asc" },
            select: {
              gate: true,
              participantId: true,
              detectedCharaName: true,
              detectedTrainerName: true,
              confirmed: true,
            },
          })
        : Promise.resolve([]),
      prisma.raceResultArchive.findFirst({
        where: activeMatchId ? { matchId: activeMatchId } : { tournamentId },
        orderBy: [{ raceDate: "desc" }, { createdAt: "desc" }],
      }),
    ]);

    const scoringRules = normalizeScoringRules(overlaySettings.tournament.scoringRules);

    return NextResponse.json({
      success: true,
      data: {
        ...overlaySettings,
        focusedCharacter,
        focusedPlayer,
        activeSpotlightConfig,
        confirmedRoom,
        liveRace,
        gateMappings,
        latestArchive,
        officialResult,
        nextMatch,
        standingsPreview,
        scoringRules,
      },
    });
  } catch (error) {
    console.error("Error fetching overlay data:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch overlay data" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tournamentId: string }> }
) {
  try {
    const { tournamentId } = await params;
    const access = await assertTournamentAccess(req, tournamentId);
    if (!access.ok) return access.response;

    const body = await req.json();
    const validated = OverlaySettingsUpdateSchema.parse(body);

    // If currentMatchId changed, ensure matchTeams are linked to tournament teams
    if (validated.currentMatchId) {
      const targetMatch = await prisma.match.findUnique({
        where: { id: validated.currentMatchId },
        include: {
          matchTeams: true,
          group: {
            include: {
              tournament: {
                include: { teams: { orderBy: { order: "asc" } } },
              },
            },
          },
        },
      });

      if (
        targetMatch &&
        targetMatch.matchTeams.length === 0 &&
        targetMatch.group.tournament.teams.length > 0
      ) {
        for (let i = 0; i < targetMatch.group.tournament.teams.length; i++) {
          await prisma.matchTeam.upsert({
            where: {
              matchId_teamId: {
                matchId: targetMatch.id,
                teamId: targetMatch.group.tournament.teams[i].id,
              },
            },
            update: { order: i + 1 },
            create: {
              matchId: targetMatch.id,
              teamId: targetMatch.group.tournament.teams[i].id,
              order: i + 1,
            },
          });
        }
      }
    }

    const customThemeValue =
      validated.overlayCustomTheme === undefined
        ? undefined
        : validated.overlayCustomTheme === null
        ? Prisma.JsonNull
        : (validated.overlayCustomTheme as Prisma.InputJsonValue);

    const perOverlayAnimValue =
      validated.perOverlayAnimations === undefined
        ? undefined
        : validated.perOverlayAnimations === null
        ? Prisma.JsonNull
        : (validated.perOverlayAnimations as Prisma.InputJsonValue);

    const preRaceBigThreeValue =
      validated.preRaceBigThree === undefined
        ? undefined
        : validated.preRaceBigThree === null
        ? Prisma.JsonNull
        : (validated.preRaceBigThree as Prisma.InputJsonValue);

    // Priority Safety Rule: switching to Live Race or Result pauses active Spotlight autoplay
    // so a slideshow can never unexpectedly override a higher-priority broadcast scene.
    if (validated.overlayMode === "live" || validated.overlayMode === "result") {
      await prisma.spotlightConfiguration.updateMany({
        where: { tournamentId, autoAdvance: true },
        data: { isPaused: true },
      });
    }

    const updated = await prisma.overlaySettings.upsert({
      where: { tournamentId },
      update: {
        currentMatchId: validated.currentMatchId !== undefined ? validated.currentMatchId : undefined,
        overlayMode: validated.overlayMode !== undefined ? validated.overlayMode : undefined,
        focusedCharacterId: validated.focusedCharacterId !== undefined ? validated.focusedCharacterId : undefined,
        focusedPlayerId: validated.focusedPlayerId !== undefined ? validated.focusedPlayerId : undefined,
        showRosterPanel: validated.showRosterPanel !== undefined ? validated.showRosterPanel : undefined,
        showEventHeader: validated.showEventHeader !== undefined ? validated.showEventHeader : undefined,
        showTournamentHeader: validated.showTournamentHeader !== undefined ? validated.showTournamentHeader : undefined,
        showTrackInfo: validated.showTrackInfo !== undefined ? validated.showTrackInfo : undefined,
        showGateNumbers: validated.showGateNumbers !== undefined ? validated.showGateNumbers : undefined,
        canvasPreset: validated.canvasPreset !== undefined ? validated.canvasPreset : undefined,
        umaVisibility: validated.umaVisibility !== undefined ? validated.umaVisibility : undefined,
        umaImageStyle: validated.umaImageStyle !== undefined ? validated.umaImageStyle : undefined,
        displayDensity: validated.displayDensity !== undefined ? validated.displayDensity : undefined,
        showUmaName: validated.showUmaName !== undefined ? validated.showUmaName : undefined,
        showOutfitName: validated.showOutfitName !== undefined ? validated.showOutfitName : undefined,
        showPlayerName: validated.showPlayerName !== undefined ? validated.showPlayerName : undefined,
        showTeamName: validated.showTeamName !== undefined ? validated.showTeamName : undefined,
        showSkills: validated.showSkills !== undefined ? validated.showSkills : undefined,
        participantDisplayMode:
          validated.participantDisplayMode !== undefined ? validated.participantDisplayMode : undefined,
        enableIndividualMode:
          validated.enableIndividualMode !== undefined ? validated.enableIndividualMode : undefined,
        enableTeamMode: validated.enableTeamMode !== undefined ? validated.enableTeamMode : undefined,
        showRunningStyle: validated.showRunningStyle !== undefined ? validated.showRunningStyle : undefined,
        showTeamLogo: validated.showTeamLogo !== undefined ? validated.showTeamLogo : undefined,
        showTeamColor: validated.showTeamColor !== undefined ? validated.showTeamColor : undefined,
        showPortrait: validated.showPortrait !== undefined ? validated.showPortrait : undefined,
        layoutPreset: validated.layoutPreset !== undefined ? validated.layoutPreset : undefined,
        autoFit: validated.autoFit !== undefined ? validated.autoFit : undefined,
        gridColumns: validated.gridColumns !== undefined ? validated.gridColumns : undefined,
        portraitSize: validated.portraitSize !== undefined ? validated.portraitSize : undefined,
        cardSpacing: validated.cardSpacing !== undefined ? validated.cardSpacing : undefined,
        textSize: validated.textSize !== undefined ? validated.textSize : undefined,
        overlayAlign: validated.overlayAlign !== undefined ? validated.overlayAlign : undefined,
        maxOverlayWidth: validated.maxOverlayWidth !== undefined ? validated.maxOverlayWidth : undefined,
        maxOverlayHeight: validated.maxOverlayHeight !== undefined ? validated.maxOverlayHeight : undefined,
        opaqueBackground: validated.opaqueBackground !== undefined ? validated.opaqueBackground : undefined,
        overlayThemePreset:
          validated.overlayThemePreset !== undefined ? validated.overlayThemePreset : undefined,
        overlayCustomTheme: customThemeValue,
        activeSpotlightConfigId:
          validated.activeSpotlightConfigId !== undefined
            ? validated.activeSpotlightConfigId
            : undefined,
        preRaceBigThree: preRaceBigThreeValue,
        idleAnnouncement:
          validated.idleAnnouncement !== undefined ? validated.idleAnnouncement : undefined,
        idleShowStandings:
          validated.idleShowStandings !== undefined ? validated.idleShowStandings : undefined,
        animationsEnabled:
          validated.animationsEnabled !== undefined ? validated.animationsEnabled : undefined,
        idleAnimationsEnabled:
          validated.idleAnimationsEnabled !== undefined
            ? validated.idleAnimationsEnabled
            : undefined,
        floatingAnimationsEnabled:
          validated.floatingAnimationsEnabled !== undefined
            ? validated.floatingAnimationsEnabled
            : undefined,
        animationPreset:
          validated.animationPreset !== undefined ? validated.animationPreset : undefined,
        transitionStyle:
          validated.transitionStyle !== undefined ? validated.transitionStyle : undefined,
        transitionDurationMs:
          validated.transitionDurationMs !== undefined
            ? validated.transitionDurationMs
            : undefined,
        animationIntensity:
          validated.animationIntensity !== undefined ? validated.animationIntensity : undefined,
        reducedMotion:
          validated.reducedMotion !== undefined ? validated.reducedMotion : undefined,
        perOverlayAnimations: perOverlayAnimValue,
      },
      create: {
        tournamentId,
        currentMatchId: validated.currentMatchId || null,
        overlayMode: validated.overlayMode || "lobby",
        focusedCharacterId: validated.focusedCharacterId || null,
        focusedPlayerId: validated.focusedPlayerId || null,
        showRosterPanel: validated.showRosterPanel ?? true,
        showEventHeader: validated.showEventHeader ?? true,
        showTournamentHeader: validated.showTournamentHeader ?? true,
        showTrackInfo: validated.showTrackInfo ?? true,
        showGateNumbers: validated.showGateNumbers ?? true,
        canvasPreset: validated.canvasPreset || "1080p",
        umaVisibility: validated.umaVisibility || "full",
        umaImageStyle: validated.umaImageStyle || "portrait",
        displayDensity: validated.displayDensity || "balanced",
        showUmaName: validated.showUmaName ?? true,
        showOutfitName: validated.showOutfitName ?? true,
        showPlayerName: validated.showPlayerName ?? true,
        showTeamName: validated.showTeamName ?? true,
        showSkills: validated.showSkills ?? false,
        participantDisplayMode: validated.participantDisplayMode || "team",
        enableIndividualMode: validated.enableIndividualMode ?? true,
        enableTeamMode: validated.enableTeamMode ?? true,
        showRunningStyle: validated.showRunningStyle ?? true,
        showTeamLogo: validated.showTeamLogo ?? true,
        showTeamColor: validated.showTeamColor ?? true,
        showPortrait: validated.showPortrait ?? true,
        layoutPreset: validated.layoutPreset || "balanced",
        autoFit: validated.autoFit ?? true,
        gridColumns: validated.gridColumns ?? null,
        portraitSize: validated.portraitSize || "md",
        cardSpacing: validated.cardSpacing || "normal",
        textSize: validated.textSize || "md",
        overlayAlign: validated.overlayAlign || "bottom-left",
        maxOverlayWidth: validated.maxOverlayWidth ?? null,
        maxOverlayHeight: validated.maxOverlayHeight ?? null,
        opaqueBackground: validated.opaqueBackground ?? false,
        overlayThemePreset: validated.overlayThemePreset || "broadcast-dark",
        overlayCustomTheme:
          validated.overlayCustomTheme === undefined || validated.overlayCustomTheme === null
            ? Prisma.JsonNull
            : (validated.overlayCustomTheme as Prisma.InputJsonValue),
        activeSpotlightConfigId: validated.activeSpotlightConfigId || null,
        preRaceBigThree:
          validated.preRaceBigThree === undefined || validated.preRaceBigThree === null
            ? Prisma.JsonNull
            : (validated.preRaceBigThree as Prisma.InputJsonValue),
        idleAnnouncement: validated.idleAnnouncement ?? null,
        idleShowStandings: validated.idleShowStandings ?? true,
        animationsEnabled: validated.animationsEnabled ?? true,
        idleAnimationsEnabled: validated.idleAnimationsEnabled ?? true,
        floatingAnimationsEnabled: validated.floatingAnimationsEnabled ?? true,
        animationPreset: validated.animationPreset || "balanced",
        transitionStyle: validated.transitionStyle || "fade-slide",
        transitionDurationMs: validated.transitionDurationMs ?? 420,
        animationIntensity: validated.animationIntensity || "normal",
        reducedMotion: validated.reducedMotion ?? false,
        perOverlayAnimations:
          validated.perOverlayAnimations === undefined || validated.perOverlayAnimations === null
            ? Prisma.JsonNull
            : (validated.perOverlayAnimations as Prisma.InputJsonValue),
      },
      include: overlayInclude,
    });

    realtimeHub.broadcast(tournamentId, "overlay_updated", updated);

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    console.error("Error updating overlay settings:", error);
    const message = error instanceof Error ? error.message : "Error updating overlay settings";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
